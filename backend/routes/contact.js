const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const prisma = require('../src/lib/prisma');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const { sendPackageBookingConfirmationEmail, sendPackageUpdateEmail } = require('../utils/mailer');
const { notifyAdmins } = require('../utils/adminNotifications');

const getBaseUrl = (value, fallback) => String(value || fallback || '').trim().replace(/\/+$/, '');

const initiateKhaltiPaymentForPackage = async ({ contact, amount, customer, purchaseOrderId = null }) => {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  if (!secretKey) {
    throw new Error('KHALTI_SECRET_KEY is not configured');
  }

  const frontendUrl = getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000');
  const backendUrl = getBaseUrl(process.env.BACKEND_URL, 'http://localhost:5001');
  const khaltiBaseUrl = getBaseUrl(process.env.KHALTI_BASE_URL, 'https://dev.khalti.com');

  const response = await fetch(`${khaltiBaseUrl}/api/v2/epayment/initiate/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${secretKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      return_url: `${backendUrl}/api/contact/package-booking/payment/khalti/callback/${contact.id}`,
      website_url: frontendUrl,
      amount: Math.round(Number(amount) * 100),
      purchase_order_id: purchaseOrderId || `PKG_${contact.id}`,
      purchase_order_name: `Package booking #${contact.id}`,
      customer_info: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      }
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Khalti payment initiation failed');
  }

  return data;
};

const PACKAGE_BOOKING_PREFIX = 'PACKAGE_BOOKING::';
const PACKAGE_BOOKING_STATUSES = [
  'pending',
  'under review',
  'negotiation pending',
  'awaiting approval',
  'awaiting payment',
  'awaiting advance payment',
  'confirmed',
  'reserved (cash)',
  'preparing',
  'ongoing',
  'completed',
  'rejected',
  'cancelled',
  'cancellation requested',
  'refund processing',
  'refunded'
];

const toBookingId = (contactId) => `TRV-${String(contactId).slice(-6).toUpperCase()}`;
// Deep-link targets stored on notifications so clicking opens the exact booking.
const userTripLink = (bid) => `/my-trips?bookingId=${encodeURIComponent(bid || '')}`;
const adminTripLink = (bid) => `/admin/package-trips?bookingId=${encodeURIComponent(bid || '')}`;
const serializePackageBooking = (payload) => JSON.stringify(payload);
const parseStoredPackageBooking = (contact) => {
  try {
    return JSON.parse(contact.message);
  } catch (error) {
    return null;
  }
};

const parsePackageBooking = (contact) => {
  const payload = parseStoredPackageBooking(contact);
  if (!payload) {
    return null;
  }

  const inferredBookingType = payload.bookingType || (payload.customPlan ? 'custom-package' : 'fixed-package');
  const displayTitle = payload.displayTitle || (
    inferredBookingType === 'custom-package'
      ? `${payload.destination || 'Nepal'} Custom Plan`
      : (payload.packageTitle || 'Package Trip')
  );

  return {
    id: contact.id,
    bookingId: payload.bookingId || toBookingId(contact.id),
    travelerName: contact.name,
    travelerEmail: contact.email,
    travelerPhone: contact.phone || '',
    packageId: payload.packageId || null,
    bookingType: inferredBookingType,
    packageTitle: payload.packageTitle || 'Custom Plan',
    displayTitle,
    destination: payload.destination || '',
    travelDate: payload.travelDate || null,
    travelerCount: payload.travelerCount || 1,
    transport: payload.transport || '',
    hotelTier: payload.hotelTier || '',
    roomType: payload.roomType || '',
    activities: payload.activities || [],
    mealPreference: payload.mealPreference || 'Breakfast Only',
    budget: Number(payload.budget || 0),
    customNotes: payload.customNotes || '',
    originalRequest: payload.originalRequest || null,
    paymentMethod: payload.paymentMethod || 'CASH',
    paymentStatus: payload.paymentStatus || 'pending',
    paymentConfirmedAt: payload.paymentConfirmedAt || null,
    fullPaymentCollectedAt: payload.fullPaymentCollectedAt || null,
    totalPrice: payload.totalPrice || 0,
    advanceAmount: payload.advanceAmount || 0,
    pickupLocation: payload.pickupLocation || '',
    specialRequests: payload.specialRequests || '',
    itinerary: payload.itinerary || [],
    customPlan: payload.customPlan || null,
    status: String(contact.status || 'pending').toLowerCase(),
    adminProposal: payload.adminProposal || null,
    negotiationHistory: Array.isArray(payload.negotiationHistory) ? payload.negotiationHistory : [],
    userResponse: payload.userResponse || null,
    refundStatus: payload.refundStatus || null,
    refundPercent: payload.refundPercent || 0,
    refundAmount: payload.refundAmount || 0,
    packageOperations: payload.packageOperations || {
      hotelBooked: false,
      transportBooked: false,
      activitiesBooked: false,
      note: '',
      updatedAt: null
    },
    currentDay: payload.currentDay || 1,
    autoProgressDay: payload.autoProgressDay !== undefined ? payload.autoProgressDay : true,
    lastDayProgressedAt: payload.lastDayProgressedAt || null,
    packageReview: contact.packageReview || null,
    createdAt: contact.createdAt,
    updatedAt: contact.updatedAt
  };
};

const autoProgressTripDays = async (contact, prisma) => {
  const payload = parseStoredPackageBooking(contact);
  if (!payload || contact.status !== 'ongoing' || payload.autoProgressDay === false) {
    return contact;
  }

  const lastProgressStr = payload.lastDayProgressedAt || contact.updatedAt || contact.createdAt;
  const lastProgressDate = new Date(lastProgressStr);
  const now = new Date();
  const diffMs = now.getTime() - lastProgressDate.getTime();
  
  // Progress day every 24 hours (86,400,000 milliseconds)
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays <= 0) {
    return contact;
  }

  const itinerary = Array.isArray(payload.itinerary) ? payload.itinerary : [];
  const totalDays = itinerary.length || 5;
  const oldDay = payload.currentDay || 1;
  let nextDay = oldDay + diffDays;
  let nextStatus = 'ongoing';

  if (nextDay > totalDays) {
    nextDay = totalDays;
    nextStatus = 'completed';
  }

  // Update itinerary day statuses
  const updatedItinerary = itinerary.map((item, idx) => {
    const dayNum = idx + 1;
    let dayStatus = 'upcoming';
    if (dayNum < nextDay) dayStatus = 'completed';
    else if (dayNum === nextDay && nextStatus === 'ongoing') dayStatus = 'ongoing';
    else if (dayNum === nextDay && nextStatus === 'completed') dayStatus = 'completed';

    if (typeof item === 'string') {
      const splitIdx = item.indexOf(':');
      const title = splitIdx !== -1 ? item.substring(0, splitIdx) : `Day ${dayNum}`;
      const description = splitIdx !== -1 ? item.substring(splitIdx + 1).trim() : item;
      return { day: dayNum, title, description, status: dayStatus };
    }
    return { ...item, status: dayStatus };
  });

  const nextPayload = {
    ...payload,
    currentDay: nextDay,
    lastDayProgressedAt: now.toISOString(),
    itinerary: updatedItinerary
  };

  const updatedContact = await prisma.contact.update({
    where: { id: contact.id },
    data: {
      status: nextStatus,
      message: serializePackageBooking(nextPayload)
    }
  });

  // Notify customer
  try {
    const user = await prisma.user.findFirst({ where: { email: contact.email } });
    if (user) {
      if (nextStatus === 'completed') {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: 'Trip Completed',
            message: `Your trip package "${payload.displayTitle || payload.packageTitle}" has been completed! We hope you had a wonderful journey.`,
            link: userTripLink(payload.bookingId || toBookingId(contact.id))
          }
        });
      } else {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: `Trip Progress: Day ${nextDay}`,
            message: `Day ${nextDay} of your trip "${payload.displayTitle || payload.packageTitle}" is now ongoing.`,
            link: userTripLink(payload.bookingId || toBookingId(contact.id))
          }
        });
      }
    }

    sendPackageUpdateEmail({
      to: contact.email,
      name: contact.name,
      bookingId: payload.bookingId || toBookingId(contact.id),
      packageTitle: payload.packageTitle || 'Custom Package',
      status: nextStatus,
      message: nextStatus === 'completed'
        ? `Your trip package "${payload.displayTitle || payload.packageTitle}" is completed.`
        : `Day ${nextDay} of your trip "${payload.displayTitle || payload.packageTitle}" is now ongoing.`
    }).catch(err => console.error('Auto progress email alert failed:', err.message));
  } catch (err) {
    console.error('Auto progress notification failed:', err.message);
  }

  return updatedContact;
};

