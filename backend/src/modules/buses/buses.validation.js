const { body, param, query } = require('express-validator');

const allowedStatuses = ['ACTIVE', 'INACTIVE', 'MAINTENANCE'];

const listBusesValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(allowedStatuses).withMessage(`Status must be one of: ${allowedStatuses.join(', ')}`),
  query('sortBy').optional().isIn(['createdAt', 'updatedAt', 'busNumber', 'busName', 'totalSeats']).withMessage('Invalid sortBy field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('sortOrder must be asc or desc')
];

const busIdValidation = [param('id').isInt({ min: 1 }).withMessage('Bus id must be a positive integer')];

const createBusValidation = [
  body('busNumber').trim().isLength({ min: 2, max: 30 }).withMessage('Bus number must be between 2 and 30 characters'),
  body('busName').trim().isLength({ min: 2, max: 100 }).withMessage('Bus name must be between 2 and 100 characters'),
  body('operator').trim().isLength({ min: 2, max: 100 }).withMessage('Operator is required'),
  body('busType').trim().isLength({ min: 2, max: 50 }).withMessage('Bus type is required'),
  body('totalSeats').isInt({ min: 1, max: 120 }).withMessage('Total seats must be between 1 and 120'),
  body('driverName').optional({ values: 'falsy' }).trim().isLength({ min: 2, max: 100 }).withMessage('Driver name must be 2-100 characters'),
  body('driverContact').optional({ values: 'falsy' }).trim().isLength({ min: 7, max: 20 }).withMessage('Driver contact must be 7-20 characters'),
  body('status').optional().isIn(allowedStatuses).withMessage(`Status must be one of: ${allowedStatuses.join(', ')}`),
  body('amenities').optional().isArray().withMessage('Amenities must be an array')
];

const updateBusValidation = [
  ...busIdValidation,
  body('busNumber').optional().trim().isLength({ min: 2, max: 30 }).withMessage('Bus number must be between 2 and 30 characters'),
  body('busName').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Bus name must be between 2 and 100 characters'),
  body('operator').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Operator must be between 2 and 100 characters'),
  body('busType').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Bus type must be between 2 and 50 characters'),
  body('totalSeats').optional().isInt({ min: 1, max: 120 }).withMessage('Total seats must be between 1 and 120'),
  body('driverName').optional({ values: 'falsy' }).trim().isLength({ min: 2, max: 100 }).withMessage('Driver name must be 2-100 characters'),
  body('driverContact').optional({ values: 'falsy' }).trim().isLength({ min: 7, max: 20 }).withMessage('Driver contact must be 7-20 characters'),
  body('status').optional().isIn(allowedStatuses).withMessage(`Status must be one of: ${allowedStatuses.join(', ')}`),
  body('amenities').optional().isArray().withMessage('Amenities must be an array')
];

const updateBusStatusValidation = [
  ...busIdValidation,
  body('status').isIn(allowedStatuses).withMessage(`Status must be one of: ${allowedStatuses.join(', ')}`)
];

module.exports = {
  listBusesValidation,
  busIdValidation,
  createBusValidation,
  updateBusValidation,
  updateBusStatusValidation
};
