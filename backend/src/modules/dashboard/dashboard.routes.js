const express = require('express');
const asyncHandler = require('../../middleware/asyncHandler');
const { authenticate, requireAdmin } = require('../../middleware/auth');
const controller = require('./dashboard.controller');

const router = express.Router();

router.get('/', authenticate, requireAdmin, asyncHandler(controller.getDashboard));
router.get('/stats', authenticate, requireAdmin, asyncHandler(controller.getLegacyStats));

module.exports = router;
