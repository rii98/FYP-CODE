const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');

const prisma = new PrismaClient();

// Get all routes
router.get('/', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      orderBy: [
        { isPopular: 'desc' },
        { from: 'asc' }
      ]
    });

    res.json({
      success: true,
      data: routes
    });
  } catch (error) {
    console.error('Get routes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching routes',
      error: error.message
    });
  }
});

// Get popular routes
router.get('/popular/list', async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      where: { isPopular: true },
      orderBy: { from: 'asc' },
      take: 6
    });

    res.json({
      success: true,
      data: routes
    });
  } catch (error) {
    console.error('Get popular routes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching popular routes',
      error: error.message
    });
  }
});

// Get single route
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const route = await prisma.route.findUnique({
      where: { id },
      include: {
        busSchedules: {
          include: {
            bus: true
          }
        }
      }
    });

    if (!route) {
      return res.status(404).json({
        success: false,
        message: 'Route not found'
      });
    }

    res.json({
      success: true,
      data: route
    });
  } catch (error) {
    console.error('Get route error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching route',
      error: error.message
    });
  }
});

// --- Admin Endpoints ---

// Create Route
router.post('/', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { from, to, distance, duration, basePrice, isPopular } = req.body;

    const route = await prisma.route.create({
      data: {
        from,
        to,
        distance: parseFloat(distance),
        duration,
        basePrice: parseFloat(basePrice),
        isPopular: isPopular || false
      }
    });

    res.status(201).json({ success: true, message: 'Route created successfully', data: route });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error creating route', error: error.message });
  }
});

// Update Route
router.put('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { from, to, distance, duration, basePrice, isPopular } = req.body;

    const route = await prisma.route.update({
      where: { id },
      data: {
        from,
        to,
        distance: parseFloat(distance),
        duration,
        basePrice: parseFloat(basePrice),
        isPopular: isPopular
      }
    });

    res.json({ success: true, message: 'Route updated successfully', data: route });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating route', error: error.message });
  }
});

// Delete Route
router.delete('/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.route.delete({ where: { id } });
    res.json({ success: true, message: 'Route deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting route', error: error.message });
  }
});

module.exports = router;

