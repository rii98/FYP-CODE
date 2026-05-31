const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const prisma = require('../src/lib/prisma');
const { sendBookingConfirmationEmail } = require('../utils/mailer');
const { getTripReport } = require('../services/tripReportStore');
const { notifyAdmins } = require('../utils/adminNotifications');

// Deep-link targets so notifications open the exact bus booking.
const adminBookingLink = (id) => `/admin/bookings?bookingId=${encodeURIComponent(id || '')}`;
const userBookingLink = (id, history = false) =>
  `/profile?tab=bookings&type=bus&section=${history ? 'history' : 'active'}&bookingId=${encodeURIComponent(id || '')}`;

const PAYMENT_METHODS = {
  DEMO_CASH: 'DEMO_CASH',
  KHALTI_TEST: 'KHALTI_TEST',
  ESEWA: 'ESEWA',
  KHALTI: 'KHALTI'
};

const getEsewaSignedMessage = (signedFieldNames, values) => String(signedFieldNames || '')
  .split(',')
  .map((field) => field.trim())
  .filter(Boolean)
  .map((field) => `${field}=${values[field] ?? ''}`)
  .join(',');

const createEsewaSignature = (signedFieldNames, values, secretKey) =>
  crypto
    .createHmac('sha256', secretKey)
    .update(getEsewaSignedMessage(signedFieldNames, values))
    .digest('base64');

const createEsewaPayment = (bookingId, totalPrice, backendUrl, transactionUuid = null) => {
  const secretKey = process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q'; 
  const productCode = process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST';
  const totalAmount = totalPrice;
  const formData = {
    amount: totalAmount,
    tax_amount: '0',
    total_amount: totalAmount,
    transaction_uuid: transactionUuid || `BOOK-${bookingId}`,
    product_code: productCode,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: `${backendUrl}/api/bookings/payment/esewa/success/${bookingId}`,
    failure_url: `${backendUrl}/api/bookings/payment/esewa/failure/${bookingId}`,
    signed_field_names: 'total_amount,transaction_uuid,product_code'
  };
  formData.signature = createEsewaSignature(formData.signed_field_names, formData, secretKey);
  return { formAction: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form', formData };
};

const getBaseUrl = (value, fallback) => String(value || fallback || '').trim().replace(/\/+$/, '');
const getTrackingLink = (bookingId) => `${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/tracking/trip/${bookingId}`;
const parseBookingJson = (booking) => ({
  ...booking,
  seatNumbers: JSON.parse(booking.seatNumbers),
  passengerDetails: JSON.parse(booking.passengerDetails),
  trackingLink: getTrackingLink(booking.id),
  tripReport: getTripReport(booking.id)
});

const initiateKhaltiPayment = async ({ booking, totalPrice, customer, purchaseOrderId = null }) => {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  if (!secretKey) {
    throw new Error('KHALTI_SECRET_KEY is not configured');
  }

  const frontendUrl = getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000');
  const khaltiBaseUrl = getBaseUrl(process.env.KHALTI_BASE_URL, 'https://dev.khalti.com');

  const response = await fetch(`${khaltiBaseUrl}/api/v2/epayment/initiate/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${secretKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      return_url: `${process.env.BACKEND_URL || 'http://localhost:5001'}/api/bookings/payment/khalti/callback`,
      website_url: frontendUrl,
      amount: Math.round(Number(totalPrice) * 100),
      purchase_order_id: purchaseOrderId || `BOOKING_${booking.id}`,
      purchase_order_name: `Bus seat booking #${booking.id}`,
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

const parseRoundTripBookingIds = (transactionUuid = '') => {
  if (!String(transactionUuid).startsWith('ROUND_')) {
    return [];
  }
  return String(transactionUuid)
    .replace('ROUND_', '')
    .split('_')
    .filter(Boolean);
};

const confirmPaidBookings = async (bookingIds) => {
  const uniqueIds = [...new Set(bookingIds.filter(Boolean))];
  const confirmed = [];

  for (const id of uniqueIds) {
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        schedule: { include: { bus: true, route: true } },
        user: true
      }
    });

    if (!booking) {
      continue;
    }

    if (booking.status !== 'confirmed' || booking.paymentStatus !== 'paid') {
      await prisma.$transaction(async (tx) => {
        // Update booking status
        await tx.booking.update({
          where: { id },
          data: { status: 'confirmed', paymentStatus: 'paid' }
        });

        // Book the seats (only if they're not already booked)
        const seatNumbers = JSON.parse(booking.seatNumbers || '[]');
        await tx.seat.updateMany({
          where: {
            scheduleId: booking.scheduleId,
            seatNumber: { in: seatNumbers },
            isBooked: false
          },
          data: { isBooked: true, status: 'booked', lockedBy: null, lockExpiresAt: null }
        });

        // Decrement available seats
        await tx.busSchedule.update({
          where: { id: booking.scheduleId },
          data: {
            availableSeats: {
              decrement: seatNumbers.length
            }
          }
        });
      });
    }

    // Re-fetch with route info for notification
    const updatedBooking = await prisma.booking.findUnique({
      where: { id },
      include: {
        schedule: { include: { bus: true, route: true } },
        user: true
      }
    });

    const parsedBooking = parseBookingJson(updatedBooking || booking);
    const recipientEmail = (updatedBooking || booking).contactEmail || (updatedBooking || booking).user?.email || '';
    const recipientName = (updatedBooking || booking).contactName || (updatedBooking || booking).user?.name || 'Traveler';

    sendBookingConfirmationEmail({
      to: recipientEmail,
      name: recipientName,
      booking: parsedBooking,
      trackingLink: parsedBooking.trackingLink
    }).catch((mailError) => {
      console.error('Booking confirmation mail failed:', mailError.message);
    });

    // Notify admins now that payment is confirmed
    const routeFrom = parsedBooking.schedule?.route?.from || '';
    const routeTo = parsedBooking.schedule?.route?.to || '';
    const seatCount = JSON.parse((updatedBooking || booking).seatNumbers || '[]').length;
    notifyAdmins({
      title: 'Online Payment Confirmed',
      message: `Payment confirmed for booking #${id}. ${recipientName} booked ${seatCount} seat(s) for ${routeFrom} to ${routeTo}.`,
      link: adminBookingLink(id)
    });

    confirmed.push(id);
  }

  return confirmed;
};

