const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const prisma = require('../src/lib/prisma');
const trackingService = require('../src/modules/tracking/tracking.service');
const { buildStageGpsPoint, getLiveGps, updateManualGps, getGpsHistory } = require('../services/gpsStore');
const { storeTripCompletionReports } = require('../services/tripReportStore');
const { sendTripCompletionReportEmail } = require('../utils/mailer');

const validationFail = (req, res) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: errors.array()
  });
  return true;
};

router.get('/live/:scheduleId', [param('scheduleId').notEmpty()], async (req, res) => {
  try {
    if (validationFail(req, res)) return;
    const scheduleId = String(req.params.scheduleId);

    const schedule = await prisma.busSchedule.findUnique({
      where: { id: scheduleId },
      include: { route: true, bus: true }
    });

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found' });
    }

    const gps = getLiveGps(schedule);
    res.json({
      success: true,
      data: {
        scheduleId,
        busName: schedule.bus.busName,
        route: `${schedule.route.from} -> ${schedule.route.to}`,
        gps
      }
    });
  } catch (error) {
    console.error('Get live gps error:', error);
    res.status(500).json({ success: false, message: 'Error fetching live gps', error: error.message });
  }
});

router.get('/history/:scheduleId', [param('scheduleId').notEmpty()], async (req, res) => {
  try {
    if (validationFail(req, res)) return;
    const scheduleId = String(req.params.scheduleId);
    const history = getGpsHistory(scheduleId);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching gps history', error: error.message });
  }
});

router.post(
  '/admin/stage',
  authenticateToken,
  authorizeAdmin,
  [
    body('scheduleId').notEmpty().withMessage('Valid scheduleId is required'),
    body('stage').isIn(['at_station', 'left_station', 'arrived', 'delayed', 'completed']).withMessage('Invalid stage')
  ],
  async (req, res) => {
    try {
      if (validationFail(req, res)) return;

      const scheduleId = String(req.body.scheduleId);
      const schedule = await prisma.busSchedule.findUnique({
        where: { id: scheduleId },
        include: { route: true, bus: true }
      });

      if (!schedule) {
        return res.status(404).json({ success: false, message: 'Schedule not found' });
      }

      const stagePoint = buildStageGpsPoint(schedule, req.body.stage);
      if (!stagePoint) {
        return res.status(400).json({ success: false, message: 'Unable to derive coordinates for this stage' });
      }

      const point = updateManualGps(scheduleId, stagePoint);

      const bookings = await prisma.booking.findMany({
        where: {
          scheduleId,
          status: 'confirmed'
        },
        include: {
          user: {
            select: { id: true, name: true, email: true }
          },
          schedule: {
            include: {
              bus: true,
              route: true
            }
          }
        }
      });

      let tripReportSummary = null;

      if (req.body.stage === 'completed') {
        tripReportSummary = storeTripCompletionReports({
          schedule,
          bookings,
          completedAt: point.updatedAt
        });

        await prisma.booking.updateMany({
          where: {
            scheduleId,
            status: 'confirmed'
          },
          data: { status: 'completed' }
        });

        // Cash bookings are "pay on board" — once the trip is completed the cash
        // has been collected, so move them from pending to paid. This is the
        // point at which their fare counts toward revenue.
        await prisma.booking.updateMany({
          where: {
            scheduleId,
            status: 'completed',
            paymentStatus: 'pending'
          },
          data: { paymentStatus: 'paid' }
        });

        // The trip is over, so the seats for this schedule can be reused
        // (e.g. for a future-dated run of the same schedule). Free every seat
        // and reset availableSeats back to the bus capacity.
        try {
          await prisma.seat.updateMany({
            where: { scheduleId },
            data: { isBooked: false, status: 'available', lockedBy: null, lockExpiresAt: null }
          });

          await prisma.busSchedule.update({
            where: { id: scheduleId },
            data: { availableSeats: schedule.bus.totalSeats }
          });
        } catch (seatResetError) {
          console.error('Failed to reset seats after trip completion:', scheduleId, seatResetError.message);
        }

        for (const booking of bookings) {
          try {
            await sendTripCompletionReportEmail({
              to: booking.contactEmail || booking.user?.email,
              name: booking.contactName || booking.user?.name,
              booking,
              report: tripReportSummary
            });
          } catch (error) {
            console.error('Trip completion mail failed:', booking.id, error.message);
          }
        }
      } else {
        for (const booking of bookings) {
          try {
            await trackingService.sendArrivalAlertsForTrip(booking.id);
          } catch (error) {
            console.error('Stage update alert trigger failed:', booking.id, error.message);
          }
        }
      }

      res.json({
        success: true,
        message: `Bus stage updated to ${req.body.stage.replace('_', ' ')}`,
        data: {
          scheduleId,
          stage: req.body.stage,
          point,
          report: tripReportSummary
        }
      });
    } catch (error) {
      console.error('Update stage error:', error);
      res.status(500).json({ success: false, message: 'Error updating bus stage', error: error.message });
    }
  }
);

router.post(
  '/update',
  authenticateToken,
  authorizeAdmin,
  [
    body('scheduleId').notEmpty().withMessage('Valid scheduleId is required'),
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
    body('speedKph').optional().isFloat({ min: 0, max: 250 }).withMessage('Speed must be between 0 and 250'),
    body('heading').optional().isFloat({ min: 0, max: 360 }).withMessage('Heading must be between 0 and 360'),
    body('status').optional().isIn(['scheduled', 'moving', 'delayed', 'arrived']).withMessage('Invalid status')
  ],
  async (req, res) => {
    try {
      if (validationFail(req, res)) return;

      const scheduleId = String(req.body.scheduleId);
      const schedule = await prisma.busSchedule.findUnique({ where: { id: scheduleId } });
      if (!schedule) {
        return res.status(404).json({ success: false, message: 'Schedule not found' });
      }

      const point = updateManualGps(scheduleId, {
        lat: Number(req.body.lat),
        lng: Number(req.body.lng),
        speedKph: req.body.speedKph !== undefined ? Number(req.body.speedKph) : undefined,
        heading: req.body.heading !== undefined ? Number(req.body.heading) : undefined,
        status: req.body.status
      });

      res.json({ success: true, message: 'GPS updated successfully', data: point });
    } catch (error) {
      console.error('Update gps error:', error);
      res.status(500).json({ success: false, message: 'Error updating gps', error: error.message });
    }
  }
);

module.exports = router;
