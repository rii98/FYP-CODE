const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const { body, validationResult } = require('express-validator');
const { notifyAdmins } = require('../utils/adminNotifications');

const prisma = new PrismaClient();

// Helper to parse stored package message
const parseStoredPackageBooking = (contact) => {
  try {
    return JSON.parse(contact.message);
  } catch (error) {
    return null;
  }
};

// Helper: Recalculate and update Bus average rating & count
const recalculateBusRating = async (busId) => {
  if (!busId) return;
  const reviews = await prisma.busReview.findMany({
    where: { busId, status: 'approved' }
  });
  const count = reviews.length;
  const avg = count > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / count) : 0;
  
  await prisma.bus.update({
    where: { id: busId },
    data: {
      rating: parseFloat(avg.toFixed(1)),
      reviews: count
    }
  });
};

// Helper: Recalculate and update Package average rating & count
const recalculatePackageRating = async (packageId) => {
  if (!packageId) return;
  const reviews = await prisma.packageReview.findMany({
    where: { packageId, status: 'approved' }
  });
  const count = reviews.length;
  const avg = count > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / count) : 0;
  
  await prisma.package.update({
    where: { id: packageId },
    data: {
      rating: parseFloat(avg.toFixed(1)),
      reviews: count
    }
  });
};

/* ==========================================================================
   USER ENDPOINTS - SUBMIT REVIEWS
   ========================================================================== */

// Submit Bus Review
router.post(
  '/bus',
  authenticateToken,
  [
    body('bookingId').trim().notEmpty().withMessage('Booking ID is required'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('reviewText').trim().notEmpty().withMessage('Review text is required')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { bookingId, rating, reviewText } = req.body;
    const userId = req.user.userId;

    try {
      // Find the booking and check constraints
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { schedule: true, busReview: true }
      });

      if (!booking) {
        return res.status(404).json({ success: false, message: 'Bus booking not found' });
      }

      // Check ownership
      if (booking.userId !== userId) {
        return res.status(403).json({ success: false, message: 'You do not own this booking' });
      }

      // Check status is completed
      if (booking.status.toLowerCase() !== 'completed') {
        return res.status(400).json({ success: false, message: 'You can only review completed trips' });
      }

      // Prevent duplicate reviews
      if (booking.busReview) {
        return res.status(400).json({ success: false, message: 'You have already reviewed this booking' });
      }

      // Submit review as pending
      const review = await prisma.busReview.create({
        data: {
          userId,
          busId: booking.schedule.busId,
          bookingId,
          rating: Number(rating),
          reviewText,
          status: 'pending'
        }
      });

      // Notify admins so they can moderate the new review.
      notifyAdmins({
        title: 'New Bus Review – Pending Approval',
        message: `A customer submitted a ${rating}-star review for a bus trip. Open the reviews page to approve or reject it.`,
        link: '/admin/reviews'
      }).catch((err) => console.error('Admin review notify failed:', err.message));

      res.status(201).json({
        success: true,
        message: 'Review submitted successfully! It will be visible once approved by an administrator.',
        data: review
      });
    } catch (error) {
      console.error('Bus review submission error:', error);
      res.status(500).json({ success: false, message: 'Internal server error while submitting review' });
    }
  }
);