// Releases any booked seats belonging to a booking and restores the schedule's
// availableSeats count by however many seats were actually marked booked.
// Safe to call for both online (where seats may not have been booked yet) and
// cash/round-trip bookings (where seats were booked at creation time).
const releaseBookingSeats = async (tx, booking) => {
  const seatNumbers = JSON.parse(booking.seatNumbers || '[]');
  if (seatNumbers.length === 0) {
    return 0;
  }

  const bookedSeats = await tx.seat.findMany({
    where: {
      scheduleId: booking.scheduleId,
      seatNumber: { in: seatNumbers },
      isBooked: true
    },
    select: { id: true }
  });

  const releaseCount = bookedSeats.length;
  if (releaseCount === 0) {
    return 0;
  }

  await tx.seat.updateMany({
    where: {
      scheduleId: booking.scheduleId,
      seatNumber: { in: seatNumbers },
      isBooked: true
    },
    data: { isBooked: false, status: 'available', lockedBy: null, lockExpiresAt: null }
  });

  await tx.busSchedule.update({
    where: { id: booking.scheduleId },
    data: { availableSeats: { increment: releaseCount } }
  });

  return releaseCount;
};

const reserveBookingLeg = async (tx, {
  userId,
  scheduleId,
  seatNumbers,
  passengerDetails,
  contactName,
  contactEmail,
  contactPhone,
  isOnlinePayment
}) => {
  const schedule = await tx.busSchedule.findUnique({
    where: { id: scheduleId },
    include: { bus: true }
  });

  if (!schedule) {
    throw new Error('Schedule not found');
  }

  // Parse date string to avoid timezone issues
  const dateStr = String(schedule.date);
  let scheduleDate;
  
  // Handle date string format (YYYY-MM-DD)
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    scheduleDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  } else {
    scheduleDate = new Date(schedule.date);
  }
  
  let departureHour = 0;
  let departureMinutes = 0;
  const timeStr = String(schedule.departureTime || "").trim();
  const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
  if (match) {
    departureHour = parseInt(match[1], 10);
    departureMinutes = parseInt(match[2], 10);
    const ampm = match[3];
    if (ampm) {
      if (ampm.toUpperCase() === 'PM' && departureHour < 12) departureHour += 12;
      if (ampm.toUpperCase() === 'AM' && departureHour === 12) departureHour = 0;
    }
  } else {
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
      departureHour = parseInt(parts[0], 10) || 0;
      departureMinutes = parseInt(parts[1], 10) || 0;
    }
  }
  scheduleDate.setHours(departureHour, departureMinutes, 0, 0);

  // Add a 30-minute buffer before marking as departed
  const bufferTimeMs = 30 * 60 * 1000;
  
  if (scheduleDate.getTime() <= (Date.now() - bufferTimeMs)) {
    throw new Error('This bus has already departed.');
  }

  const seats = await tx.seat.findMany({
    where: { scheduleId, seatNumber: { in: seatNumbers } }
  });

  const bookedSeats = seats.filter((seat) => seat.isBooked).map((seat) => seat.seatNumber);
  if (bookedSeats.length > 0) {
    throw new Error(`Seats ${bookedSeats.join(', ')} are already booked`);
  }

  // Reject seats that are actively held (locked) by another traveler.
  const nowMs = Date.now();
  const heldByOthers = seats
    .filter(
      (seat) =>
        seat.status === 'locked' &&
        seat.lockExpiresAt &&
        new Date(seat.lockExpiresAt).getTime() > nowMs &&
        String(seat.lockedBy) !== String(userId)
    )
    .map((seat) => seat.seatNumber);
  if (heldByOthers.length > 0) {
    throw new Error(`Seats ${heldByOthers.join(', ')} are being booked by someone else`);
  }

  const totalPrice = schedule.price * seatNumbers.length;
  const booking = await tx.booking.create({
    data: {
      userId,
      scheduleId,
      seatNumbers: JSON.stringify(seatNumbers),
      passengerDetails: JSON.stringify(passengerDetails),
      contactName: contactName || '',
      contactEmail: contactEmail || '',
      contactPhone: contactPhone || '',
      totalPrice,
      // Cash is "pay on board": confirmed seat, payment pending until trip done.
      status: isOnlinePayment ? 'pending' : 'confirmed',
      paymentStatus: 'pending'
    }
  });

  await tx.seat.updateMany({
    where: { scheduleId, seatNumber: { in: seatNumbers } },
    data: { isBooked: true, status: 'booked', lockedBy: null, lockExpiresAt: null }
  });

  await tx.busSchedule.update({
    where: { id: scheduleId },
    data: { availableSeats: { decrement: seatNumbers.length } }
  });

  return { booking, totalPrice };
};

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { scheduleId, seatNumbers, passengerDetails, contactName, contactEmail, contactPhone, paymentMethod } = req.body;
    const userId = req.user.userId;
    const paymentMode = String(process.env.PAYMENT_MODE || 'sandbox').toLowerCase();
    const selectedMethod = String(paymentMethod || 'DEMO_CASH').toUpperCase();
    const allowedMethods = [PAYMENT_METHODS.DEMO_CASH, PAYMENT_METHODS.KHALTI_TEST, PAYMENT_METHODS.ESEWA, PAYMENT_METHODS.KHALTI];

    if (!scheduleId || !Array.isArray(seatNumbers) || seatNumbers.length === 0) {
      return res.status(400).json({ success: false, message: 'Schedule ID and seat numbers are required' });
    }

    if (!Array.isArray(passengerDetails) || passengerDetails.length !== seatNumbers.length) {
      return res.status(400).json({ success: false, message: 'Passenger details must match number of seats' });
    }

    if (!allowedMethods.includes(selectedMethod)) {
      return res.status(400).json({ success: false, message: `Payment method not allowed in ${paymentMode} mode` });
    }

    const schedule = await prisma.busSchedule.findUnique({
      where: { id: scheduleId },
      include: { bus: true }
    });

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Schedule not found' });
    }

    const scheduleDate = new Date(schedule.date);
    let departureHour = 0;
    let departureMinutes = 0;
    const timeStr = String(schedule.departureTime || "").trim();
    const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
    if (match) {
      departureHour = parseInt(match[1], 10);
      departureMinutes = parseInt(match[2], 10);
      const ampm = match[3];
      if (ampm) {
        if (ampm.toUpperCase() === 'PM' && departureHour < 12) departureHour += 12;
        if (ampm.toUpperCase() === 'AM' && departureHour === 12) departureHour = 0;
      }
    } else {
      const parts = timeStr.split(':');
      if (parts.length >= 2) {
        departureHour = parseInt(parts[0], 10) || 0;
        departureMinutes = parseInt(parts[1], 10) || 0;
      }
    }
    scheduleDate.setHours(departureHour, departureMinutes, 0, 0);

    // Add a 30-minute buffer before marking as departed
    const bufferTimeMs = 30 * 60 * 1000;
    
    if (scheduleDate.getTime() <= (Date.now() - bufferTimeMs)) {
      return res.status(400).json({ success: false, message: 'This bus has already departed.' });
    }

    const totalPrice = schedule.price * seatNumbers.length;
    const isKhaltiPayment = selectedMethod === PAYMENT_METHODS.KHALTI_TEST || selectedMethod === PAYMENT_METHODS.KHALTI;
    const isEsewaPayment = selectedMethod === PAYMENT_METHODS.ESEWA;
    const isOnlinePayment = isKhaltiPayment || isEsewaPayment;
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, phone: true }
    });

    let result;
    try {
      result = await prisma.$transaction(async (tx) => {
        // Re-check seat availability INSIDE the transaction to avoid a race
        // condition where two users book the same seat simultaneously.
        const seats = await tx.seat.findMany({
          where: { scheduleId, seatNumber: { in: seatNumbers } }
        });

        const takenSeats = seats
          .filter((seat) => seat.isBooked)
          .map((seat) => seat.seatNumber);
        if (takenSeats.length > 0) {
          throw new Error(`Seats ${takenSeats.join(', ')} are already booked. Please choose different seats.`);
        }

        const booking = await tx.booking.create({
          data: {
            userId,
            scheduleId,
            seatNumbers: JSON.stringify(seatNumbers),
            passengerDetails: JSON.stringify(passengerDetails),
            contactName: contactName || '',
            contactEmail: contactEmail || '',
            contactPhone: contactPhone || '',
            totalPrice,
            // Cash is "pay on board": the seat is reserved (confirmed) but the
            // payment stays pending until the trip is completed.
            status: isOnlinePayment ? 'pending' : 'confirmed',
            paymentStatus: 'pending'
          }
        });

        // Only book seats and decrement availability for confirmed payments or demo cash.
        // For eSewa/Khalti, seats are booked after payment confirmation.
        if (!isOnlinePayment) {
          await tx.seat.updateMany({
            where: { scheduleId, seatNumber: { in: seatNumbers } },
            data: { isBooked: true, status: 'booked', lockedBy: null, lockExpiresAt: null }
          });

          await tx.busSchedule.update({
            where: { id: scheduleId },
            data: { availableSeats: { decrement: seatNumbers.length } }
          });
        }

        return booking;
      });
    } catch (txError) {
      return res.status(409).json({ success: false, message: txError.message });
    }

    let khaltiPayment = null;
    let esewaPaymentPayload = null;
    if (isKhaltiPayment) {
      khaltiPayment = await initiateKhaltiPayment({
        booking: result,
        totalPrice,
        customer: {
          name: contactName || passengerDetails[0]?.name || currentUser?.name || 'TravelPort Customer',
          email: contactEmail || currentUser?.email || req.user.email || 'customer@example.com',
          phone: contactPhone || currentUser?.phone || '9800000000'
        }
      });
    } else if (isEsewaPayment) {
      const backendUrl = getBaseUrl(process.env.BACKEND_URL, 'http://localhost:5001');
      esewaPaymentPayload = createEsewaPayment(result.id, totalPrice, backendUrl);
    }

    const booking = await prisma.booking.findUnique({
      where: { id: result.id },
      include: {
        schedule: {
          include: {
            bus: true,
            route: true
          }
        }
      }
    });

    const parsedBooking = parseBookingJson(booking);

    // Only notify admins for cash bookings; online payment bookings notify after payment confirmation
    if (!isOnlinePayment) {
      notifyAdmins({
        title: 'New Bus Booking',
        message: `${contactName || currentUser?.name || 'A traveler'} booked ${seatNumbers.length} seat(s) for ${parsedBooking.schedule.route.from} to ${parsedBooking.schedule.route.to}. Booking #${parsedBooking.id}.`,
        link: adminBookingLink(parsedBooking.id)
      });
    }

    if (!isOnlinePayment) {
      const recipientEmail = contactEmail || currentUser?.email || req.user.email || '';
      const recipientName = contactName || currentUser?.name || passengerDetails[0]?.name || 'Traveler';

      sendBookingConfirmationEmail({
        to: recipientEmail,
        name: recipientName,
        booking: parsedBooking,
        trackingLink: parsedBooking.trackingLink
      }).catch((mailError) => {
        console.error('Booking confirmation mail failed:', mailError.message);
      });
    }

    res.status(201).json({
      success: true,
      message: isOnlinePayment ? `Booking created. Continue with ${selectedMethod} payment.` : 'Booking created successfully',
      data: {
        ...parsedBooking,
        payment: {
          mode: paymentMode,
          method: selectedMethod,
          status: 'PENDING',
          provider: selectedMethod,
          pidx: khaltiPayment?.pidx || null,
          paymentUrl: khaltiPayment?.payment_url || null,
          expiresAt: khaltiPayment?.expires_at || null,
          esewaPayload: esewaPaymentPayload || null
        }
      }
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({ success: false, message: 'Error creating booking', error: error.message });
  }
});

