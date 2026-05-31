const { body, param } = require('express-validator');

const updateLocationValidation = [
  body('tripId').optional().isString().notEmpty().withMessage('tripId must be a valid identifier'),
  body('scheduleId').optional().isString().notEmpty().withMessage('scheduleId must be a valid identifier'),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('latitude must be between -90 and 90'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('longitude must be between -180 and 180'),
  body('speed').optional().isFloat({ min: 0, max: 250 }).withMessage('speed must be between 0 and 250'),
  body('timestamp').optional().isISO8601().withMessage('timestamp must be valid ISO datetime'),
  body('source').optional().isIn(['DRIVER_APP', 'GPS_DEVICE', 'ADMIN_SIM']).withMessage('invalid GPS source'),
  body('tripStatus')
    .optional()
    .isIn(['SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DELAYED'])
    .withMessage('invalid tripStatus')
];

const getTrackingValidation = [param('tripId').isString().notEmpty().withMessage('tripId must be a valid identifier')];

module.exports = {
  updateLocationValidation,
  getTrackingValidation
};
