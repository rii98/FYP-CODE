const express = require('express');
const asyncHandler = require('../../middleware/asyncHandler');
const validateRequest = require('../../middleware/validateRequest');
const { authenticate, requireAdmin } = require('../../middleware/auth');
const controller = require('./adminAuth.controller');
const { loginValidation } = require('./adminAuth.validation');

const router = express.Router();

router.post('/login', loginValidation, validateRequest, asyncHandler(controller.login));
router.post('/logout', authenticate, requireAdmin, asyncHandler(controller.logout));
router.get('/me', authenticate, requireAdmin, asyncHandler(controller.me));

module.exports = router;