router.post('/round-trip', authenticateToken, async (req, res) => {
  try {
    const {
      outbound,
      return: returnLeg,
      contactName,
      contactEmail,
      contactPhone,
      paymentMethod
    } = req.body;
    const userId = req.user.userId;
    const paymentMode = String(process.env.PAYMENT_MODE || 'sandbox').toLowerCase();
    const selectedMethod = String(paymentMethod || 'DEMO_CASH').toUpperCase();
    const allowedMethods = [PAYMENT_METHODS.DEMO_CASH, PAYMENT_METHODS.KHALTI_TEST, PAYMENT_METHODS.ESEWA, PAYMENT_METHODS.KHALTI];

    if (!outbound?.scheduleId || !returnLeg?.scheduleId) {
      return res.status(400).json({ success: false, message: 'Outbound and return schedule details are required' });
    }

    if (!Array.isArray(outbound.seatNumbers) || !Array.isArray(returnLeg.seatNumbers)) {
      return res.status(400).json({ success: false, message: 'Seat numbers are required for both journeys' });
    }

    if (!allowedMethods.includes(selectedMethod)) {
      return res.status(400).json({ success: false, message: `Payment method not allowed in ${paymentMode} mode` });
    }

    const isKhaltiPayment = selectedMethod === PAYMENT_METHODS.KHALTI_TEST || selectedMethod === PAYMENT_METHODS.KHALTI;
    const isEsewaPayment = selectedMethod === PAYMENT_METHODS.ESEWA;
    const isOnlinePayment = isKhaltiPayment || isEsewaPayment;

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, phone: true }
    });

    const contact = {
      contactName: contactName || currentUser?.name || '',
      contactEmail: contactEmail || currentUser?.email || req.user.email || '',
      contactPhone: contactPhone || currentUser?.phone || ''
    };

    const created = await prisma.$transaction(async (tx) => {
      const outboundResult = await reserveBookingLeg(tx, {
        userId,
        scheduleId: outbound.scheduleId,
        seatNumbers: outbound.seatNumbers,
        passengerDetails: outbound.passengerDetails,
        ...contact,
        isOnlinePayment
      });

      const returnResult = await reserveBookingLeg(tx, {
        userId,
        scheduleId: returnLeg.scheduleId,
        seatNumbers: returnLeg.seatNumbers,
        passengerDetails: returnLeg.passengerDetails,
        ...contact,
        isOnlinePayment
      });

      return {
        outboundBooking: outboundResult.booking,
        returnBooking: returnResult.booking,
        totalPrice: outboundResult.totalPrice + returnResult.totalPrice
      };
    });

    const combinedTotal = created.totalPrice;
    const groupReference = `ROUND_${created.outboundBooking.id}_${created.returnBooking.id}`;
    let khaltiPayment = null;
    let esewaPaymentPayload = null;

    if (isKhaltiPayment) {
      khaltiPayment = await initiateKhaltiPayment({
        booking: created.outboundBooking,
        totalPrice: combinedTotal,
        purchaseOrderId: groupReference,
        customer: {
          name: contact.contactName || currentUser?.name || 'TravelPort Customer',
          email: contact.contactEmail,
          phone: contact.contactPhone || '9800000000'
        }
      });
    } else if (isEsewaPayment) {
      const backendUrl = getBaseUrl(process.env.BACKEND_URL, 'http://localhost:5001');
      esewaPaymentPayload = createEsewaPayment(
        created.outboundBooking.id,
        combinedTotal,
        backendUrl,
        groupReference
      );
    }

    const [outboundFull, returnFull] = await Promise.all([
      prisma.booking.findUnique({
        where: { id: created.outboundBooking.id },
        include: { schedule: { include: { bus: true, route: true } } }
      }),
      prisma.booking.findUnique({
        where: { id: created.returnBooking.id },
        include: { schedule: { include: { bus: true, route: true } } }
      })
    ]);

    // Only notify admins for cash bookings; online payment bookings notify after payment confirmation
    if (!isOnlinePayment) {
      notifyAdmins({
        title: 'New Round Trip Booking',
        message: `${contact.contactName || currentUser?.name || 'A traveler'} booked a round trip. Outbound #${created.outboundBooking.id}, return #${created.returnBooking.id}.`,
        link: adminBookingLink(created.outboundBooking.id)
      });
    }

    if (!isOnlinePayment) {
      const recipientEmail = contact.contactEmail;
      const recipientName = contact.contactName || 'Traveler';
      [outboundFull, returnFull].forEach((booking) => {
        const parsedBooking = parseBookingJson(booking);
        sendBookingConfirmationEmail({
          to: recipientEmail,
          name: recipientName,
          booking: parsedBooking,
          trackingLink: parsedBooking.trackingLink
        }).catch((mailError) => {
          console.error('Booking confirmation mail failed:', mailError.message);
        });
      });
    }

    res.status(201).json({
      success: true,
      message: isOnlinePayment
        ? `Round trip created. Continue with ${selectedMethod} payment.`
        : 'Round trip booked successfully',
      data: {
        outbound: parseBookingJson(outboundFull),
        return: parseBookingJson(returnFull),
        totalPrice: combinedTotal,
        payment: {
          mode: paymentMode,
          method: selectedMethod,
          status: isOnlinePayment ? 'PENDING' : 'PAID',
          provider: selectedMethod,
          pidx: khaltiPayment?.pidx || null,
          paymentUrl: khaltiPayment?.payment_url || null,
          expiresAt: khaltiPayment?.expires_at || null,
          esewaPayload: esewaPaymentPayload || null
        }
      }
    });
  } catch (error) {
    console.error('Round trip booking error:', error);
    res.status(500).json({ success: false, message: error.message || 'Error creating round trip booking' });
  }
});