const buildProposalFromRequest = (source = {}, body = {}) => ({
  travelDate: body.travelDate || source.travelDate || null,
  transport: body.transport || source.transport || '',
  hotelTier: body.hotelTier || source.hotelTier || '',
  roomType: body.roomType || source.roomType || '',
  activities: Array.isArray(body.activities) ? body.activities : (source.activities || []),
  mealPreference: body.mealPreference || source.mealPreference || 'Breakfast Only',
  budget: body.budget !== undefined ? Number(body.budget) : Number(source.budget || 0),
  totalPrice: body.totalPrice !== undefined ? Number(body.totalPrice) : Number(source.totalPrice || 0),
  advanceAmount: body.advanceAmount !== undefined ? Number(body.advanceAmount) : Number(source.advanceAmount || 0),
  pickupLocation: body.pickupLocation !== undefined ? body.pickupLocation : (source.pickupLocation || ''),
  specialRequests: body.specialRequests !== undefined ? body.specialRequests : (source.specialRequests || ''),
  itinerary: Array.isArray(body.itinerary) ? body.itinerary : (source.itinerary || []),
  note: body.note || '',
  proposedAt: new Date().toISOString()
});

router.post('/',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('message').trim().notEmpty().withMessage('Message is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      const { name, email, phone, subject, message } = req.body;

      const contact = await prisma.contact.create({
        data: {
          name,
          email,
          phone: phone || null,
          subject,
          message,
          status: 'new'
        }
      });

      notifyAdmins({
        title: 'New Contact Message',
        message: `${name} sent a contact message about "${subject}".`
      });

      res.status(201).json({
        success: true,
        message: 'Thank you for your message! We will get back to you soon.',
        data: contact
      });
    } catch (error) {
      console.error('Contact form error:', error);
      res.status(500).json({
        success: false,
        message: 'Error submitting contact form',
        error: error.message
      });
    }
  }
);

router.post(
  '/package-booking',
  authenticateToken,
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('packageTitle').trim().notEmpty().withMessage('Package title is required'),
    body('destination').trim().notEmpty().withMessage('Destination is required'),
    body('travelDate').isISO8601().withMessage('Valid travel date is required'),
    body('travelerCount').isInt({ min: 1, max: 20 }).withMessage('Traveler count must be between 1 and 20'),
    // Transport / hotel / activities are only collected for custom packages.
    // Fixed packages submit just the package snapshot + traveler details.
    body('transport').if(body('bookingType').equals('custom-package')).trim().notEmpty().withMessage('Transport selection is required'),
    body('hotelTier').if(body('bookingType').equals('custom-package')).trim().notEmpty().withMessage('Hotel selection is required'),
    body('roomType').if(body('bookingType').equals('custom-package')).trim().notEmpty().withMessage('Room type is required'),
    body('activities').if(body('bookingType').equals('custom-package')).isArray().withMessage('Activities must be an array'),
    body('paymentMethod').isIn(['KHALTI', 'CASH', 'ESEWA']).withMessage('Payment method is invalid'),
    body('totalPrice').isFloat({ min: 0 }).withMessage('Total price is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        console.error('Package booking validation failed:', errors.array());
        return res.status(400).json({
          success: false,
          errors: errors.array(),
          message: 'Please complete all required traveler and trip details correctly.'
        });
      }

      const isCustomBooking = req.body.bookingType === 'custom-package';
      if (isCustomBooking) {
        const travelDate = new Date(req.body.travelDate);
        const minimumDate = new Date();
        minimumDate.setHours(0, 0, 0, 0);
        minimumDate.setDate(minimumDate.getDate() + 7);
        if (travelDate < minimumDate) {
          return res.status(400).json({
            success: false,
            message: 'Custom packages must be booked at least 1 week before the travel date.'
          });
        }
      }

      // Snapshot stored for every package booking: package identity, traveler
      // details, payment totals and the itinerary the customer agreed to.
      const payload = {
        bookingId: `TRV-${Date.now().toString().slice(-6)}`,
        packageId: req.body.packageId || null,
        bookingType: isCustomBooking ? 'custom-package' : 'fixed-package',
        packageTitle: req.body.packageTitle,
        displayTitle: req.body.displayTitle || req.body.packageTitle,
        destination: req.body.destination,
        travelDate: req.body.travelDate,
        travelerCount: Number(req.body.travelerCount),
        paymentMethod: req.body.paymentMethod,
        paymentStatus: 'pending',
        totalPrice: Number(req.body.totalPrice),
        advanceAmount: Number(req.body.advanceAmount || 0),
        pickupLocation: req.body.pickupLocation || '',
        specialRequests: req.body.specialRequests || '',
        itinerary: req.body.itinerary || [],
        // For fixed packages this carries the package's predefined inclusions /
        // activities so the admin can see what is bundled. For custom packages it
        // is overwritten below with the traveler's selected activities.
        activities: Array.isArray(req.body.activities) ? req.body.activities : []
      };

      // Custom packages additionally carry the negotiation/customisation data.
      // Fixed packages deliberately omit transport/hotel/activities/budget so the
      // stored booking stays a clean fixed-package snapshot.
      if (isCustomBooking) {
        payload.transport = req.body.transport;
        payload.hotelTier = req.body.hotelTier;
        payload.roomType = req.body.roomType;
        payload.activities = req.body.activities || [];
        payload.mealPreference = req.body.mealPreference || 'Breakfast Only';
        payload.budget = Number(req.body.budget || req.body.totalPrice || 0);
        payload.customNotes = req.body.customNotes || '';
        payload.customPlan = req.body.customPlan || null;
        payload.adminProposal = null;
        payload.negotiationHistory = [];
        payload.userResponse = null;
        payload.originalRequest = {
          activities: req.body.activities || [],
          hotelTier: req.body.hotelTier,
          transport: req.body.transport,
          roomType: req.body.roomType,
          mealPreference: req.body.mealPreference || 'Breakfast Only',
          budget: Number(req.body.budget || req.body.totalPrice || 0),
          specialRequests: req.body.specialRequests || '',
          pickupLocation: req.body.pickupLocation || '',
          totalPrice: Number(req.body.totalPrice)
        };
      }

      const contact = await prisma.contact.create({
        data: {
          name: req.body.name,
          email: req.body.email,
          phone: req.body.phone || null,
          subject: `${PACKAGE_BOOKING_PREFIX}${payload.bookingId}`,
          message: serializePackageBooking(payload),
          status: 'pending'
        }
      });

      // Custom trips need admin review immediately. Fixed packages require an
      // advance payment first — admins are notified only once that payment
      // succeeds (see the eSewa/Khalti success handlers), so we don't alert them
      // here for a booking that may never be paid for.
      if (isCustomBooking) {
        notifyAdmins({
          title: 'New Package Booking',
          message: `${req.body.name} requested ${payload.displayTitle} for ${payload.destination}. Package booking #${payload.bookingId}.`,
          link: adminTripLink(payload.bookingId)
        });
      }

      sendPackageBookingConfirmationEmail({
        to: req.body.email,
        name: req.body.name,
        booking: {
          ...payload,
          status: 'pending'
        }
      }).catch((mailError) => {
        console.error('Package booking confirmation email failed:', mailError.message);
      });

      return res.status(201).json({
        success: true,
        message: 'Trip booking request submitted successfully',
        data: {
          ...payload,
          id: contact.id,
          status: 'pending',
          trackingEnabled: false
        }
      });
    } catch (error) {
      console.error('Package booking error:', error);
      res.status(500).json({
        success: false,
        message: 'Error submitting trip booking',
        error: error.message
      });
    }
  }
);

