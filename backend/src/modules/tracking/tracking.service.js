const prisma = require('../../lib/prisma');
const AppError = require('../../utils/AppError');
const { routeCoordinates, computeProgress, computeEtaMinutes } = require('../../utils/trackingGeo');
const { resolvePickupPoint, getPickupLabel, getEtaToPickupMinutes } = require('../../utils/etaProvider');
const { getLiveGps, updateManualGps, getGpsHistory } = require('../../../services/gpsStore');
const { sendBusArrivalAlertEmail, sendBusWaitingAtStopEmail } = require('../../../utils/mailer');

const TRACKING_WINDOW_STATUSES = ['pending', 'confirmed', 'completed'];
const WAITING_STAGE_MINUTES = Math.max(Number(process.env.TRACKING_WAITING_STAGE_MINUTES || 30), 1);
const sentPreArrivalAlerts = new Set();
const sentStopArrivalAlerts = new Set();

const canAccessTripTracking = async ({ tripId, userId, role }) => {
  const normalizedRole = String(role || '').toUpperCase();
  if (normalizedRole === 'ADMIN' || normalizedRole === 'STAFF') {
    return true;
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: tripId,
      userId,
      status: { in: TRACKING_WINDOW_STATUSES }
    },
    select: { id: true }
  });

  return Boolean(booking);
};

const parseScheduleDateTime = (dateValue, timeLabel) => {
  const base = new Date(dateValue);
  if (!timeLabel || Number.isNaN(base.getTime())) {
    return base;
  }

  const match = String(timeLabel).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return base;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3].toUpperCase();

  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  const result = new Date(base);
  result.setHours(hours, minutes, 0, 0);
  return result;
};

const getWaitingStage = ({ gps }) => {
  // The boarding hold: while the bus sits at the PICKUP / boarding station it
  // waits up to WAITING_STAGE_MINUTES for passengers to board. This happens at
  // the origin around departure time — it must NEVER trigger at the destination
  // drop-off (where the trip simply ends).
  const isAtBoardingStation = String(gps?.status || '').toLowerCase() === 'scheduled';

  if (!gps || !isAtBoardingStation) {
    return {
      isWaiting: false,
      waitWindowMinutes: WAITING_STAGE_MINUTES,
      waitedMinutes: 0,
      remainingWaitMinutes: WAITING_STAGE_MINUTES,
      startedAt: null,
      endsAt: null
    };
  }

  const startedAt = new Date(gps.updatedAt || Date.now());
  const endsAt = new Date(startedAt.getTime() + WAITING_STAGE_MINUTES * 60 * 1000);
  const waitedMinutes = Math.max(Math.round((Date.now() - startedAt.getTime()) / 60000), 0);
  const remainingWaitMinutes = Math.max(Math.ceil((endsAt.getTime() - Date.now()) / 60000), 0);

  return {
    isWaiting: Date.now() <= endsAt.getTime(),
    waitWindowMinutes: WAITING_STAGE_MINUTES,
    waitedMinutes,
    remainingWaitMinutes,
    startedAt: startedAt.toISOString(),
    endsAt: endsAt.toISOString()
  };
};

