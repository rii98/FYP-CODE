const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const errorHandler = require('./src/middleware/errorHandler');

// Load environment variables
dotenv.config();

// Import routes
const authRoutes = require('./routes/auth');
const routeRoutes = require('./routes/routes');
const busRoutes = require('./routes/buses');
const packageRoutes = require('./routes/packages');
const bookingRoutes = require('./routes/bookings');
const seatRoutes = require('./routes/seats');
const contactRoutes = require('./routes/contact');
const uploadRoutes = require('./routes/upload');
const gpsRoutes = require('./routes/gps');
const notificationRoutes = require('./routes/notifications');
const trackingRoutes = require('./src/modules/tracking/tracking.routes');
const reviewsRoutes = require('./routes/reviews');
const { startTrackingNotifier } = require('./src/jobs/trackingNotifier');
const { startSeatLockSweeper } = require('./src/jobs/seatLockSweeper');
const { PrismaClient } = require('@prisma/client');
const { syncScheduleDatesIfStale } = require('./services/scheduleDates');

const prisma = new PrismaClient();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/buses', busRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/seats', seatRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/gps', gpsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api', trackingRoutes);

// Admin Routes (modular)
const adminRoutes = require('./src/routes/admin');
app.use('/api/admin', adminRoutes);

// User Routes (Admin & Profile)
const usersRoutes = require('./routes/users');
app.use('/api/users', usersRoutes);

// Health check endpoint

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'TravelPort API is running' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Centralized error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

startTrackingNotifier();
startSeatLockSweeper();

app.listen(PORT, async () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📡 API available at http://localhost:${PORT}/api`);
  try {
    const result = await syncScheduleDatesIfStale(prisma);
    if (result.shifted) {
      console.log(`📅 Shifted ${result.count} bus schedules forward (${result.upcoming} now in the next 7 days)`);
    }
  } catch (error) {
    console.error('Schedule date sync failed:', error.message);
  }
});

module.exports = app;

