const express = require('express');
const asyncHandler = require('../../middleware/asyncHandler');
const validateRequest = require('../../middleware/validateRequest');
const { updateLocationValidation, getTrackingValidation } = require('./tracking.validation');
const controller = require('./tracking.controller');
const { authenticateToken } = require('../../../middleware/auth');

const router = express.Router();

// Driver/GPS/Admin location updates
router.post(
  '/driver/location/update',
  authenticateToken,
  updateLocationValidation,
  validateRequest,
  asyncHandler(controller.updateLocation)
);

// Passenger tracking endpoint (must be logged in and own booking for that trip)
router.get(
  '/tracking/trip/:tripId',
  authenticateToken,
  getTrackingValidation,
  validateRequest,
  asyncHandler(controller.getTripTracking)
);

// Admin manual endpoint to run 30-minute alert check for a trip
router.post(
  '/tracking/trip/:tripId/notify-arrival-check',
  authenticateToken,
  getTrackingValidation,
  validateRequest,
  asyncHandler(controller.triggerArrivalCheck)
);

module.exports = router;
