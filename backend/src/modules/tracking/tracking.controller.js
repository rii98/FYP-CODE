const trackingService = require('./tracking.service');
const { ok } = require('../../utils/apiResponse');

const updateLocation = async (req, res) => {
  const role = String(req.user.role || '').toUpperCase();
  if (!['ADMIN', 'STAFF'].includes(role)) {
    return res.status(403).json({
      success: false,
      message: 'Only admin/staff/driver endpoints can update live location'
    });
  }

  const data = await trackingService.updateTripLocation({
    tripId: req.body.tripId,
    scheduleId: req.body.scheduleId,
    latitude: Number(req.body.latitude),
    longitude: Number(req.body.longitude),
    speed: req.body.speed !== undefined ? Number(req.body.speed) : undefined,
    timestamp: req.body.timestamp,
    source: req.body.source,
    tripStatus: req.body.tripStatus
  });

  if (data.tripId) {
    await trackingService.sendArrivalAlertsForTrip(data.tripId);
  }
  return ok(res, data, 'Location updated');
};

const getTripTracking = async (req, res) => {
  const data = await trackingService.getTripTrackingForUser({
    tripId: req.params.tripId,
    userId: req.user.userId || req.user.id,
    role: req.user.role
  });
  return ok(res, data, 'Tracking data loaded');
};

const triggerArrivalCheck = async (req, res) => {
  const role = String(req.user.role || '').toUpperCase();
  if (role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }

  const tripId = req.params.tripId;
  const data = await trackingService.sendArrivalAlertsForTrip(tripId);
  return ok(res, data, 'Arrival notification check completed');
};

module.exports = {
  updateLocation,
  getTripTracking,
  triggerArrivalCheck
};
