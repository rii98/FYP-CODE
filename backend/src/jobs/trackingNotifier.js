const prisma = require('../lib/prisma');
const trackingService = require('../modules/tracking/tracking.service');

let timer = null;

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

const runArrivalChecks = async () => {
  const now = new Date();
  const nextTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const previousThirtyMinutes = new Date(now.getTime() - 30 * 60 * 1000);

  const bookings = await prisma.booking.findMany({
    where: {
      status: { in: ['confirmed', 'pending'] }
    },
    include: {
      schedule: {
        select: {
          date: true,
          arrivalTime: true
        }
      }
    }
  });

  for (const booking of bookings) {
    const arrivalAt = parseScheduleDateTime(booking.schedule.date, booking.schedule.arrivalTime);
    if (arrivalAt < previousThirtyMinutes || arrivalAt > nextTwoHours) {
      continue;
    }

    try {
      await trackingService.sendArrivalAlertsForTrip(booking.id);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Arrival check failed for booking:', booking.id, error.message);
    }
  }
};

const startTrackingNotifier = () => {
  if (timer) {
    return;
  }

  timer = setInterval(() => {
    runArrivalChecks().catch((error) => {
      // eslint-disable-next-line no-console
      console.error('Tracking notifier run failed:', error.message);
    });
  }, 5 * 60 * 1000);
};

module.exports = {
  startTrackingNotifier
};
