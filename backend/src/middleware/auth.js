const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');
const prisma = require('../lib/prisma');

const getTokenFromHeader = (req) => {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  return token;
};

const authenticate = async (req, _res, next) => {
  const token = getTokenFromHeader(req);
  if (!token) {
    return next(new AppError('Access token required', 401));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    if (!user) {
      return next(new AppError('User not found for token', 401));
    }

    req.user = user;
    return next();
  } catch (_error) {
    return next(new AppError('Invalid or expired token', 401));
  }
};

const requireAdmin = (req, _res, next) => {
  const role = String(req.user?.role || '').toUpperCase();
  if (!req.user || role !== 'ADMIN') {
    return next(new AppError('Admin access required', 403));
  }

  return next();
};

module.exports = {
  authenticate,
  requireAdmin
};