router.get('/package-booking/my-trips', authenticateToken, async (req, res) => {
  try {
    const trips = await prisma.contact.findMany({
      where: {
        email: req.user.email,
        subject: {
          startsWith: PACKAGE_BOOKING_PREFIX
        }
      },
      include: {
        packageReview: true
      },
      orderBy: { createdAt: 'desc' }
    });

    const progressedTrips = [];
    for (const trip of trips) {
      if (trip.status === 'ongoing') {
        const updated = await autoProgressTripDays(trip, prisma);
        progressedTrips.push(updated);
      } else {
        progressedTrips.push(trip);
      }
    }

    res.json({
      success: true,
      data: progressedTrips.map(parsePackageBooking).filter(Boolean)
    });
  } catch (error) {
    console.error('Get package trips error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching package trips',
      error: error.message
    });
  }
});

router.get('/package-booking/admin/all', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const trips = await prisma.contact.findMany({
      where: {
        subject: {
          startsWith: PACKAGE_BOOKING_PREFIX
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const progressedTrips = [];
    for (const trip of trips) {
      if (trip.status === 'ongoing') {
        const updated = await autoProgressTripDays(trip, prisma);
        progressedTrips.push(updated);
      } else {
        progressedTrips.push(trip);
      }
    }

    res.json({
      success: true,
      data: progressedTrips.map(parsePackageBooking).filter(Boolean)
    });
  } catch (error) {
    console.error('Get admin package trips error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching package trips',
      error: error.message
    });
  }
});

router.patch('/package-booking/:id/admin-action', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: req.params.id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    const payload = parseStoredPackageBooking(contact);
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Package booking payload is invalid' });
    }

    const action = String(req.body.action || '').toLowerCase();
    const bookingType = payload.bookingType || (payload.customPlan ? 'custom-package' : 'fixed-package');

    // Service-level validation guard: block negotiation actions for fixed-package bookings
    if (bookingType === 'fixed-package') {
      if (['negotiate', 'send-plan'].includes(action)) {
        return res.status(400).json({
          success: false,
          message: `Negotiation action "${action}" is strictly prohibited for fixed-package bookings.`
        });
      }
    }
    if ((action === 'negotiate' || action === 'send-plan') && Number(req.body.advanceAmount || 0) <= 0) {
      return res.status(400).json({ success: false, message: 'Advance payment cannot be Rs. 0. Please specify a valid advance amount.' });
    }

    const currentStatus = String(contact.status || '').toLowerCase();
    if ((action === 'negotiate' || action === 'send-plan') && ['awaiting approval', 'awaiting advance payment', 'awaiting payment', 'confirmed', 'reserved (cash)', 'cancelled', 'rejected', 'cancellation requested', 'refund processing', 'refunded', 'completed'].includes(currentStatus)) {
      return res.status(400).json({ success: false, message: 'Negotiation is closed. The final plan has already been sent or a decision has been made.' });
    }

    let nextStatus = String(contact.status || 'pending').toLowerCase();
    let nextPayload = {
      ...payload,
      negotiationHistory: Array.isArray(payload.negotiationHistory) ? [...payload.negotiationHistory] : []
    };

    if (action === 'approve') {
      nextStatus = payload.paymentMethod === 'CASH' ? 'reserved (cash)' : 'awaiting advance payment';
      nextPayload.adminProposal = null;
      nextPayload.userResponse = {
        action: 'approved_by_admin',
        note: req.body.note || '',
        at: new Date().toISOString()
      };
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'approve',
        note: req.body.note || '',
        at: new Date().toISOString()
      });
    } else if (action === 'negotiate') {
      nextStatus = 'negotiation pending';
      nextPayload.adminProposal = buildProposalFromRequest(payload, req.body);
      nextPayload.userResponse = null;
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'negotiate',
        note: req.body.note || '',
        proposal: nextPayload.adminProposal,
        at: new Date().toISOString()
      });
    } else if (action === 'send-plan') {
      nextStatus = 'awaiting approval';
      nextPayload.adminProposal = buildProposalFromRequest(payload, req.body);
      nextPayload.userResponse = null;
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'send-plan',
        note: req.body.note || '',
        proposal: nextPayload.adminProposal,
        at: new Date().toISOString()
      });
    } else if (action === 'review') {
      nextStatus = 'under review';
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'review',
        note: req.body.note || '',
        at: new Date().toISOString()
      });
    } else if (action === 'update-operations') {
      const incomingOps = req.body.packageOperations || {};
      nextPayload.packageOperations = {
        ...(payload.packageOperations || {}),
        hotelBooked: incomingOps.hotelBooked !== undefined
          ? Boolean(incomingOps.hotelBooked)
          : Boolean(payload.packageOperations?.hotelBooked),
        transportBooked: incomingOps.transportBooked !== undefined
          ? Boolean(incomingOps.transportBooked)
          : Boolean(payload.packageOperations?.transportBooked),
        activitiesBooked: incomingOps.activitiesBooked !== undefined
          ? Boolean(incomingOps.activitiesBooked)
          : Boolean(payload.packageOperations?.activitiesBooked),
        note: incomingOps.note !== undefined
          ? String(incomingOps.note || '')
          : String(payload.packageOperations?.note || ''),
        updatedAt: new Date().toISOString()
      };
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'update-operations',
        note: req.body.note || 'Updated trip preparation checklist.',
        packageOperations: nextPayload.packageOperations,
        at: new Date().toISOString()
      });
    } else if (action === 'set-status') {
      const requestedStatus = String(req.body.status || '').toLowerCase();
      if (!PACKAGE_BOOKING_STATUSES.includes(requestedStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }

      // Enforce strict state machine for fixed-package bookings
      if (bookingType === 'fixed-package') {
        const allowedTransitions = {
          'pending': ['awaiting advance payment', 'reserved (cash)', 'confirmed', 'cancelled', 'under review'],
          'under review': ['awaiting advance payment', 'reserved (cash)', 'confirmed', 'cancelled'],
          'awaiting advance payment': ['confirmed', 'cancelled'],
          'reserved (cash)': ['confirmed', 'preparing', 'cancelled'],
          'confirmed': ['preparing', 'cancelled'],
          'preparing': ['ongoing'],
          'ongoing': ['completed'],
          'completed': [],
          'cancelled': []
        };
        const currentStatus = String(contact.status || 'pending').toLowerCase();
        const allowed = allowedTransitions[currentStatus] || [];
        
        if (currentStatus !== requestedStatus && !allowed.includes(requestedStatus)) {
          return res.status(400).json({
            success: false,
            message: `Status transition from "${currentStatus}" to "${requestedStatus}" is not permitted for fixed-package bookings.`
          });
        }
      }

      const execStages = ['ongoing', 'at station', 'left', 'arrived', 'delayed', 'completed'];
      // When the admin starts the trip, begin fresh at Day 1 and anchor the
      // auto-progression clock to "now" so days don't jump based on booking age.
      if (requestedStatus === 'ongoing' && !execStages.includes(currentStatus)) {
        nextPayload.currentDay = 1;
        nextPayload.lastDayProgressedAt = new Date().toISOString();
      }

      // Completing the trip: the full package amount is now collected and every
      // itinerary day is marked done so user/admin views reflect completion.
      if (requestedStatus === 'completed') {
        nextPayload.paymentStatus = 'paid';
        nextPayload.paymentConfirmedAt = nextPayload.paymentConfirmedAt || new Date().toISOString();
        nextPayload.fullPaymentCollectedAt = new Date().toISOString();
        const itin = Array.isArray(nextPayload.itinerary) ? nextPayload.itinerary : [];
        nextPayload.currentDay = itin.length || nextPayload.currentDay || 1;
        nextPayload.itinerary = itin.map((item, idx) => {
          if (typeof item === 'string') {
            const splitIdx = item.indexOf(':');
            const title = splitIdx !== -1 ? item.substring(0, splitIdx) : `Day ${idx + 1}`;
            const description = splitIdx !== -1 ? item.substring(splitIdx + 1).trim() : item;
            return { day: idx + 1, title, description, status: 'completed' };
          }
          return { ...item, status: 'completed' };
        });
      }

      nextStatus = requestedStatus;
      nextPayload.negotiationHistory.push({
        actor: 'admin',
        action: 'set-status',
        status: requestedStatus,
        note: req.body.note || '',
        at: new Date().toISOString()
      });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid admin action' });
    }

    const updated = await prisma.contact.update({
      where: { id: req.params.id },
      data: {
        status: nextStatus,
        message: serializePackageBooking(nextPayload)
      }
    });

    // Create user notification and send email on admin updates
    try {
      const user = await prisma.user.findFirst({
        where: { email: contact.email }
      });
      
      let title = 'Package Booking Update';
      let message = `Your package booking #${payload.bookingId || toBookingId(contact.id)} has been updated.`;

      if (action === 'approve') {
        title = 'Package Booking Approved';
        message = payload.paymentMethod === 'CASH'
          ? `Your package booking #${payload.bookingId || toBookingId(contact.id)} has been approved! Reserved as cash payment.`
          : `Your package booking #${payload.bookingId || toBookingId(contact.id)} has been approved! Please pay the advance amount to confirm your trip.`;
      } else if (action === 'negotiate') {
        title = 'Package Offer Negotiation';
        message = `Admin has sent a negotiation offer for your package booking #${payload.bookingId || toBookingId(contact.id)}. Please review and respond.`;
      } else if (action === 'send-plan') {
        title = 'Trip Plan Received';
        message = `Admin has sent the final trip plan for your package booking #${payload.bookingId || toBookingId(contact.id)}. Please review and respond.`;
      } else if (action === 'review') {
        title = 'Package Booking Under Review';
        message = `Your package booking #${payload.bookingId || toBookingId(contact.id)} is now under review by our team.`;
      } else if (action === 'update-operations') {
        title = 'Trip Preparation Updated';
        message = `Preparation details for booking #${payload.bookingId || toBookingId(contact.id)} have been updated.`;
      } else if (action === 'set-status') {
        if (nextStatus === 'preparing') {
          title = 'Your Trip is Being Prepared';
          message = `Good news! Your booking #${payload.bookingId || toBookingId(contact.id)} is confirmed and our team is now preparing your trip (hotels, transport and itinerary). Your day-by-day journey will begin once we start the trip.`;
        } else if (nextStatus === 'ongoing') {
          title = 'Your Trip Has Started';
          message = `Your trip for booking #${payload.bookingId || toBookingId(contact.id)} has started. Follow your day-by-day progress from My Trips.`;
        } else if (nextStatus === 'completed') {
          title = 'Trip Completed';
          message = `Your trip for booking #${payload.bookingId || toBookingId(contact.id)} is complete and fully paid. Thank you for travelling with us!`;
        } else {
          title = `Package Booking ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}`;
          message = `Your package booking #${payload.bookingId || toBookingId(contact.id)} status has been updated to: ${nextStatus}.`;
        }
      }

      if (user) {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title,
            message,
            link: userTripLink(payload.bookingId || toBookingId(contact.id))
          }
        });
      }

      // Send email to customer
      sendPackageUpdateEmail({
        to: contact.email,
        name: contact.name,
        bookingId: payload.bookingId || toBookingId(contact.id),
        packageTitle: payload.packageTitle || 'Custom Package',
        status: nextStatus,
        message: message
      }).catch((err) => {
        console.error('Failed to send status update email:', err.message);
      });
    } catch (err) {
      console.error('Failed to notify user on admin action:', err.message);
    }

    res.json({
      success: true,
      message: 'Package booking updated',
      data: parsePackageBooking(updated)
    });
  } catch (error) {
    console.error('Update package booking admin action error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating package booking',
      error: error.message
    });
  }
});