router.get('/payment/esewa/success/:bookingId', async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { data } = req.query;
    
    if (!data) {
      return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=failure&bookingId=${bookingId}&provider=ESEWA&error=MissingData`);
    }

    // Decode base64 data
    const decodedBuffer = Buffer.from(data, 'base64');
    const decodedString = decodedBuffer.toString('utf-8');
    const esewaPayload = JSON.parse(decodedString);

    if (esewaPayload.status !== 'COMPLETE') {
      return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=failure&bookingId=${bookingId}&provider=ESEWA`);
    }

    // You would ideally verify the eSewa signature here as well for security

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: {
          include: { bus: true, route: true }
        },
        user: true
      }
    });

    if (!booking) {
      return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=failure&bookingId=${bookingId}&provider=ESEWA&error=BookingNotFound`);
    }

    const linkedIds = parseRoundTripBookingIds(esewaPayload.transaction_uuid);
    const bookingIdsToConfirm = linkedIds.length > 0 ? linkedIds : [bookingId];

    if (booking.status === 'confirmed' && booking.paymentStatus === 'paid' && linkedIds.length === 0) {
      return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=success&bookingId=${bookingId}&provider=ESEWA&reference=${esewaPayload.transaction_code}`);
    }

    await confirmPaidBookings(bookingIdsToConfirm);

    const redirectBookingId = bookingIdsToConfirm[0] || bookingId;
    const roundTripQuery = linkedIds.length > 1 ? '&roundTrip=1' : '';
    return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=success&bookingId=${redirectBookingId}&provider=ESEWA&reference=${esewaPayload.transaction_code}${roundTripQuery}`);
  } catch (error) {
    console.error('eSewa success handler error:', error);
    return res.redirect(`${getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000')}/payment/esewa/return?status=failure&provider=ESEWA`);
  }
});

