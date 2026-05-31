const { Prisma } = require('@prisma/client');

const errorHandler = (err, _req, res, _next) => {
  if (err.name === 'AppError') {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {})
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate value violates unique constraint',
        errors: [{ field: err.meta?.target?.join(', ') || 'unknown', message: 'Already exists' }]
      });
    }
  }

  // eslint-disable-next-line no-console
  console.error(err);

  return res.status(500).json({
    success: false,
    message: 'Internal server error'
  });
};

module.exports = errorHandler;