router.patch('/package-booking/:id/respond', authenticateToken, async (req, res) => {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: req.params.id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    if (contact.email !== req.user.email) {
      return res.status(403).json({ success: false, message: 'You can only respond to your own package booking' });
    }

    const payload = parseStoredPackageBooking(contact);
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Package booking payload is invalid' });
    }

    const responseAction = String(req.body.action || '').toLowerCase();
    const bookingType = payload.bookingType || (payload.customPlan ? 'custom-package' : 'fixed-package');

    // Service-level validation guard: prevent fixed packages from negotiation responses
    if (bookingType === 'fixed-package') {
      if (['discuss', 'reject'].includes(responseAction)) {
        return res.status(400).json({
          success: false,
          message: `Response action "${responseAction}" is strictly prohibited for fixed-package bookings.`
        });
      }
    }

    const currentStatus = String(contact.status || '').toLowerCase();
    
    // Fixed packages can accept payment right away if pending/awaiting advance payment
    const canRespond = bookingType === 'fixed-package'
      ? ['pending', 'awaiting advance payment'].includes(currentStatus)
      : ['negotiation pending', 'awaiting approval'].includes(currentStatus);

    if (!canRespond || (bookingType !== 'fixed-package' && !payload.adminProposal)) {
      return res.status(400).json({ success: false, message: 'This package booking is not awaiting user response' });
    }
    const note = req.body.note || '';
    const nextPayload = {
      ...payload,
      negotiationHistory: Array.isArray(payload.negotiationHistory) ? [...payload.negotiationHistory] : []
    };
    let nextStatus;

    if (responseAction === 'accept') {
      if (bookingType === 'fixed-package') {
        nextStatus = payload.paymentMethod === 'CASH' ? 'reserved (cash)' : 'awaiting advance payment';
        nextPayload.userResponse = {
          action: 'accepted',
          note,
          at: new Date().toISOString()
        };
        nextPayload.negotiationHistory.push({
          actor: 'user',
          action: 'accept',
          note,
          at: new Date().toISOString()
        });
      } else {
        if (!payload.adminProposal) {
          return res.status(400).json({ success: false, message: 'This package booking has no proposal to accept' });
        }
        nextPayload.travelDate = payload.adminProposal.travelDate || payload.travelDate;
        nextPayload.transport = payload.adminProposal.transport || payload.transport;
        nextPayload.hotelTier = payload.adminProposal.hotelTier || payload.hotelTier;
        nextPayload.roomType = payload.adminProposal.roomType || payload.roomType;
        nextPayload.totalPrice = Number(payload.adminProposal.totalPrice || payload.totalPrice || 0);
        nextPayload.advanceAmount = Number(payload.adminProposal.advanceAmount || payload.advanceAmount || 0);
        nextPayload.pickupLocation = payload.adminProposal.pickupLocation !== undefined ? payload.adminProposal.pickupLocation : payload.pickupLocation;
        nextPayload.specialRequests = payload.adminProposal.specialRequests !== undefined ? payload.adminProposal.specialRequests : payload.specialRequests;
        nextPayload.itinerary = Array.isArray(payload.adminProposal.itinerary) ? payload.adminProposal.itinerary : payload.itinerary;
        
        nextStatus = payload.paymentMethod === 'CASH' ? 'reserved (cash)' : 'awaiting advance payment';
        nextPayload.userResponse = {
          action: 'accepted',
          note,
          at: new Date().toISOString()
        };
        nextPayload.negotiationHistory.push({
          actor: 'user',
          action: 'accept',
          note,
          at: new Date().toISOString()
        });
        nextPayload.adminProposal = null;
      }
    } else if (responseAction === 'reject') {
      nextStatus = 'under review';
      nextPayload.userResponse = {
        action: 'rejected',
        note,
        at: new Date().toISOString()
      };
      nextPayload.negotiationHistory.push({
        actor: 'user',
        action: 'reject',
        note,
        at: new Date().toISOString()
      });
    } else if (responseAction === 'discuss') {
      nextStatus = 'negotiation pending';
      const updatedFields = req.body.updatedFields || {};
      
      if (updatedFields.hotelTier) nextPayload.hotelTier = updatedFields.hotelTier;
      if (updatedFields.transport) nextPayload.transport = updatedFields.transport;
      if (updatedFields.budget !== undefined) nextPayload.budget = Number(updatedFields.budget || 0);
      if (updatedFields.mealPreference) nextPayload.mealPreference = updatedFields.mealPreference;
      if (Array.isArray(updatedFields.activities)) nextPayload.activities = updatedFields.activities;
      if (updatedFields.roomType) nextPayload.roomType = updatedFields.roomType;
      if (updatedFields.specialRequests) nextPayload.specialRequests = updatedFields.specialRequests;
      if (updatedFields.pickupLocation) nextPayload.pickupLocation = updatedFields.pickupLocation;

      nextPayload.userResponse = {
        action: 'discuss',
        note,
        updatedFields,
        at: new Date().toISOString()
      };
      nextPayload.negotiationHistory.push({
        actor: 'user',
        action: 'discuss',
        note,
        updatedFields,
        at: new Date().toISOString()
      });
      nextPayload.adminProposal = null;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid response action' });
    }

    const updated = await prisma.contact.update({
      where: { id: req.params.id },
      data: {
        status: nextStatus,
        message: serializePackageBooking(nextPayload)
      }
    });

    // Notify admins that the user responded to the negotiation proposal
    notifyAdmins({
      title: responseAction === 'accept' ? 'Package Offer Accepted – Payment Pending' : 'Package Negotiation Response',
      message: responseAction === 'accept'
        ? `${contact.name} accepted the package plan for #${payload.bookingId || toBookingId(contact.id)}. Status is now: ${nextStatus}. Waiting for advance payment.`
        : `${contact.name} requested changes for package booking #${payload.bookingId || toBookingId(contact.id)}.`,
      link: adminTripLink(payload.bookingId || toBookingId(contact.id))
    }).catch((err) => {
      console.error('Failed to notify admins of user response:', err.message);
    });

    // Notify user via in-app notification when they accept (prompt for payment)
    if (responseAction === 'accept' && nextStatus === 'awaiting advance payment') {
      try {
        const user = await prisma.user.findFirst({ where: { email: contact.email } });
        if (user) {
          await prisma.notification.create({
            data: {
              userId: user.id,
              title: 'Action Required: Pay Advance to Confirm Trip',
              message: `You accepted the trip plan for #${payload.bookingId || toBookingId(contact.id)}. Please pay the advance of Rs. ${nextPayload.advanceAmount || 0} from your My Trips page to confirm your booking.`,
              link: userTripLink(payload.bookingId || toBookingId(contact.id))
            }
          });
        }

        sendPackageUpdateEmail({
          to: contact.email,
          name: contact.name,
          bookingId: payload.bookingId || toBookingId(contact.id),
          packageTitle: payload.packageTitle || 'Custom Package',
          status: nextStatus,
          message: `You accepted the trip plan. Please pay the advance of Rs. ${nextPayload.advanceAmount || 0} to confirm your booking.`
        }).catch(err => console.error('Accept response email failed:', err.message));
      } catch (notifyErr) {
        console.error('User accept notification failed:', notifyErr.message);
      }
    }

    res.json({
      success: true,
      message: responseAction === 'accept'
        ? 'Plan accepted! Please pay the advance amount to confirm your trip.'
        : 'Response sent. Our team will review your feedback.',
      data: parsePackageBooking(updated)
    });
  } catch (error) {
    console.error('Respond to package booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving package booking response',
      error: error.message
    });
  }
});