// Submit Package Review
router.post(
  '/package',
  authenticateToken,
  [
    body('bookingId').trim().notEmpty().withMessage('Booking ID is required'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('reviewText').trim().notEmpty().withMessage('Review text is required')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { bookingId, rating, reviewText } = req.body;
    const userId = req.user.userId;

    try {
      // Find package booking (Contact model record)
      const contact = await prisma.contact.findUnique({
        where: { id: bookingId },
        include: { packageReview: true }
      });

      if (!contact || !String(contact.subject || '').startsWith('PACKAGE_BOOKING::')) {
        return res.status(404).json({ success: false, message: 'Package booking not found' });
      }

      // Check ownership
      if (contact.email !== req.user.email) {
        return res.status(403).json({ success: false, message: 'You do not own this booking' });
      }

      // Check status is completed
      if (contact.status.toLowerCase() !== 'completed') {
        return res.status(400).json({ success: false, message: 'You can only review completed package trips' });
      }

      // Prevent duplicate reviews
      if (contact.packageReview) {
        return res.status(400).json({ success: false, message: 'You have already reviewed this booking' });
      }

      // Parse payload to grab packageId (may be null for custom AI trips)
      const payload = parseStoredPackageBooking(contact) || {};
      const packageId = payload.packageId || null;

      // Submit review as pending
      const review = await prisma.packageReview.create({
        data: {
          userId,
          packageId,
          bookingId,
          rating: Number(rating),
          reviewText,
          status: 'pending'
        }
      });

      // Notify admins so they can moderate the new review.
      notifyAdmins({
        title: 'New Package Review – Pending Approval',
        message: `${contact.name || 'A customer'} submitted a ${rating}-star review for the package "${payload.displayTitle || payload.packageTitle || 'Trip'}". Open the reviews page to approve or reject it.`,
        link: '/admin/reviews'
      }).catch((err) => console.error('Admin review notify failed:', err.message));

      res.status(201).json({
        success: true,
        message: 'Review submitted successfully! It will be visible once approved by an administrator.',
        data: review
      });
    } catch (error) {
      console.error('Package review submission error:', error);
      res.status(500).json({ success: false, message: 'Internal server error while submitting review' });
    }
  }
);

/* ==========================================================================
   PUBLIC ENDPOINTS - GET REVIEWS FOR A BUS OR PACKAGE
   ========================================================================== */

// Get approved reviews for a specific Bus
router.get('/bus/:busId', async (req, res) => {
  const { busId } = req.params;
  try {
    const reviews = await prisma.busReview.findMany({
      where: { busId, status: 'approved' },
      include: {
        user: {
          select: { name: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const total = reviews.length;
    const avg = total > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / total) : 0;

    res.json({
      success: true,
      data: {
        reviews,
        rating: parseFloat(avg.toFixed(1)),
        reviewsCount: total
      }
    });
  } catch (error) {
    console.error('Get bus reviews error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bus reviews' });
  }
});

// Get approved reviews for a specific Package
router.get('/package/:packageId', async (req, res) => {
  const { packageId } = req.params;
  try {
    const reviews = await prisma.packageReview.findMany({
      where: { packageId, status: 'approved' },
      include: {
        user: {
          select: { name: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const total = reviews.length;
    const avg = total > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / total) : 0;

    res.json({
      success: true,
      data: {
        reviews,
        rating: parseFloat(avg.toFixed(1)),
        reviewsCount: total
      }
    });
  } catch (error) {
    console.error('Get package reviews error:', error);
    res.status(500).json({ success: false, message: 'Error fetching package reviews' });
  }
});

/* ==========================================================================
   ADMIN ENDPOINTS - MODERATE REVIEWS
   ========================================================================== */

// Get all reviews (pending, approved, rejected) for moderation panel
router.get('/admin/all', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const busReviews = await prisma.busReview.findMany({
      include: {
        user: { select: { name: true, email: true } },
        bus: { select: { busName: true, operator: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    const packageReviews = await prisma.packageReview.findMany({
      include: {
        user: { select: { name: true, email: true } },
        package: { select: { title: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: {
        busReviews,
        packageReviews
      }
    });
  } catch (error) {
    console.error('Get admin reviews error:', error);
    res.status(500).json({ success: false, message: 'Error fetching reviews for moderation' });
  }
});

// Update review status (approve or reject)
router.patch('/admin/:type/:reviewId/status', authenticateToken, authorizeAdmin, async (req, res) => {
  const { type, reviewId } = req.params;
  const { status } = req.body;

  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value' });
  }

  try {
    if (type === 'bus') {
      const review = await prisma.busReview.update({
        where: { id: reviewId },
        data: { status }
      });
      // Recalculate bus aggregate rating
      await recalculateBusRating(review.busId);

      return res.json({ success: true, message: `Bus review status updated to ${status}`, data: review });
    } else if (type === 'package') {
      const review = await prisma.packageReview.update({
        where: { id: reviewId },
        data: { status }
      });
      // Recalculate package aggregate rating if a packageId is linked
      if (review.packageId) {
        await recalculatePackageRating(review.packageId);
      }

      return res.json({ success: true, message: `Package review status updated to ${status}`, data: review });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid review type. Must be bus or package.' });
    }
  } catch (error) {
    console.error('Update review status error:', error);
    res.status(500).json({ success: false, message: 'Error updating review status' });
  }
});

// Delete review
router.delete('/admin/:type/:reviewId', authenticateToken, authorizeAdmin, async (req, res) => {
  const { type, reviewId } = req.params;

  try {
    if (type === 'bus') {
      const review = await prisma.busReview.findUnique({ where: { id: reviewId } });
      if (!review) {
        return res.status(404).json({ success: false, message: 'Review not found' });
      }

      await prisma.busReview.delete({ where: { id: reviewId } });
      // Recalculate bus aggregate rating
      await recalculateBusRating(review.busId);

      return res.json({ success: true, message: 'Bus review deleted successfully' });
    } else if (type === 'package') {
      const review = await prisma.packageReview.findUnique({ where: { id: reviewId } });
      if (!review) {
        return res.status(404).json({ success: false, message: 'Review not found' });
      }

      await prisma.packageReview.delete({ where: { id: reviewId } });
      // Recalculate package aggregate rating if a packageId is linked
      if (review.packageId) {
        await recalculatePackageRating(review.packageId);
      }

      return res.json({ success: true, message: 'Package review deleted successfully' });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid review type. Must be bus or package.' });
    }
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ success: false, message: 'Error deleting review' });
  }
});

module.exports = router;