// Cancels a still-pending online booking and frees any reserved seats.
// Handles both single bookings and round-trip linked legs.
const releasePendingBooking = async (bookingId) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { user: true, schedule: { include: { route: true, bus: true } } }
  });

  if (!booking) {
    return null;
  }

  // Only clean up bookings that never completed payment.
  if (booking.status !== 'pending' || booking.paymentStatus !== 'pending') {
    return booking;
  }

  await prisma.$transaction(async (tx) => {
    await releaseBookingSeats(tx, booking);
    await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'cancelled', paymentStatus: 'failed' }
    });
  });

  // Notify the customer that their unpaid booking was released.
  const recipientName = booking.contactName || booking.user?.name || 'Traveler';
  try {
    await prisma.notification.create({
      data: {
        userId: booking.userId,
        title: 'Payment Not Completed',
        message: `Your booking #${booking.id} was cancelled because the online payment was not completed. The reserved seats have been released. You can try booking again.`,
        link: userBookingLink(booking.id, true)
      }
    });
  } catch (notifyError) {
    console.error('Failed to create payment-failure notification:', notifyError.message);
  }

  notifyAdmins({
    title: 'Online Payment Abandoned',
    message: `${recipientName} did not complete payment for booking #${booking.id}. Seats have been released.`,
    link: adminBookingLink(booking.id)
  });

  return booking;
};