router.delete('/package-booking/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: req.params.id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    await prisma.contact.delete({
      where: { id: req.params.id }
    });

    res.json({
      success: true,
      message: 'Package booking request deleted successfully'
    });
  } catch (error) {
    console.error('Delete package booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting package booking request',
      error: error.message
    });
  }
});

router.post('/package-booking/:id/initiate-payment', authenticateToken, async (req, res) => {
  try {
    const contact = await prisma.contact.findUnique({
      where: { id: req.params.id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    if (contact.email !== req.user.email) {
      return res.status(403).json({ success: false, message: 'You can only pay for your own package booking' });
    }

    const currentStatus = String(contact.status || '').toLowerCase();
    const allowedStatuses = ['awaiting advance payment', 'awaiting payment'];
    // Also allow fixed-package bookings that are still pending payment right after creation
    const isFixedPackagePending = currentStatus === 'pending';
    if (!allowedStatuses.includes(currentStatus) && !isFixedPackagePending) {
      return res.status(400).json({
        success: false,
        message: `Payment is not currently required for this booking (status: ${currentStatus}). Payment is only allowed when the booking is in "Awaiting Advance Payment" status.`
      });
    }

    const payload = parseStoredPackageBooking(contact);
    const amount = Number(payload.advanceAmount || 0);

    if (amount <= 0) {
      // If no advance is required, just confirm it
      const updated = await prisma.contact.update({
        where: { id: req.params.id },
        data: { status: 'confirmed' }
      });
      return res.json({ success: true, message: 'Confirmed with zero advance', data: parsePackageBooking(updated) });
    }

    const selectedMethod = payload.paymentMethod || 'ESEWA';
    if (selectedMethod === 'KHALTI') {
      try {
        const khaltiPayment = await initiateKhaltiPaymentForPackage({
          contact,
          amount,
          customer: {
            name: contact.name,
            email: contact.email,
            phone: contact.phone || '9800000000'
          },
          purchaseOrderId: `PKG_${contact.id}`
        });

        return res.json({
          success: true,
          data: {
            paymentMethod: 'KHALTI',
            paymentUrl: khaltiPayment.payment_url,
            pidx: khaltiPayment.pidx
          }
        });
      } catch (khaltiError) {
        console.error('Khalti package initiation error:', khaltiError);
        return res.status(400).json({ success: false, message: khaltiError.message || 'Khalti payment initiation failed' });
      }
    }

    // Default to eSewa payment
    const secretKey = process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q';
    const productCode = process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST';
    const backendUrl = String(process.env.BACKEND_URL || 'http://localhost:5001').replace(/\/+$/, '');
    
    // Using a helper similar to bus bookings
    const esewaData = {
      amount,
      tax_amount: '0',
      total_amount: amount,
      transaction_uuid: `PKG-${contact.id}`,
      product_code: productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: `${backendUrl}/api/contact/package-booking/payment/esewa/success/${contact.id}`,
      failure_url: `${backendUrl}/api/contact/package-booking/payment/esewa/failure/${contact.id}`,
      signed_field_names: 'total_amount,transaction_uuid,product_code'
    };

    const signatureMessage = `total_amount=${esewaData.total_amount},transaction_uuid=${esewaData.transaction_uuid},product_code=${esewaData.product_code}`;
    esewaData.signature = crypto
      .createHmac('sha256', secretKey)
      .update(signatureMessage)
      .digest('base64');

    res.json({
      success: true,
      data: {
        paymentMethod: 'ESEWA',
        formAction: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
        formData: esewaData
      }
    });
  } catch (error) {
    console.error('Initiate package payment error:', error);
    res.status(500).json({ success: false, message: 'Error initiating payment', error: error.message });
  }
});

router.get('/package-booking/payment/esewa/success/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const frontendUrl = String(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');

    const contact = await prisma.contact.findUnique({ where: { id } });
    if (!contact) {
      return res.redirect(`${frontendUrl}/my-trips?error=true`);
    }

    const payload = parseStoredPackageBooking(contact);
    const updatedPayload = {
      ...(payload || {}),
      paymentConfirmedAt: new Date().toISOString(),
      paymentStatus: 'paid',
      negotiationHistory: Array.isArray(payload?.negotiationHistory) ? [
        ...payload.negotiationHistory,
        { actor: 'system', action: 'payment-confirmed', note: 'eSewa advance payment received.', at: new Date().toISOString() }
      ] : []
    };

    await prisma.contact.update({
      where: { id },
      data: {
        status: 'confirmed',
        message: serializePackageBooking(updatedPayload)
      }
    });

    // Notify user
    try {
      const user = await prisma.user.findFirst({ where: { email: contact.email } });
      if (user) {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: 'Payment Confirmed – Booking Confirmed!',
            message: `Your advance payment for package booking #${payload?.bookingId || toBookingId(contact.id)} was received. Your trip is now confirmed!`,
            link: userTripLink(payload?.bookingId || toBookingId(contact.id))
          }
        });
      }

      sendPackageUpdateEmail({
        to: contact.email,
        name: contact.name,
        bookingId: payload?.bookingId || toBookingId(contact.id),
        packageTitle: payload?.packageTitle || 'Package Trip',
        status: 'confirmed',
        message: 'Your advance payment was received and your trip is now confirmed!'
      }).catch(err => console.error('Confirmed email failed:', err.message));

      notifyAdmins({
        title: 'Package Payment Received',
        message: `${contact.name} paid the advance for booking #${payload?.bookingId || toBookingId(contact.id)}. Status: Confirmed.`,
        link: adminTripLink(payload?.bookingId || toBookingId(contact.id))
      });
    } catch (notifyErr) {
      console.error('eSewa success notification failed:', notifyErr.message);
    }

    res.redirect(`${frontendUrl}/my-trips?success=true&bookingId=${payload?.bookingId || toBookingId(contact.id)}`);
  } catch (error) {
    console.error('Package esewa success error:', error);
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/my-trips?error=true`);
  }
});

router.get('/package-booking/payment/khalti/callback/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { pidx, status, amount, purchase_order_id, transaction_id, message } = req.query;
    const frontendUrl = String(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');

    const contact = await prisma.contact.findUnique({ where: { id } });
    if (!contact) {
      return res.redirect(`${frontendUrl}/my-trips?error=true`);
    }

    const payload = parseStoredPackageBooking(contact);
    if (status !== 'Completed') {
      // payment failed or cancelled
      return res.redirect(`${frontendUrl}/my-trips?error=true&message=${message || 'PaymentCancelled'}`);
    }

    // Secure verification: call Khalti ePayment Lookup API
    const secretKey = process.env.KHALTI_SECRET_KEY;
    const khaltiBaseUrl = getBaseUrl(process.env.KHALTI_BASE_URL, 'https://dev.khalti.com');

    const lookupRes = await fetch(`${khaltiBaseUrl}/api/v2/epayment/lookup/`, {
      method: 'POST',
      headers: {
        Authorization: `Key ${secretKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ pidx })
    });

    const lookupData = await lookupRes.json().catch(() => ({}));

    if (!lookupRes.ok || String(lookupData.status).toLowerCase() !== 'completed') {
      return res.redirect(`${frontendUrl}/my-trips?error=true&message=LookupVerificationFailed`);
    }

    const updatedPayload = {
      ...(payload || {}),
      paymentConfirmedAt: new Date().toISOString(),
      paymentStatus: 'paid',
      negotiationHistory: Array.isArray(payload?.negotiationHistory) ? [
        ...payload.negotiationHistory,
        { actor: 'system', action: 'payment-confirmed', note: 'Khalti advance payment received.', at: new Date().toISOString() }
      ] : []
    };

    await prisma.contact.update({
      where: { id },
      data: {
        status: 'confirmed',
        message: serializePackageBooking(updatedPayload)
      }
    });

    // Notify user
    try {
      const user = await prisma.user.findFirst({ where: { email: contact.email } });
      if (user) {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: 'Payment Confirmed – Booking Confirmed!',
            message: `Your advance payment for package booking #${payload?.bookingId || toBookingId(contact.id)} was received. Your trip is now confirmed!`,
            link: userTripLink(payload?.bookingId || toBookingId(contact.id))
          }
        });
      }

      sendPackageUpdateEmail({
        to: contact.email,
        name: contact.name,
        bookingId: payload?.bookingId || toBookingId(contact.id),
        packageTitle: payload?.packageTitle || 'Package Trip',
        status: 'confirmed',
        message: 'Your advance payment was received and your trip is now confirmed!'
      }).catch(err => console.error('Confirmed email failed:', err.message));

      notifyAdmins({
        title: 'Package Payment Received',
        message: `${contact.name} paid the advance for booking #${payload?.bookingId || toBookingId(contact.id)}. Status: Confirmed.`,
        link: adminTripLink(payload?.bookingId || toBookingId(contact.id))
      });
    } catch (notifyErr) {
      console.error('Khalti success notification failed:', notifyErr.message);
    }

    res.redirect(`${frontendUrl}/my-trips?success=true&bookingId=${payload?.bookingId || toBookingId(contact.id)}`);
  } catch (error) {
    console.error('Package khalti success error:', error);
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/my-trips?error=true`);
  }
});
router.patch('/package-booking/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const contact = await prisma.contact.findUnique({
      where: { id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    if (contact.email !== req.user.email) {
      return res.status(403).json({ success: false, message: 'You can only cancel your own package booking' });
    }

    const payload = parseStoredPackageBooking(contact);
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Package booking payload is invalid' });
    }

    const currentStatus = String(contact.status || '').toLowerCase();
    if (['cancelled', 'refunded', 'cancellation requested'].includes(currentStatus)) {
      return res.status(400).json({ success: false, message: 'Package booking is already cancelled or processing' });
    }

    // Cancellation is strictly prohibited once booking reaches preparing or subsequent stages
    if (['preparing', 'ongoing', 'completed', 'at station', 'left', 'arrived', 'delayed'].includes(currentStatus)) {
      return res.status(400).json({ success: false, message: 'Booking cannot be cancelled once it has reached the preparing or ongoing stage.' });
    }

    // Cancellation Policy Refund Calculation:
    // - More than 7 days before travel: 80% refund of advance fee
    // - 3 to 7 days before travel: 50% refund
    // - Less than 3 days: No refund
    let refundPercentage = 0;
    const now = new Date();

    const isPaid = ['confirmed', 'reserved (cash)', 'preparing', 'ongoing'].includes(currentStatus);

    if (isPaid && payload.travelDate) {
      const travelDate = new Date(payload.travelDate);
      const diffMs = travelDate.getTime() - now.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      if (diffDays >= 7) {
        refundPercentage = 80;
      } else if (diffDays >= 3) {
        refundPercentage = 50;
      } else {
        refundPercentage = 0;
      }
    } else {
      refundPercentage = 0;
    }

    const baseAmount = Number(payload.advanceAmount || 0);
    const refundAmount = (baseAmount * refundPercentage) / 100;
    const isRefundable = refundPercentage > 0 && baseAmount > 0;

    const nextPayload = {
      ...payload,
      refundStatus: isRefundable ? 'Refund Pending' : 'Not Refundable',
      refundPercent: refundPercentage,
      refundAmount: refundAmount,
      negotiationHistory: Array.isArray(payload.negotiationHistory) ? [...payload.negotiationHistory] : []
    };

    nextPayload.negotiationHistory.push({
      actor: 'user',
      action: 'cancel',
      note: isRefundable
        ? `User requested cancellation. Eligible for ${refundPercentage}% refund of Rs. ${baseAmount} advance (Refund: Rs. ${refundAmount}). Awaiting admin approval.`
        : 'User requested cancellation. No refund applicable. Awaiting admin approval.',
      at: now.toISOString()
    });

    // A user cancellation is always a *request* that the admin must approve —
    // never finalise it to "cancelled" here, even when no refund is due.
    const nextStatus = 'cancellation requested';

    const updated = await prisma.contact.update({
      where: { id },
      data: {
        status: nextStatus,
        message: serializePackageBooking(nextPayload)
      }
    });

    // Notify user
    try {
      const user = await prisma.user.findFirst({ where: { email: contact.email } });
      if (user) {
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: 'Package Cancellation Requested',
            message: isRefundable
              ? `Your cancellation request for #${payload.bookingId || toBookingId(contact.id)} has been submitted and is awaiting admin approval. An eligible refund of Rs. ${refundAmount} will be processed once approved.`
              : `Your cancellation request for #${payload.bookingId || toBookingId(contact.id)} has been submitted and is awaiting admin approval. No refund is applicable under the cancellation policy.`,
            link: userTripLink(payload.bookingId || toBookingId(contact.id))
          }
        });
      }

      // Notify admins
      notifyAdmins({
        title: 'Package Cancellation Requested',
        message: isRefundable
          ? `${contact.name} requested cancellation for package booking #${payload.bookingId || toBookingId(contact.id)}. Refund pending approval: Rs. ${refundAmount}.`
          : `${contact.name} requested cancellation for package booking #${payload.bookingId || toBookingId(contact.id)}. No refund due — awaiting approval.`,
        link: adminTripLink(payload.bookingId || toBookingId(contact.id))
      }).catch(err => console.error('Admin cancellation notify error:', err.message));

      // Send emails
      const { sendCancellationPendingEmail, sendCancellationNotRefundableEmail } = require('../utils/mailer');
      if (isRefundable) {
        sendCancellationPendingEmail({
          to: contact.email,
          name: contact.name,
          bookingId: payload.bookingId || toBookingId(contact.id),
          refundPercent: refundPercentage,
          refundAmount,
          totalPrice: payload.totalPrice
        }).catch(err => console.error('Cancellation pending email failed:', err.message));
      } else {
        sendCancellationNotRefundableEmail({
          to: contact.email,
          name: contact.name,
          bookingId: payload.bookingId || toBookingId(contact.id),
          totalPrice: payload.totalPrice
        }).catch(err => console.error('Cancellation email failed:', err.message));
      }
    } catch (err) {
      console.error('Cancellation notify/email failed:', err.message);
    }

    res.json({
      success: true,
      message: isRefundable
        ? 'Cancellation request submitted. It is awaiting admin approval, after which your eligible refund will be processed.'
        : 'Cancellation request submitted. It is awaiting admin approval. No refund is applicable under the cancellation policy.',
      data: parsePackageBooking(updated)
    });
  } catch (error) {
    console.error('Cancel package booking error:', error);
    res.status(500).json({ success: false, message: 'Error cancelling package booking', error: error.message });
  }
});
router.patch('/package-booking/:id/approve-refund', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const contact = await prisma.contact.findUnique({
      where: { id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    const payload = parseStoredPackageBooking(contact);
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Package booking payload is invalid' });
    }

    const currentStatus = String(contact.status || '').toLowerCase();
    const isRefund = payload.refundStatus === 'Refund Pending';
    // Approve a pending refund OR finalise a non-refundable cancellation request.
    if (!isRefund && currentStatus !== 'cancellation requested') {
      return res.status(400).json({ success: false, message: 'This package booking has no pending cancellation to approve' });
    }

    const nextPayload = {
      ...payload,
      refundStatus: isRefund ? 'Refunded' : 'Not Refundable',
      negotiationHistory: Array.isArray(payload.negotiationHistory) ? [...payload.negotiationHistory] : []
    };

    nextPayload.negotiationHistory.push({
      actor: 'admin',
      action: isRefund ? 'approve-refund' : 'approve-cancellation',
      note: isRefund
        ? `Admin approved cancellation and refund of Rs. ${payload.refundAmount}.`
        : 'Admin approved cancellation. No refund applicable.',
      at: new Date().toISOString()
    });

    // Finalise the booking: refunded (money returned) or cancelled (no refund).
    const finalStatus = isRefund ? 'refunded' : 'cancelled';

    const updated = await prisma.contact.update({
      where: { id },
      data: {
        status: finalStatus,
        message: serializePackageBooking(nextPayload)
      }
    });

    // Create user notification
    const user = await prisma.user.findFirst({
      where: { email: contact.email }
    });
    if (user) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: isRefund ? 'Package Refund Approved' : 'Package Cancellation Approved',
          message: isRefund
            ? `Your refund of Rs. ${payload.refundAmount} for package booking #${payload.bookingId} has been approved and processed.`
            : `Your cancellation for package booking #${payload.bookingId} has been approved. No refund was applicable under the policy.`,
          link: userTripLink(payload.bookingId || toBookingId(contact.id))
        }
      });
    }

    // Send refund approval email (only when a refund actually applies)
    if (isRefund) {
      const { sendRefundApprovedEmail } = require('../utils/mailer');
      sendRefundApprovedEmail({
        to: contact.email,
        name: contact.name,
        bookingId: payload.bookingId,
        refundAmount: payload.refundAmount
      }).catch((mailErr) => {
        console.error('Failed to send package refund email:', mailErr.message);
      });
    }

    res.json({
      success: true,
      message: 'Package refund approved and processed successfully',
      data: parsePackageBooking(updated)
    });
  } catch (error) {
    console.error('Approve package refund error:', error);
    res.status(500).json({ success: false, message: 'Error approving package refund', error: error.message });
  }
});