const mapTripTracking = (booking, gps, history) => {
  const coords = routeCoordinates(booking.schedule.route.from, booking.schedule.route.to);
  const current = gps
    ? { lat: gps.lat, lng: gps.lng }
    : null;
  const progressPct = computeProgress({
    source: coords.from,
    destination: coords.to,
    current,
    routeDistanceKm: booking.schedule.route.distance
  });
  const etaMinutes = computeEtaMinutes({
    destination: coords.to,
    current,
    speedKph: gps?.speedKph,
    fallbackArrivalAt: parseScheduleDateTime(booking.schedule.date, booking.schedule.arrivalTime)
  });

  // Boarding/pickup = origin (where passengers get on); Drop-off = destination.
  const boardingCity = booking.schedule?.route?.from;
  const dropOffCity = booking.schedule?.route?.to;
  const boardingLabel = getPickupLabel(boardingCity);
  const dropOffLabel = getPickupLabel(dropOffCity);
  const dropOffPoint = resolvePickupPoint(dropOffCity);
  const etaToDropOffMinutes = dropOffPoint
    ? computeEtaMinutes({
        destination: dropOffPoint,
        current,
        speedKph: gps?.speedKph,
        fallbackArrivalAt: parseScheduleDateTime(booking.schedule.date, booking.schedule.arrivalTime)
      })
    : null;

  const isDelayed = etaMinutes !== null && etaMinutes > 0 && new Date() > parseScheduleDateTime(booking.schedule.date, booking.schedule.arrivalTime);
  const staleMinutes = gps
    ? Math.round((Date.now() - new Date(gps.updatedAt).getTime()) / 60000)
    : null;
  const gpsOnline = staleMinutes !== null && staleMinutes <= 5;
  // Waiting is the boarding hold at the origin — keyed off the bus being parked
  // at the boarding station, not off the destination ETA.
  const waitingStage = getWaitingStage({ gps });
  const busStatus =
    booking.status === 'completed'
      ? 'COMPLETED'
      : booking.status === 'cancelled'
      ? 'CANCELLED'
      : waitingStage.isWaiting
        ? 'WAITING_AT_STOP'
        : isDelayed
          ? 'DELAYED'
          : String(gps?.status || 'ON_TIME').toUpperCase();

  return {
    trip: {
      id: booking.id,
      status: booking.status,
      travelDate: booking.schedule.date,
      departureAt: booking.schedule.departureTime,
      arrivalAt: booking.schedule.arrivalTime,
      route: {
        source: booking.schedule.route.from,
        destination: booking.schedule.route.to,
        distanceKm: booking.schedule.route.distance,
        estimatedMins: booking.schedule.route.duration
      },
      bus: {
        busNumber: booking.schedule.bus.operator || 'N/A',
        busName: booking.schedule.bus.busName,
        busType: booking.schedule.bus.busType
      }
    },
    tracking: {
      busStatus,
      gpsOnline,
      gpsStaleMinutes: staleMinutes,
      etaMinutes,
      boardingPoint: {
        label: boardingLabel,
        city: boardingCity
      },
      pickupPoint: {
        label: dropOffLabel,
        coordinates: dropOffPoint
      },
      etaToPickupMinutes: etaToDropOffMinutes,
      waitingStage,
      progressPct,
      currentLocation: gps
        ? {
            latitude: gps.lat,
            longitude: gps.lng,
            speedKph: gps.speedKph,
            updatedAt: gps.updatedAt,
            source: gps.source
          }
        : null,
      routeLine: {
        source: coords.from,
        destination: coords.to
      },
      history: history.map((p) => ({
        latitude: p.lat,
        longitude: p.lng,
        speedKph: p.speedKph,
        updatedAt: p.updatedAt
      }))
    }
  };
};

const updateTripLocation = async ({ tripId, scheduleId, latitude, longitude, speed, source, tripStatus }) => {
  let resolvedScheduleId = scheduleId;

  if (!resolvedScheduleId && tripId) {
    const booking = await prisma.booking.findUnique({
      where: { id: tripId },
      select: { scheduleId: true, status: true }
    });

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.status === 'cancelled') {
      throw new AppError('Cancelled booking cannot receive live updates', 409);
    }

    resolvedScheduleId = booking.scheduleId;
  }

  if (!resolvedScheduleId) {
    throw new AppError('scheduleId or tripId is required', 400);
  }

  const schedule = await prisma.busSchedule.findUnique({
    where: { id: resolvedScheduleId },
    select: { id: true }
  });

  if (!schedule) {
    throw new AppError('Schedule not found', 404);
  }

  const location = updateManualGps(resolvedScheduleId, {
    lat: latitude,
    lng: longitude,
    speedKph: speed ?? null,
    status: tripStatus ? String(tripStatus).toLowerCase() : undefined
  });

  return {
    tripId: tripId || null,
    scheduleId: resolvedScheduleId,
    location: {
      latitude: location.lat,
      longitude: location.lng,
      speedKph: location.speedKph,
      updatedAt: location.updatedAt
    }
  };
};

