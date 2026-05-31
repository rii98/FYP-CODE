const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { sendPasswordResetEmail } = require('../utils/mailer');
const { notifyAdmins } = require('../utils/adminNotifications');

const prisma = new PrismaClient();

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const ALLOWED_PUBLIC_ROLES = ['passenger', 'staff'];

const cleanInput = (value = '') => String(value).trim();
const cleanEmail = (value = '') => String(value).trim().toLowerCase();

const toUserResponse = (user, extras = {}) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  authProvider: user.authProvider,
  isEmailVerified: user.isEmailVerified,
  createdAt: user.createdAt,
  avatarUrl: extras.avatarUrl || null,
  needsPhone: !String(user.phone || '').trim()
});

const createAccessToken = (user) => {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const getValidationErrors = (req) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return null;
  }

  return errors.array().map((error) => ({
    field: error.path,
    message: error.msg
  }));
};

const checkPasswordStrength = (password) => {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return 'Password must be at least 8 characters long';
  }

  if (!PASSWORD_REGEX.test(password)) {
    return 'Password must include uppercase, lowercase, number, and special character';
  }

  return null;
};

const validateRole = (role) => {
  if (!role) {
    return 'passenger';
  }

  const normalized = String(role).trim().toLowerCase();
  if (!ALLOWED_PUBLIC_ROLES.includes(normalized)) {
    return 'passenger';
  }

  return normalized;
};

const buildClientError = (res, status, message, errors = null) => {
  return res.status(status).json({
    success: false,
    message,
    ...(errors ? { errors } : {})
  });
};

const googleClient = new OAuth2Client();

const verifyGoogleIdToken = async (idToken) => {
  const allowedClientIds = [
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_WEB_CLIENT_ID
  ].filter(Boolean);

  if (allowedClientIds.length === 0) {
    throw new Error('Google OAuth client ID is not configured on server');
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: allowedClientIds
  });

  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error('Google token payload is missing');
  }

  if (!payload.email || !payload.email_verified) {
    throw new Error('Google account email is not verified');
  }

  const issuer = payload.iss;
  if (issuer !== 'accounts.google.com' && issuer !== 'https://accounts.google.com') {
    throw new Error('Invalid Google token issuer');
  }

  const expiryMs = Number(payload.exp || 0) * 1000;
  if (!expiryMs || expiryMs <= Date.now()) {
    throw new Error('Google token has expired');
  }

  return payload;
};

router.get('/check-email', [query('email').isEmail().withMessage('Please provide a valid email')], async (req, res) => {
  try {
    const validationErrors = getValidationErrors(req);
    if (validationErrors) {
      return buildClientError(res, 400, 'Validation failed', validationErrors);
    }

    const email = cleanEmail(req.query.email);
    const existingUser = await prisma.user.findUnique({ where: { email } });

    res.json({
      success: true,
      data: {
        exists: Boolean(existingUser),
        provider: existingUser ? existingUser.authProvider : null
      }
    });
  } catch (error) {
    console.error('Check email error:', error);
    res.status(500).json({ success: false, message: 'Could not validate email right now' });
  }
});

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be between 2 and 60 characters'),
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').isString().withMessage('Password is required'),
    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Phone number is required')
      .matches(PHONE_REGEX)
      .withMessage('Please enter a valid phone number'),
    body('role').optional().isString().withMessage('Role must be a string')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const name = cleanInput(req.body.name);
      const email = cleanEmail(req.body.email);
      const phone = cleanInput(req.body.phone || '');
      const role = 'passenger';
      const password = String(req.body.password || '');

      const passwordError = checkPasswordStrength(password);
      if (passwordError) {
        return buildClientError(res, 400, passwordError, [{ field: 'password', message: passwordError }]);
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return buildClientError(res, 409, 'An account with this email already exists');
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      const user = await prisma.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          phone: phone || null,
          role,
          authProvider: 'local',
          isEmailVerified: false
        }
      });

      const token = createAccessToken(user);

      notifyAdmins({
        title: 'New User Registered',
        message: `${user.name} created a new passenger account (${user.email}).`
      });

      res.status(201).json({
        success: true,
        message: 'Account created successfully',
        data: {
          user: toUserResponse(user),
          token
        }
      });
    } catch (error) {
      console.error('Register error:', error);
      res.status(500).json({ success: false, message: 'Could not create account right now' });
    }
  }
);