router.patch('/package-booking/:id/progress', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { currentDay, autoProgressDay, status } = req.body;

    const contact = await prisma.contact.findUnique({
      where: { id }
    });

    if (!contact || !String(contact.subject || '').startsWith(PACKAGE_BOOKING_PREFIX)) {
      return res.status(404).json({ success: false, message: 'Package booking not found' });
    }

    const payload = parseStoredPackageBooking(contact);
    if (!payload) {
      return res.status(400).json({ success: false, message: 'Package booking payload is invalid' });
    }

    const itinerary = Array.isArray(payload.itinerary) ? payload.itinerary : [];
    const totalDays = itinerary.length || 5;

    let nextDay = Number(currentDay !== undefined ? currentDay : (payload.currentDay || 1));
    if (nextDay < 1) nextDay = 1;
    if (nextDay > totalDays) nextDay = totalDays;

    let nextStatus = status || contact.status;

    // Update itinerary days status
    const updatedItinerary = itinerary.map((item, idx) => {
      const dayNum = idx + 1;
      let dayStatus = 'upcoming';
      
      // Itinerary status only progresses if the nextStatus is an active execution stage.
      if (['ongoing', 'completed', 'at station', 'left', 'arrived', 'delayed'].includes(String(nextStatus || '').toLowerCase())) {
        if (dayNum < nextDay) dayStatus = 'completed';
        else if (dayNum === nextDay) {
          dayStatus = nextStatus === 'completed' ? 'completed' : 'ongoing';
        }
      }

      if (typeof item === 'string') {
        const splitIdx = item.indexOf(':');
        const title = splitIdx !== -1 ? item.substring(0, splitIdx) : `Day ${dayNum}`;
        const description = splitIdx !== -1 ? item.substring(splitIdx + 1).trim() : item;
        return { day: dayNum, title, description, status: dayStatus };
      }
      return { ...item, status: dayStatus };
    });

    const nextPayload = {
      ...payload,
      currentDay: nextDay,
      autoProgressDay: autoProgressDay !== undefined ? Boolean(autoProgressDay) : (payload.autoProgressDay !== undefined ? payload.autoProgressDay : true),
      lastDayProgressedAt: new Date().toISOString(),
      itinerary: updatedItinerary
    };

    const updated = await prisma.contact.update({
      where: { id },
      data: {
        status: nextStatus,
        message: serializePackageBooking(nextPayload)
      }
    });

    // Notify user
    try {
      const user = await prisma.user.findFirst({ where: { email: contact.email } });
      if (user) {
        let title = `Trip Itinerary Update`;
        let message = `Your trip "${payload.displayTitle || payload.packageTitle}" progress has been manually updated by admin. Current active stage: Day ${nextDay}.`;
        if (nextStatus === 'completed') {
          title = 'Trip Completed';
          message = `Your trip "${payload.displayTitle || payload.packageTitle}" is completed. Thank you for traveling with us!`;
        }

        await prisma.notification.create({
          data: {
            userId: user.id,
            title,
            message,
            link: userTripLink(payload.bookingId || toBookingId(contact.id))
          }
        });
      }

      // Email update
      sendPackageUpdateEmail({
        to: contact.email,
        name: contact.name,
        bookingId: payload.bookingId || toBookingId(contact.id),
        packageTitle: payload.packageTitle || 'Custom Package',
        status: nextStatus,
        message: nextStatus === 'completed'
          ? `Your trip package "${payload.displayTitle || payload.packageTitle}" is completed.`
          : `Admin has updated your trip progress. Day ${nextDay} is now active.`
      }).catch(err => console.error('Manual progress email failed:', err.message));
    } catch (err) {
      console.error('Notify manual progress error:', err.message);
    }

    res.json({
      success: true,
      data: parsePackageBooking(updated)
    });
  } catch (error) {
    console.error('Progress trip day error:', error);
    res.status(500).json({ success: false, message: 'Error updating trip progression', error: error.message });
  }
});

module.exports = router;