router.get('/payment/esewa/failure/:bookingId', async (req, res) => {
  const frontendUrl = getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000');
  try {
    const { bookingId } = req.params;

    // A round-trip eSewa payment encodes multiple linked booking ids in the
    // transaction_uuid (ROUND_<out>_<ret>). eSewa may pass this either directly
    // as a query param or inside a base64 `data` blob. Try both, then fall back
    // to the single booking id from the path.
    let transactionUuid = req.query.transaction_uuid || '';
    if (!transactionUuid && req.query.data) {
      try {
        const decoded = JSON.parse(Buffer.from(req.query.data, 'base64').toString('utf-8'));
        transactionUuid = decoded.transaction_uuid || '';
      } catch (decodeError) {
        // Ignore malformed data; fall back to path booking id.
      }
    }

    const linkedIds = parseRoundTripBookingIds(transactionUuid);
    const bookingIdsToRelease = linkedIds.length > 0 ? linkedIds : [bookingId];

    for (const id of bookingIdsToRelease) {
      try {
        await releasePendingBooking(id);
      } catch (releaseError) {
        console.error('Failed to release pending booking:', id, releaseError.message);
      }
    }

    return res.redirect(`${frontendUrl}/payment/esewa/return?status=failure&bookingId=${bookingId}&provider=ESEWA`);
  } catch (error) {
    console.error('eSewa failure handler error:', error);
    return res.redirect(`${frontendUrl}/payment/esewa/return?status=failure&provider=ESEWA`);
  }
});

router.get('/payment/khalti/callback', async (req, res) => {
  try {
    const { pidx, status, amount, purchase_order_id, transaction_id, message } = req.query;
    const frontendUrl = getBaseUrl(process.env.FRONTEND_URL, 'http://localhost:3000');

    let bookingId = '';
    let bookingIdsToConfirm = [];
    let isRoundTrip = false;

    if (!purchase_order_id) {
      return res.redirect(`${frontendUrl}/payment/khalti/return?status=failure&provider=KHALTI&error=MissingPurchaseOrderId`);
    }

    if (purchase_order_id.startsWith('ROUND_')) {
      bookingIdsToConfirm = parseRoundTripBookingIds(purchase_order_id);
      bookingId = bookingIdsToConfirm[0] || '';
      isRoundTrip = true;
    } else if (purchase_order_id.startsWith('BOOKING_')) {
      bookingId = purchase_order_id.replace('BOOKING_', '');
      bookingIdsToConfirm = [bookingId];
    } else {
      bookingId = purchase_order_id;
      bookingIdsToConfirm = [bookingId];
    }

    if (status !== 'Completed') {
      // Cancel pending booking(s) and release their seats
      for (const id of bookingIdsToConfirm) {
        try {
          await releasePendingBooking(id);
        } catch (releaseError) {
          console.error('Failed to release pending Khalti booking:', id, releaseError.message);
        }
      }
      return res.redirect(`${frontendUrl}/payment/khalti/return?status=failure&bookingId=${bookingId}&provider=KHALTI&error=${message || 'PaymentCancelled'}`);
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
      return res.redirect(`${frontendUrl}/payment/khalti/return?status=failure&bookingId=${bookingId}&provider=KHALTI&error=LookupVerificationFailed`);
    }

    // Confirm booking(s) in DB
    await confirmPaidBookings(bookingIdsToConfirm);

    const roundTripQuery = isRoundTrip ? '&roundTrip=1' : '';
    return res.redirect(`${frontendUrl}/payment/khalti/return?status=success&bookingId=${bookingId}&provider=KHALTI&reference=${transaction_id || pidx}${roundTripQuery}`);
  } catch (error) {
    console.error('Khalti callback error:', error);
    return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/payment/khalti/return?status=failure&provider=KHALTI&error=InternalServerError`);
  }
});

router.get('/my-bookings', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        schedule: {
          include: {
            bus: true,
            route: true
          }
        },
        busReview: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: bookings.map(parseBookingJson)
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bookings', error: error.message });
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const booking = await prisma.booking.findFirst({
      where: { id, userId },
      include: {
        schedule: {
          include: {
            bus: true,
            route: true
          }
        }
      }
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    res.json({
      success: true,
      data: parseBookingJson(booking)
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ success: false, message: 'Error fetching booking', error: error.message });
  }
});

router.patch('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const booking = await prisma.booking.findFirst({
      where: { id, userId },
      include: { schedule: { include: { route: true } } }
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled' });
    }

    // Calculate refund details
    const tripDate = new Date(booking.schedule.date);
    let departureHour = 0;
    let departureMinutes = 0;
    const timeStr = String(booking.schedule.departureTime || "").trim();
    const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
    if (match) {
      departureHour = parseInt(match[1]);
      departureMinutes = parseInt(match[2]);
      const ampm = match[3];
      if (ampm) {
        if (ampm.toUpperCase() === 'PM' && departureHour < 12) departureHour += 12;
        if (ampm.toUpperCase() === 'AM' && departureHour === 12) departureHour = 0;
      }
    } else {
      const parts = timeStr.split(':');
      if (parts.length >= 2) {
        departureHour = parseInt(parts[0]) || 0;
        departureMinutes = parseInt(parts[1]) || 0;
      }
    }
    tripDate.setHours(departureHour, departureMinutes, 0, 0);

    const now = new Date();
    const diffMs = tripDate.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    let refundPercent = 0;
    if (diffHours >= 48) {
      refundPercent = 90;
    } else if (diffHours >= 24) {
      refundPercent = 50;
    } else {
      refundPercent = 0;
    }

    // Cash (pay-on-board) bookings have a 'pending' payment status — no money was
    // ever collected, so there is nothing to refund. Only paid bookings qualify.
    const wasPaid = booking.paymentStatus === 'paid';
    if (!wasPaid) refundPercent = 0;
    const refundAmount = wasPaid ? (booking.totalPrice * refundPercent) / 100 : 0;
    const isRefundable = wasPaid && refundPercent > 0;
    const finalPaymentStatus = isRefundable
      ? 'refund pending'
      : wasPaid
      ? 'not refundable'
      : 'cancelled';
    const seatNumbers = JSON.parse(booking.seatNumbers);

    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id },
        data: {
          status: 'cancelled',
          paymentStatus: finalPaymentStatus,
          refundPercent,
          refundAmount
        }
      });

      await tx.seat.updateMany({
        where: {
          scheduleId: booking.scheduleId,
          seatNumber: { in: seatNumbers }
        },
        data: { isBooked: false, status: 'available', lockedBy: null, lockExpiresAt: null }
      });

      await tx.busSchedule.update({
        where: { id: booking.scheduleId },
        data: {
          availableSeats: {
            increment: seatNumbers.length
          }
        }
      });

      // Create notification
      await tx.notification.create({
        data: {
          userId,
          title: isRefundable ? 'Booking Cancelled (Refund Pending)' : 'Booking Cancelled',
          message: isRefundable
            ? `Your booking #${booking.id} was successfully cancelled. Refund of Rs. ${refundAmount} (${refundPercent}%) is pending admin approval.`
            : `Your booking #${booking.id} was successfully cancelled. This booking is not eligible for a refund.`,
          link: userBookingLink(booking.id, true)
        }
      });
    });

    notifyAdmins({
      title: isRefundable ? 'Bus Booking Cancelled - Refund Needed' : 'Bus Booking Cancelled',
      message: isRefundable
        ? `${booking.contactName || req.user.name || 'A traveler'} cancelled booking #${booking.id}. Refund pending: Rs. ${refundAmount}.`
        : `${booking.contactName || req.user.name || 'A traveler'} cancelled booking #${booking.id}. No refund is due under policy.`,
      link: adminBookingLink(booking.id)
    });

    // Send cancellation email
    const { sendCancellationPendingEmail, sendCancellationNotRefundableEmail } = require('../utils/mailer');
    if (isRefundable) {
      sendCancellationPendingEmail({
        to: booking.contactEmail || req.user.email,
        name: booking.contactName || req.user.name,
        bookingId: booking.id,
        refundPercent,
        refundAmount,
        totalPrice: booking.totalPrice
      }).catch((mailErr) => {
        console.error('Failed to send cancellation email:', mailErr.message);
      });
    } else {
      sendCancellationNotRefundableEmail({
        to: booking.contactEmail || req.user.email,
        name: booking.contactName || req.user.name,
        bookingId: booking.id,
        totalPrice: booking.totalPrice
      }).catch((mailErr) => {
        console.error('Failed to send cancellation email:', mailErr.message);
      });
    }

    res.json({
      success: true,
      message: isRefundable
        ? 'Booking cancelled successfully. Refund is pending admin approval.'
        : 'Booking cancelled successfully. (Not refundable)',
      refundPercent,
      refundAmount
    });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ success: false, message: 'Error cancelling booking', error: error.message });
  }
});