router.post(
  '/login',
  [
    body('identifier').optional().isString().withMessage('Identifier must be text'),
    body('email').optional().isEmail().withMessage('Please provide a valid email'),
    body('password').isString().notEmpty().withMessage('Password is required')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const identifier = cleanInput(req.body.identifier || req.body.email || '');
      if (!identifier) {
        return buildClientError(res, 400, 'Email or username is required', [{ field: 'identifier', message: 'Email or username is required' }]);
      }

      const password = String(req.body.password || '');
      const email = cleanEmail(identifier);

      const user = await prisma.user.findFirst({
        where: {
          OR: [{ email }, { name: identifier }]
        }
      });

      if (!user) {
        return buildClientError(res, 401, 'Account not found or invalid credentials');
      }

      if (user.authProvider === 'google' && !user.password) {
        return buildClientError(res, 400, 'This account uses Google sign-in. Please continue with Google.');
      }

      const isPasswordValid = await bcrypt.compare(password, user.password || '');
      if (!isPasswordValid) {
        return buildClientError(res, 401, 'Invalid email/username or password');
      }

      const token = createAccessToken(user);

      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: toUserResponse(user),
          token
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ success: false, message: 'Could not login right now' });
    }
  }
);

router.post(
  '/google',
  [body('idToken').isString().notEmpty().withMessage('Google token is required')],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const idToken = req.body.idToken;
      const tokenInfo = await verifyGoogleIdToken(idToken);

      const email = cleanEmail(tokenInfo.email);
      const googleId = cleanInput(tokenInfo.sub);
      const fullName = cleanInput(tokenInfo.name || tokenInfo.given_name || email.split('@')[0]);

      let user = await prisma.user.findUnique({ where: { email } });
      let isNewUser = false;

      if (!user) {
        user = await prisma.user.create({
          data: {
            name: fullName,
            email,
            phone: null,
            role: 'passenger',
            authProvider: 'google',
            googleId,
            isEmailVerified: true,
            password: null
          }
        });
        isNewUser = true;
        notifyAdmins({
          title: 'New User Registered',
          message: `${user.name} created a new Google passenger account (${user.email}).`
        });
      } else if (user.authProvider === 'local') {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            authProvider: 'google',
            googleId,
            isEmailVerified: true
          }
        });
      } else if (user.authProvider === 'google' && user.googleId !== googleId) {
        return buildClientError(res, 409, 'Google account mismatch. Please contact support.');
      }

      const token = createAccessToken(user);

      res.json({
        success: true,
        message: isNewUser ? 'Google account created successfully' : 'Google login successful',
        data: {
          user: toUserResponse(user, { avatarUrl: cleanInput(tokenInfo.picture || '') || null }),
          token,
          isNewUser
        }
      });
    } catch (error) {
      console.error('Google login error:', error);
      res.status(401).json({
        success: false,
        message: 'Google authentication failed. Please try again.',
        ...(process.env.NODE_ENV !== 'production' && {
          debug: error.message
        })
      });
    }
  }
);

router.post('/forgot-password', [body('email').isEmail().withMessage('Please provide a valid email')], async (req, res) => {
  try {
    const validationErrors = getValidationErrors(req);
    if (validationErrors) {
      return buildClientError(res, 400, 'Validation failed', validationErrors);
    }

    const email = cleanEmail(req.body.email);
    const user = await prisma.user.findUnique({ where: { email } });

    // Keep same response shape for account enumeration safety.
    const genericMessage = 'If this email is registered, a password reset link has been sent.';

    if (!user) {
      return res.json({ success: true, message: genericMessage });
    }

    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() }
    });

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 1000 * 60 * 15); // 15 minutes

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt
      }
    });

    const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3000';
    const resetLink = `${frontendBase}/reset-password?token=${rawToken}`;

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetLink
    });

    res.json({
      success: true,
      message: genericMessage,
      ...(process.env.NODE_ENV !== 'production' && { data: { resetLink } })
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Unable to process forgot password request' });
  }
});

