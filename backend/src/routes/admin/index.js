const express = require('express');
const adminAuthRoutes = require('../../modules/adminAuth/adminAuth.routes');
const dashboardRoutes = require('../../modules/dashboard/dashboard.routes');
const busesRoutes = require('../../modules/buses/buses.routes');
const dashboardController = require('../../modules/dashboard/dashboard.controller');
const asyncHandler = require('../../middleware/asyncHandler');
const { authenticate, requireAdmin } = require('../../middleware/auth');

const router = express.Router();

router.use('/auth', adminAuthRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/buses', busesRoutes);
router.get('/stats', authenticate, requireAdmin, asyncHandler(dashboardController.getLegacyStats));

module.exports = router;