const getTripTrackingForUser = async ({ tripId, userId, role }) => {
  const allowed = await canAccessTripTracking({ tripId, userId, role });
  if (!allowed) {
    throw new AppError('You are not authorized to track this trip', 403);
  }

  const booking = await prisma.booking.findUnique({
    where: { id: tripId },
    include: {
      schedule: {
        include: {
          route: true,
          bus: true
        }
      }
    }
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  const latestLocation = getLiveGps(booking.schedule);
  const history = getGpsHistory(booking.scheduleId).slice(-40);

  return mapTripTracking(booking, latestLocation, history);
};

const sendArrivalAlertsForTrip = async (tripId) => {
  const booking = await prisma.booking.findUnique({
    where: { id: tripId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      schedule: {
        include: {
          bus: true,
          route: true
        }
      }
    }
  });

  if (!booking || booking.status === 'cancelled') {
    return { sent: 0 };
  }

  const latestLocation = getLiveGps(booking.schedule);
  const current = latestLocation ? { lat: latestLocation.lat, lng: latestLocation.lng } : null;
  const boardingCity = booking.schedule?.route?.from;
  const dropOffCity = booking.schedule?.route?.to;
  const boardingLabel = getPickupLabel(boardingCity);
  const dropOffLabel = getPickupLabel(dropOffCity);
  const dropOffPoint = resolvePickupPoint(dropOffCity);
  const etaMinutes = dropOffPoint
    ? await getEtaToPickupMinutes({
        current,
        pickupPoint: dropOffPoint,
        speedKph: latestLocation?.speedKph,
        fallbackArrivalAt: parseScheduleDateTime(booking.schedule.date, booking.schedule.arrivalTime)
      })
    : null;
  // Boarding hold at the origin — independent of the destination ETA.
  const waitingStage = getWaitingStage({ gps: latestLocation });

  const scheduleBookings = await prisma.booking.findMany({
    where: {
      scheduleId: booking.scheduleId,
      status: { in: TRACKING_WINDOW_STATUSES }
    },
    include: {
      user: {
        select: { id: true, name: true, email: true }
      }
    }
  });

  let sent = 0;
  for (const currentBooking of scheduleBookings) {
    if (!currentBooking.user?.email) {
      continue;
    }

    const trackingLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/tracking/trip/${currentBooking.id}`;
    const tripPayload = {
      id: currentBooking.id,
      route: {
        source: booking.schedule.route.from,
        destination: booking.schedule.route.to
      },
      bus: {
        busNumber: booking.schedule.bus.operator,
        busName: booking.schedule.bus.busName
      }
    };

    if (etaMinutes !== null && etaMinutes <= 30 && etaMinutes >= 1 && !sentPreArrivalAlerts.has(currentBooking.id)) {
      const expectedArrivalAt = new Date(Date.now() + etaMinutes * 60 * 1000);
      const mailResult = await sendBusArrivalAlertEmail({
        to: currentBooking.contactEmail || currentBooking.user.email,
        name: currentBooking.contactName || currentBooking.user.name,
        trip: tripPayload,
        etaMinutes,
        trackingLink,
        pickupLabel: dropOffLabel,
        expectedArrivalAt
      });

      if (mailResult.sent) {
        sentPreArrivalAlerts.add(currentBooking.id);
        sent += 1;
      }
    }

    if (waitingStage.isWaiting && !sentStopArrivalAlerts.has(currentBooking.id)) {
      const mailResult = await sendBusWaitingAtStopEmail({
        to: currentBooking.contactEmail || currentBooking.user.email,
        name: currentBooking.contactName || currentBooking.user.name,
        trip: tripPayload,
        trackingLink,
        pickupLabel: boardingLabel,
        waitMinutesRemaining: waitingStage.remainingWaitMinutes
      });

      if (mailResult.sent) {
        sentStopArrivalAlerts.add(currentBooking.id);
        sent += 1;
      }
    }
  }

  return { sent, etaMinutes, pickupPoint: dropOffLabel, waitingStage };
};

module.exports = {
  updateTripLocation,
  getTripTrackingForUser,
  sendArrivalAlertsForTrip
};