router.post(
  '/reset-password',
  [
    body('token').isString().notEmpty().withMessage('Reset token is required'),
    body('password').isString().notEmpty().withMessage('New password is required'),
    body('confirmPassword').isString().notEmpty().withMessage('Please confirm your password')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const token = cleanInput(req.body.token);
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (password !== confirmPassword) {
        return buildClientError(res, 400, 'Passwords do not match', [{ field: 'confirmPassword', message: 'Passwords do not match' }]);
      }

      const passwordError = checkPasswordStrength(password);
      if (passwordError) {
        return buildClientError(res, 400, passwordError, [{ field: 'password', message: passwordError }]);
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const resetRecord = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: true }
      });

      if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt.getTime() <= Date.now()) {
        return buildClientError(res, 400, 'This reset link is invalid or has expired');
      }

      const passwordHash = await bcrypt.hash(password, 12);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: resetRecord.userId },
          data: {
            password: passwordHash,
            authProvider: 'local',
            isEmailVerified: true
          }
        }),
        prisma.passwordResetToken.update({
          where: { id: resetRecord.id },
          data: { usedAt: new Date() }
        })
      ]);

      res.json({ success: true, message: 'Password has been reset successfully' });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ success: false, message: 'Could not reset password right now' });
    }
  }
);

router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.userId } });

    if (!user) {
      return buildClientError(res, 404, 'User not found');
    }

    res.json({ success: true, data: toUserResponse(user) });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ success: false, message: 'Could not fetch user profile' });
  }
});

router.put(
  '/update-profile',
  authenticateToken,
  [
    body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be between 2 and 60 characters'),
    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Phone number is required')
      .matches(PHONE_REGEX)
      .withMessage('Please enter a valid phone number')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const user = await prisma.user.update({
        where: { id: req.user.userId },
        data: {
          name: cleanInput(req.body.name),
          phone: cleanInput(req.body.phone)
        }
      });

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: toUserResponse(user)
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ success: false, message: 'Could not update profile' });
    }
  }
);

router.patch(
  '/phone',
  authenticateToken,
  [
    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Phone number is required')
      .matches(PHONE_REGEX)
      .withMessage('Please enter a valid phone number')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const user = await prisma.user.update({
        where: { id: req.user.userId },
        data: { phone: cleanInput(req.body.phone) }
      });

      res.json({
        success: true,
        message: 'Phone number saved successfully',
        data: toUserResponse(user)
      });
    } catch (error) {
      console.error('Update phone error:', error);
      res.status(500).json({ success: false, message: 'Could not save phone number' });
    }
  }
);

router.put(
  '/change-password',
  authenticateToken,
  [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    body('newPassword').isString().notEmpty().withMessage('New password is required')
  ],
  async (req, res) => {
    try {
      const validationErrors = getValidationErrors(req);
      if (validationErrors) {
        return buildClientError(res, 400, 'Validation failed', validationErrors);
      }

      const currentPassword = String(req.body.currentPassword || '');
      const newPassword = String(req.body.newPassword || '');

      const user = await prisma.user.findUnique({ where: { id: req.user.userId } });
      if (!user || !user.password) {
        return buildClientError(res, 400, 'Password update is unavailable for this account');
      }

      const passwordError = checkPasswordStrength(newPassword);
      if (passwordError) {
        return buildClientError(res, 400, passwordError, [{ field: 'newPassword', message: passwordError }]);
      }

      const isValid = await bcrypt.compare(currentPassword, user.password);
      if (!isValid) {
        return buildClientError(res, 400, 'Incorrect current password');
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({
        where: { id: req.user.userId },
        data: { password: hashedPassword, authProvider: 'local' }
      });

      res.json({ success: true, message: 'Password updated successfully' });
    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({ success: false, message: 'Could not update password' });
    }
  }
);

module.exports = router;
