const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../lib/prisma');
const AppError = require('../../utils/AppError');
const { cleanEmail } = require('../../utils/sanitize');

const toAdminPayload = (admin) => ({
  id: admin.id,
  name: admin.name,
  email: admin.email,
  role: admin.role,
  createdAt: admin.createdAt,
  updatedAt: admin.updatedAt
});

const signToken = (user) =>
  jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const loginAdmin = async ({ email, password }) => {
  const normalizedEmail = cleanEmail(email);

  const admin = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  });

  if (!admin || admin.role !== 'ADMIN') {
    throw new AppError('Invalid credentials', 401);
  }

  if (admin.authProvider !== 'LOCAL' || !admin.password) {
    throw new AppError('Admin account does not support password login', 400);
  }

  const isPasswordValid = await bcrypt.compare(password, admin.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  return {
    token: signToken(admin),
    admin: toAdminPayload(admin)
  };
};

const getCurrentAdmin = async (adminId) => {
  const admin = await prisma.user.findUnique({
    where: { id: adminId }
  });

  if (!admin || admin.role !== 'ADMIN') {
    throw new AppError('Admin user not found', 404);
  }

  return toAdminPayload(admin);
};

module.exports = {
  loginAdmin,
  getCurrentAdmin
};