router.patch('/:id/approve-refund', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.paymentStatus !== 'refund pending') {
      return res.status(400).json({ success: false, message: 'Booking is not pending a refund' });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        paymentStatus: 'refunded'
      }
    });

    // Supersede the original "Refund Pending" notification so the user no longer
    // sees stale "pending admin approval" text once the refund is approved.
    await prisma.notification.updateMany({
      where: {
        userId: booking.userId,
        message: { contains: booking.id },
        OR: [
          { title: 'Booking Cancelled (Refund Pending)' },
          { title: 'Booking Cancelled by Admin (Refund Pending)' }
        ]
      },
      data: {
        title: 'Refund Approved & Processed',
        message: `Your refund of Rs. ${booking.refundAmount} for Booking ID #${booking.id} has been approved and credited back to your account.`,
        isRead: false
      }
    });

    // Create notification
    await prisma.notification.create({
      data: {
        userId: booking.userId,
        title: 'Refund Approved & Processed',
        message: `Your refund of Rs. ${booking.refundAmount} for Booking ID #${booking.id} has been approved and credited back to your account.`,
        link: userBookingLink(booking.id, true)
      }
    });

    // Send the refund approval email to the contact email used for the booking,
    // falling back to the account email.
    const refundRecipientEmail = booking.contactEmail || booking.user?.email;
    const refundRecipientName = booking.contactName || booking.user?.name || 'Traveler';
    if (refundRecipientEmail) {
      const { sendRefundApprovedEmail } = require('../utils/mailer');
      sendRefundApprovedEmail({
        to: refundRecipientEmail,
        name: refundRecipientName,
        bookingId: booking.id,
        refundAmount: booking.refundAmount
      }).catch((mailErr) => {
        console.error('Failed to send refund approval email:', mailErr.message);
      });
    }

    res.json({ success: true, message: 'Refund approved and user notified successfully', data: updated });
  } catch (error) {
    console.error('Approve refund error:', error);
    res.status(500).json({ success: false, message: 'Error approving refund', error: error.message });
  }
});

