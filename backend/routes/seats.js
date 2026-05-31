const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin, optionalAuth } = require('../middleware/auth');

const prisma = new PrismaClient();

// How long a temporary seat hold lasts before it auto-expires and the seat
// becomes bookable again (movie-ticket style locking).
const LOCK_DURATION_MS = 7 * 60 * 1000;

// A lock counts only while it hasn't expired.
const isActiveLock = (seat, nowMs = Date.now()) =>
  seat.status === 'locked' &&
  seat.lockExpiresAt &&
  new Date(seat.lockExpiresAt).getTime() > nowMs;

// Builds the seat-availability summary returned by GET /:scheduleId.
// `requesterId` (optional) lets us treat the current user's own active locks as
// still selectable, while other users' active locks show as unavailable.
const buildSeatSummary = (schedule, requesterId = null) => {
  const seats = schedule.seats || [];
  const totalSeats = schedule.bus.totalSeats;
  const now = Date.now();

  const bookedSeats = seats.filter((seat) => seat.isBooked).map((seat) => seat.seatNumber);

  // Admin-blocked/damaged seats are always unavailable.
  const adminBlocked = seats.filter(
    (seat) => !seat.isBooked && (seat.status === 'blocked' || seat.status === 'damaged')
  );

  // Seats actively held by *other* users are unavailable to this requester.
  const lockedByOthers = seats.filter(
    (seat) =>
      !seat.isBooked &&
      isActiveLock(seat, now) &&
      String(seat.lockedBy) !== String(requesterId || '')
  );

  const unavailableSeats = [
    ...adminBlocked.map((seat) => ({ seatNumber: seat.seatNumber, status: seat.status })),
    ...lockedByOthers.map((seat) => ({ seatNumber: seat.seatNumber, status: 'locked' }))
  ];

  const unavailableNums = new Set(unavailableSeats.map((s) => s.seatNumber));
  const myLockedSeats = seats
    .filter((seat) => !seat.isBooked && isActiveLock(seat, now) && String(seat.lockedBy) === String(requesterId || ''))
    .map((seat) => seat.seatNumber);

  const availableSeats = seats
    .filter((seat) => !seat.isBooked && !unavailableNums.has(seat.seatNumber))
    .map((seat) => seat.seatNumber);
  const availableCount = availableSeats.length;

  return {
    schedule,
    totalSeats,
    bookedSeats,
    unavailableSeats,
    myLockedSeats,
    availableSeats,
    availableCount,
    isFull: availableCount <= 0,
    scheduleDate: schedule.date,
    departureTime: schedule.departureTime,
    arrivalTime: schedule.arrivalTime,
    seats
  };
};

router.get('/:scheduleId', optionalAuth, async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const requesterId = req.user?.userId || null;
    const schedule = await prisma.busSchedule.findUnique({
      where: { id: scheduleId },
      include: {
        bus: true,
        seats: {
          orderBy: { seatNumber: 'asc' }
        }
      }
    });

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found' });
    }

    if (schedule.seats.length === 0) {
      const seats = [];
      for (let i = 1; i <= schedule.bus.totalSeats; i += 1) {
        seats.push({
          scheduleId: schedule.id,
          seatNumber: i,
          isBooked: false,
          status: 'available',
          isLadiesSeat: false
        });
      }

      await prisma.seat.createMany({ data: seats });

      const updatedSchedule = await prisma.busSchedule.findUnique({
        where: { id: scheduleId },
        include: {
          bus: true,
          seats: {
            orderBy: { seatNumber: 'asc' }
          }
        }
      });

      return res.json({
        success: true,
        data: buildSeatSummary(updatedSchedule, requesterId)
      });
    }

    res.json({
      success: true,
      data: buildSeatSummary(schedule, requesterId)
    });
  } catch (error) {
    console.error('Get seats error:', error);
    res.status(500).json({ success: false, message: 'Error fetching seats', error: error.message });
  }
});

// Re-reads a schedule with its seats (helper for lock/release responses).
const loadScheduleWithSeats = (scheduleId) =>
  prisma.busSchedule.findUnique({
    where: { id: scheduleId },
    include: { bus: true, seats: { orderBy: { seatNumber: 'asc' } } }
  });

