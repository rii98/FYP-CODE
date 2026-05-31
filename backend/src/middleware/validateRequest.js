const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const validateRequest = (req, _res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  const formatted = errors.array().map((error) => ({
    field: error.path,
    message: error.msg
  }));

  return next(new AppError('Validation failed', 400, formatted));
};

module.exports = validateRequest;