router.get('/admin/all', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    // Exclude bookings where online payment was selected but never completed
    // (status=pending AND paymentStatus=pending means eSewa/Khalti was chosen but transaction never finished)
    const bookings = await prisma.booking.findMany({
      where: {
        NOT: {
          AND: [
            { status: 'pending' },
            { paymentStatus: 'pending' }
          ]
        }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        schedule: {
          include: {
            bus: { select: { busName: true, busType: true, operator: true } },
            route: { select: { from: true, to: true } }
          }
        }
      }
    });

    const passengerCountBySchedule = bookings.reduce((acc, booking) => {
      if (booking.status === 'cancelled') {
        return acc;
      }

      const seatCount = JSON.parse(booking.seatNumbers || '[]').length;
      acc[booking.scheduleId] = (acc[booking.scheduleId] || 0) + seatCount;
      return acc;
    }, {});

    res.json({
      success: true,
      data: bookings.map((booking) => ({
        ...booking,
        seatNumbers: JSON.parse(booking.seatNumbers || '[]'),
        schedulePassengerCount: passengerCountBySchedule[booking.scheduleId] || 0,
        tripReport: getTripReport(booking.id)
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching all bookings', error: error.message });
  }
});

router.patch('/:id/admin-cancel', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { user: true }
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled' });
    }

    // Determine refund handling based on whether the customer actually paid.
    // Paid bookings become "refund pending" (admin must approve the refund).
    // Unpaid bookings (pending/failed online payments) get no fake refund.
    const wasPaid = booking.paymentStatus === 'paid' || booking.paymentStatus === 'refund pending';
    const refundAmount = wasPaid ? booking.totalPrice : 0;
    const refundPercent = wasPaid ? 100 : 0;
    const finalPaymentStatus = wasPaid ? 'refund pending' : 'cancelled';

    await prisma.$transaction(async (tx) => {
      await releaseBookingSeats(tx, booking);

      await tx.booking.update({
        where: { id },
        data: {
          status: 'cancelled',
          paymentStatus: finalPaymentStatus,
          refundPercent,
          refundAmount
        }
      });

      await tx.notification.create({
        data: {
          userId: booking.userId,
          title: wasPaid ? 'Booking Cancelled by Admin (Refund Pending)' : 'Booking Cancelled by Admin',
          message: wasPaid
            ? `Your booking #${booking.id} was cancelled by TravelPort. A full refund of Rs. ${refundAmount} is being processed and will be credited shortly.`
            : `Your booking #${booking.id} was cancelled by TravelPort. No payment was captured, so no refund is due.`,
          link: userBookingLink(booking.id, true)
        }
      });
    });

    const recipientEmail = booking.contactEmail || booking.user?.email;
    const recipientName = booking.contactName || booking.user?.name || 'Traveler';

    if (recipientEmail) {
      const { sendCancellationPendingEmail, sendCancellationNotRefundableEmail } = require('../utils/mailer');
      const mailPromise = wasPaid
        ? sendCancellationPendingEmail({
            to: recipientEmail,
            name: recipientName,
            bookingId: booking.id,
            refundPercent,
            refundAmount,
            totalPrice: booking.totalPrice
          })
        : sendCancellationNotRefundableEmail({
            to: recipientEmail,
            name: recipientName,
            bookingId: booking.id,
            totalPrice: booking.totalPrice
          });
      mailPromise.catch((mailErr) => {
        console.error('Failed to send admin cancellation email:', mailErr.message);
      });
    }

    res.json({
      success: true,
      message: wasPaid
        ? 'Booking cancelled by admin. Refund is pending approval.'
        : 'Booking cancelled by admin. No refund was due.',
      refundPercent,
      refundAmount
    });
  } catch (error) {
    console.error('Admin cancel booking error:', error);
    res.status(500).json({ success: false, message: 'Error cancelling booking', error: error.message });
  }
});

router.get('/admin/financial-summary', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      select: {
        status: true,
        paymentStatus: true,
        totalPrice: true,
        refundAmount: true
      }
    });

    const summary = {
      totalBookings: bookings.length,
      // Money actually collected from customers (paid + currently-paid states).
      totalCollected: 0,
      // Money already refunded back to customers.
      totalRefunded: 0,
      // Refunds approved-but-not-yet-paid (refund pending).
      pendingRefunds: 0,
      // Online payments that were started but never completed.
      failedPayments: 0,
      failedPaymentsAmount: 0,
      // Cash (pay-on-board) bookings still awaiting collection at trip time.
      pendingPayments: 0,
      pendingPaymentsAmount: 0,
      confirmedCount: 0,
      completedCount: 0,
      cancelledCount: 0,
      refundPendingCount: 0,
      refundedCount: 0,
      netRevenue: 0
    };

    bookings.forEach((booking) => {
      const price = Number(booking.totalPrice || 0);
      const refund = Number(booking.refundAmount || 0);

      switch (booking.paymentStatus) {
        case 'paid':
          summary.totalCollected += price;
          break;
        case 'refund pending':
          // Customer paid; refund approved but not yet disbursed.
          summary.totalCollected += price;
          summary.pendingRefunds += refund;
          summary.refundPendingCount += 1;
          break;
        case 'refunded':
          // Originally collected, then refunded.
          summary.totalCollected += price;
          summary.totalRefunded += refund;
          summary.refundedCount += 1;
          break;
        case 'failed':
          summary.failedPayments += 1;
          summary.failedPaymentsAmount += price;
          break;
        default:
          break;
      }

      // Cash awaiting collection: confirmed seat but payment not yet captured.
      if (booking.status === 'confirmed' && booking.paymentStatus === 'pending') {
        summary.pendingPayments += 1;
        summary.pendingPaymentsAmount += price;
      }

      if (booking.status === 'confirmed') summary.confirmedCount += 1;
      if (booking.status === 'completed') summary.completedCount += 1;
      if (booking.status === 'cancelled') summary.cancelledCount += 1;
    });

    // Net revenue = collected minus what has actually been refunded.
    summary.netRevenue = summary.totalCollected - summary.totalRefunded;

    res.json({ success: true, data: summary });
  } catch (error) {
    console.error('Financial summary error:', error);
    res.status(500).json({ success: false, message: 'Error generating financial summary', error: error.message });
  }
});

module.exports = router;