// Temporarily holds the given seats for the logged-in user (movie-style lock).
// The hold auto-expires after LOCK_DURATION_MS. Re-locking your own seats just
// extends the hold (acts as a heartbeat).
router.post('/:scheduleId/lock', authenticateToken, async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const userId = req.user.userId;
    const seatNumbers = (Array.isArray(req.body.seatNumbers) ? req.body.seatNumbers : [])
      .map((n) => parseInt(n, 10))
      .filter((n) => !Number.isNaN(n));

    if (seatNumbers.length === 0) {
      return res.status(400).json({ success: false, message: 'seatNumbers array is required' });
    }

    const expiry = new Date(Date.now() + LOCK_DURATION_MS);

    try {
      await prisma.$transaction(async (tx) => {
        const result = await tx.seat.updateMany({
          where: {
            scheduleId,
            seatNumber: { in: seatNumbers },
            isBooked: false,
            status: { notIn: ['blocked', 'damaged'] },
            OR: [
              { status: { not: 'locked' } },
              { lockExpiresAt: { lt: new Date() } },
              { lockedBy: userId }
            ]
          },
          data: { status: 'locked', lockedBy: userId, lockExpiresAt: expiry }
        });

        if (result.count !== seatNumbers.length) {
          // Roll back any partial lock so we never leave a half-held selection.
          throw new Error('SEAT_CONFLICT');
        }
      });
    } catch (lockErr) {
      if (lockErr.message === 'SEAT_CONFLICT') {
        const conflicting = await prisma.seat.findMany({
          where: {
            scheduleId,
            seatNumber: { in: seatNumbers },
            OR: [
              { isBooked: true },
              { status: { in: ['blocked', 'damaged'] } },
              {
                AND: [
                  { status: 'locked' },
                  { lockedBy: { not: userId } },
                  { lockExpiresAt: { gt: new Date() } }
                ]
              }
            ]
          },
          select: { seatNumber: true }
        });
        const schedule = await loadScheduleWithSeats(scheduleId);
        return res.status(409).json({
          success: false,
          message: 'Some of those seats were just taken by another traveler.',
          data: {
            conflictSeats: conflicting.map((s) => s.seatNumber),
            ...buildSeatSummary(schedule, userId)
          }
        });
      }
      throw lockErr;
    }

    const schedule = await loadScheduleWithSeats(scheduleId);
    res.json({
      success: true,
      message: 'Seats held',
      lockExpiresAt: expiry,
      data: buildSeatSummary(schedule, userId)
    });
  } catch (error) {
    console.error('Lock seats error:', error);
    res.status(500).json({ success: false, message: 'Error locking seats', error: error.message });
  }
});

// Releases the given seats if they're held by the current user (e.g. when the
// user deselects a seat or leaves the page).
router.post('/:scheduleId/release', authenticateToken, async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const userId = req.user.userId;
    const seatNumbers = (Array.isArray(req.body.seatNumbers) ? req.body.seatNumbers : [])
      .map((n) => parseInt(n, 10))
      .filter((n) => !Number.isNaN(n));

    const where = {
      scheduleId,
      lockedBy: userId,
      isBooked: false
    };
    if (seatNumbers.length > 0) {
      where.seatNumber = { in: seatNumbers };
    }

    await prisma.seat.updateMany({
      where,
      data: { status: 'available', lockedBy: null, lockExpiresAt: null }
    });

    res.json({ success: true, message: 'Seats released' });
  } catch (error) {
    console.error('Release seats error:', error);
    res.status(500).json({ success: false, message: 'Error releasing seats', error: error.message });
  }
});

router.post('/check', async (req, res) => {
  try {
    const { scheduleId, seatNumbers } = req.body;

    if (!scheduleId || !Array.isArray(seatNumbers)) {
      return res.status(400).json({
        success: false,
        message: 'Schedule ID and seat numbers array are required'
      });
    }

    const seats = await prisma.seat.findMany({
      where: {
        scheduleId,
        seatNumber: { in: seatNumbers }
      }
    });

    const bookedSeats = seats.filter((seat) => seat.isBooked || seat.status !== 'available').map((seat) => seat.seatNumber);
    const availableSeats = seatNumbers.filter((num) => !bookedSeats.includes(num));

    res.json({
      success: true,
      data: {
        available: availableSeats,
        booked: bookedSeats,
        allAvailable: bookedSeats.length === 0
      }
    });
  } catch (error) {
    console.error('Check seats error:', error);
    res.status(500).json({ success: false, message: 'Error checking seats', error: error.message });
  }
});

router.patch('/update-status', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { scheduleId, seatNumber, status } = req.body;

    if (!scheduleId || !seatNumber || !status) {
      return res.status(400).json({
        success: false,
        message: 'Schedule ID, seat number and status are required'
      });
    }

    const validStatuses = ['available', 'damaged', 'blocked'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be available, damaged, or blocked'
      });
    }

    await prisma.seat.updateMany({
      where: {
        scheduleId,
        seatNumber: parseInt(seatNumber, 10)
      },
      data: {
        status,
        isBooked: false
      }
    });

    res.json({
      success: true,
      message: `Seat ${seatNumber} status updated to ${status}`
    });
  } catch (error) {
    console.error('Update seat status error:', error);
    res.status(500).json({ success: false, message: 'Error updating seat status', error: error.message });
  }
});

module.exports = router;
