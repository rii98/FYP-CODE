const reportsByBookingId = new Map();

const safeSeatCount = (seatNumbers) => {
  try {
    const parsed = Array.isArray(seatNumbers) ? seatNumbers : JSON.parse(seatNumbers || '[]');
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch (error) {
    return 0;
  }
};

const storeTripCompletionReports = ({ schedule, bookings, completedAt }) => {
  const activeBookings = Array.isArray(bookings) ? bookings.filter((booking) => booking.status !== 'cancelled') : [];
  const passengerCount = activeBookings.reduce((sum, booking) => sum + safeSeatCount(booking.seatNumbers), 0);
  const reportTime = new Date(completedAt || Date.now()).toISOString();

  activeBookings.forEach((booking) => {
    reportsByBookingId.set(String(booking.id), {
      bookingId: String(booking.id),
      scheduleId: String(booking.scheduleId),
      route: `${schedule?.route?.from || 'Source'} -> ${schedule?.route?.to || 'Destination'}`,
      busName: schedule?.bus?.busName || 'TravelPort Bus',
      actualArrivalTime: reportTime,
      passengerCount,
      totalBookings: activeBookings.length
    });
  });

  return {
    actualArrivalTime: reportTime,
    passengerCount,
    totalBookings: activeBookings.length
  };
};

const getTripReport = (bookingId) => reportsByBookingId.get(String(bookingId)) || null;

module.exports = {
  storeTripCompletionReports,
  getTripReport
};
