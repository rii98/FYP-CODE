let nodemailer = null;

try {
  // Optional dependency until installed via npm.
  nodemailer = require('nodemailer');
} catch (error) {
  nodemailer = null;
}

const hasSmtpConfig = () => {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_APP_PASSWORD &&
      process.env.MAIL_FROM
  );
};

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_APP_PASSWORD
    }
  });

const formatScheduleDate = (value) => {
  if (!value) {
    return 'N/A';
  }

  try {
    return new Date(value).toLocaleDateString();
  } catch (error) {
    return 'N/A';
  }
};

const sendPasswordResetEmail = async ({ to, name, resetLink }) => {
  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[RESET-LINK]', resetLink);
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Password Reset',
    text: `TravelPort Nepal - Password Reset\n\nHello ${name || 'User'},\n\nWe received a request to reset your password.\n\nReset your password: ${resetLink}\n\nThis secure link expires in 15 minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#eef4ff;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dbe6ff;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#1d4ed8 0%,#1e3a8a 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Password Reset Request</div>
                  <div style="margin-top:8px;font-size:14px;opacity:0.9;">Safe travel, secure account access</div>
                </td>
              </tr>

              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Hello ${name || 'Traveler'},</p>
                  <p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:#374151;">
                    We received a request to reset your TravelPort account password.
                    Use the button below to continue.
                  </p>

                  <p style="margin:0 0 18px 0;padding:12px 14px;border-radius:10px;background:#eff6ff;color:#1e3a8a;font-size:14px;line-height:1.6;">
                    This secure link expires in <strong>15 minutes</strong>.
                  </p>

                  <p style="margin:0 0 20px 0;">
                    <a href="${resetLink}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">
                      Reset Password
                    </a>
                  </p>

                  <p style="margin:0 0 6px 0;font-size:13px;color:#6b7280;">Button not working? Copy and paste this link:</p>
                  <p style="margin:0 0 18px 0;word-break:break-all;">
                    <a href="${resetLink}" style="font-size:13px;color:#2563eb;text-decoration:underline;">${resetLink}</a>
                  </p>

                  <p style="margin:0;font-size:14px;line-height:1.6;color:#4b5563;">
                    If you did not request a password reset, you can safely ignore this email.
                  </p>
                </td>
              </tr>

              <tr>
                <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;">
                  TravelPort Nepal Support • Kathmandu, Nepal
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });

  return { sent: true };
};

const sendBookingConfirmationEmail = async ({ to, name, booking, trackingLink }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[BOOKING-CONFIRMATION]', { to, bookingId: booking?.id, trackingLink });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();
  const routeLabel = `${booking?.schedule?.route?.from || 'Source'} -> ${booking?.schedule?.route?.to || 'Destination'}`;
  const busLabel = booking?.schedule?.bus?.busName || 'TravelPort Bus';
  const seatLabel = Array.isArray(booking?.seatNumbers) ? booking.seatNumbers.join(', ') : booking?.seatNumbers || '-';
  const travelDate = formatScheduleDate(booking?.schedule?.date);
  const departureTime = booking?.schedule?.departureTime || 'N/A';
  const arrivalTime = booking?.schedule?.arrivalTime || 'N/A';

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Booking Confirmed',
    text: `Hello ${name || 'Traveler'},\n\nYour booking is confirmed.\n\nBooking ID: ${booking?.id}\nRoute: ${routeLabel}\nBus: ${busLabel}\nTravel date: ${travelDate}\nDeparture: ${departureTime}\nArrival: ${arrivalTime}\nSeats: ${seatLabel}\nTotal: Rs. ${booking?.totalPrice}\n\nTrack live: ${trackingLink}\n\nThank you for booking with TravelPort Nepal.`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#eef4ff;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dbe6ff;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#1d4ed8 0%,#1e3a8a 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Booking Confirmed</div>
                  <div style="margin-top:8px;font-size:14px;opacity:0.9;">Your seat is reserved and live tracking is ready</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Hello ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Your booking with TravelPort Nepal has been confirmed successfully.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.id}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Route</td><td style="font-size:14px;color:#111827;font-weight:600;">${routeLabel}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Bus</td><td style="font-size:14px;color:#111827;font-weight:600;">${busLabel}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Travel date</td><td style="font-size:14px;color:#111827;font-weight:600;">${travelDate}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Time</td><td style="font-size:14px;color:#111827;font-weight:600;">${departureTime} - ${arrivalTime}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Seats</td><td style="font-size:14px;color:#111827;font-weight:600;">${seatLabel}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Total</td><td style="font-size:14px;color:#111827;font-weight:600;">Rs. ${booking?.totalPrice}</td></tr>
                  </table>
                  <p style="margin:22px 0 0 0;">
                    <a href="${trackingLink}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">
                      Track Bus Live
                    </a>
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });

  return { sent: true };
};

const sendBusArrivalAlertEmail = async ({ to, name, trip, etaMinutes, trackingLink, pickupLabel, expectedArrivalAt }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[TRACKING-ALERT]', { to, etaMinutes, trackingLink, tripId: trip?.id });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();

  const routeLabel = `${trip?.route?.source || 'Source'} -> ${trip?.route?.destination || 'Destination'}`;
  const busLabel = `${trip?.bus?.busNumber || '-'} (${trip?.bus?.busName || 'Bus'})`;
  const etaText = etaMinutes !== null && etaMinutes !== undefined ? `${etaMinutes} minutes` : 'shortly';
  const expectedText = expectedArrivalAt ? new Date(expectedArrivalAt).toLocaleString() : 'N/A';
  const pickupText = pickupLabel || 'your pickup point';

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Bus Arrival Alert (Approx. 30 mins)',
    text: `Hello ${name || 'Passenger'},\n\nYour bus is arriving at ${pickupText} in approximately ${etaText}.\nExpected arrival time: ${expectedText}\n\nRoute: ${routeLabel}\nBus: ${busLabel}\nTrip ID: ${trip?.id}\n\nTrack live: ${trackingLink}\n\nThank you,\nTravelPort Nepal`,
    html: `
      <div style="font-family:Segoe UI,Arial,sans-serif;background:#f1f5f9;padding:20px;">
        <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #dbe3ef;border-radius:14px;overflow:hidden;">
          <div style="padding:18px 24px;background:#0f172a;color:#fff;">
            <h2 style="margin:0;font-size:20px;">Bus Arrival Alert</h2>
            <p style="margin:8px 0 0 0;color:#cbd5e1;">Your bus is close to arrival</p>
          </div>
          <div style="padding:22px 24px;">
            <p>Hello ${name || 'Passenger'},</p>
            <p>Your bus is arriving at <strong>${pickupText}</strong> in approximately <strong>${etaText}</strong>.</p>
            <p><strong>Expected arrival time:</strong> ${expectedText}</p>
            <p><strong>Route:</strong> ${routeLabel}</p>
            <p><strong>Bus:</strong> ${busLabel}</p>
            <p><strong>Trip ID:</strong> ${trip?.id}</p>
            <p style="margin-top:20px;">
              <a href="${trackingLink}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;">Track Bus Live</a>
            </p>
          </div>
        </div>
      </div>
    `
  });

  return { sent: true };
};

const sendBusWaitingAtStopEmail = async ({ to, name, trip, trackingLink, pickupLabel, waitMinutesRemaining }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[BUS-AT-STOP]', { to, trackingLink, tripId: trip?.id, waitMinutesRemaining });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();
  const routeLabel = `${trip?.route?.source || 'Source'} -> ${trip?.route?.destination || 'Destination'}`;
  const busLabel = `${trip?.bus?.busNumber || '-'} (${trip?.bus?.busName || 'Bus'})`;
  const pickupText = pickupLabel || 'your pickup point';
  const waitText = waitMinutesRemaining !== null && waitMinutesRemaining !== undefined ? `${waitMinutesRemaining} minutes` : 'a short time';

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Bus Has Arrived At Your Stop',
    text: `Hello ${name || 'Passenger'},\n\nYour bus has arrived at ${pickupText} and is now waiting for boarding.\nThe bus may wait for about ${waitText}.\n\nRoute: ${routeLabel}\nBus: ${busLabel}\nTrip ID: ${trip?.id}\n\nTrack live: ${trackingLink}\n\nThank you,\nTravelPort Nepal`,
    html: `
      <div style="font-family:Segoe UI,Arial,sans-serif;background:#eff6ff;padding:20px;">
        <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #bfdbfe;border-radius:14px;overflow:hidden;">
          <div style="padding:18px 24px;background:#1d4ed8;color:#fff;">
            <h2 style="margin:0;font-size:20px;">Bus Has Arrived</h2>
            <p style="margin:8px 0 0 0;color:#dbeafe;">Your bus is now waiting at the stop</p>
          </div>
          <div style="padding:22px 24px;">
            <p>Hello ${name || 'Passenger'},</p>
            <p>Your bus has reached <strong>${pickupText}</strong> and is in the waiting stage for boarding.</p>
            <p><strong>Estimated waiting time left:</strong> ${waitText}</p>
            <p><strong>Route:</strong> ${routeLabel}</p>
            <p><strong>Bus:</strong> ${busLabel}</p>
            <p><strong>Trip ID:</strong> ${trip?.id}</p>
            <p style="margin-top:20px;">
              <a href="${trackingLink}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;">Track Bus Live</a>
            </p>
          </div>
        </div>
      </div>
    `
  });

  return { sent: true };
};

const sendPackageBookingConfirmationEmail = async ({ to, name, booking }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[PACKAGE-BOOKING]', { to, bookingId: booking?.bookingId });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();
  const travelDate = booking?.travelDate ? new Date(booking.travelDate).toLocaleDateString() : 'N/A';

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Nepal - Trip Booking Confirmation',
    text: `Dear ${name || 'Traveler'},\n\nThank you for booking with TravelPort Nepal.\n\nDestination: ${booking?.destination || 'N/A'}\nPackage: ${booking?.packageTitle || 'Custom Plan'}\nTravel Date: ${travelDate}\nTravelers: ${booking?.travelerCount || 1}\n\nBooking ID: ${booking?.bookingId}\n\nOur travel team will contact you soon to finalize your trip.\n\nRegards\nTravelPort Nepal`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#eef4ff;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dbe6ff;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#1d4ed8 0%,#1e3a8a 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Trip Booking Confirmation</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Dear ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Thank you for booking with TravelPort Nepal.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Destination</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.destination || 'N/A'}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Package</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.packageTitle || 'Custom Plan'}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Travel Date</td><td style="font-size:14px;color:#111827;font-weight:600;">${travelDate}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Travelers</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.travelerCount || 1}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Pickup</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking.pickupLocation || 'To be shared'}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.bookingId}</td></tr>
                    <tr><td style="font-size:14px;color:#111827;font-weight:600;padding-top:10px;">Total Price</td><td style="font-size:14px;color:#111827;font-weight:600;padding-top:10px;">Rs. ${Number(booking.totalPrice || 0).toLocaleString()}</td></tr>
                    <tr><td style="font-size:14px;color:#059669;font-weight:600;">Advance Paid</td><td style="font-size:14px;color:#059669;font-weight:600;">Rs. ${Number(booking.advanceAmount || 0).toLocaleString()}</td></tr>
                    <tr><td style="font-size:14px;color:#dc2626;font-weight:600;">Balance Due</td><td style="font-size:14px;color:#dc2626;font-weight:600;">Rs. ${Math.max(0, Number(booking.totalPrice || 0) - Number(booking.advanceAmount || 0)).toLocaleString()}</td></tr>
                  </table>
                  {booking.itinerary && booking.itinerary.length > 0 && (
                    <div style="margin-top:20px;padding:15px;background:#f8fafc;border-radius:12px;">
                      <p style="margin:0 0 10px 0;font-size:13px;font-weight:700;color:#475569;text-transform:uppercase;">Planned Itinerary</p>
                      <div style="font-size:14px;line-height:1.6;color:#334155;">
                        ${booking.itinerary.map(item => `• ${item}`).join('<br/>')}
                      </div>
                    </div>
                  )}
                  <p style="margin:18px 0 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                    Our travel team will contact you soon for pickup and final arrangements.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });

  return { sent: true };
};

const sendTripCompletionReportEmail = async ({ to, name, booking, report }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[TRIP-COMPLETION-REPORT]', { to, bookingId: booking?.id, report });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();
  const routeLabel = `${booking?.schedule?.route?.from || 'Source'} -> ${booking?.schedule?.route?.to || 'Destination'}`;
  const busLabel = booking?.schedule?.bus?.busName || 'TravelPort Bus';
  const arrivalTime = report?.actualArrivalTime ? new Date(report.actualArrivalTime).toLocaleString() : 'N/A';

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Nepal - Trip Completion Report',
    text: `Hello ${name || 'Traveler'},\n\nYour trip has been completed successfully.\n\nBooking ID: ${booking?.id}\nRoute: ${routeLabel}\nBus: ${busLabel}\nArrival time: ${arrivalTime}\nPassengers on this trip: ${report?.passengerCount || 0}\n\nThank you for travelling with TravelPort Nepal.`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#eef4ff;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dbe6ff;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#0f766e 0%,#1d4ed8 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Trip Completion Report</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Hello ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Your trip has been completed successfully. Here is your final arrival summary.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${booking?.id}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Route</td><td style="font-size:14px;color:#111827;font-weight:600;">${routeLabel}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Bus</td><td style="font-size:14px;color:#111827;font-weight:600;">${busLabel}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Actual arrival time</td><td style="font-size:14px;color:#111827;font-weight:600;">${arrivalTime}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Passengers on trip</td><td style="font-size:14px;color:#111827;font-weight:600;">${report?.passengerCount || 0}</td></tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });

  return { sent: true };
};

const sendCancellationPendingEmail = async ({ to, name, bookingId, refundPercent, refundAmount, totalPrice }) => {
  if (!to) return { sent: false, reason: 'No recipient email' };
  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[CANCELLATION-PENDING]', { to, bookingId, refundPercent, refundAmount });
    return { sent: false, reason: 'SMTP not configured' };
  }
  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Nepal - Cancellation & Refund Pending',
    text: `Dear ${name || 'Traveler'},\n\nWe have received your cancellation request for Booking ID: ${bookingId}.\n\nBased on our Cancellation & Refund Policy, you are eligible for a ${refundPercent}% refund.\n\nTicket Amount: Rs. ${totalPrice}\nEstimated Refund: Rs. ${refundAmount}\nRefund Status: Pending Admin Approval\n\nWe will notify you once the admin processes and approves your refund.\n\nRegards,\nTravelPort Nepal`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#fff5f5;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #fed7d7;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#dc2626 0%,#991b1b 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Cancellation & Refund Pending</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Dear ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Your booking cancellation has been recorded. Your refund is currently pending administrative approval.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${bookingId}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Ticket Amount</td><td style="font-size:14px;color:#111827;font-weight:600;">Rs. ${totalPrice}</td></tr>
                    <tr><td style="font-size:14px;color:#dc2626;font-weight:600;">Refund Percentage</td><td style="font-size:14px;color:#dc2626;font-weight:600;">${refundPercent}%</td></tr>
                    <tr><td style="font-size:14px;color:#059669;font-weight:600;">Estimated Refund</td><td style="font-size:14px;color:#059669;font-weight:600;">Rs. ${refundAmount}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Status</td><td style="font-size:14px;color:#d97706;font-weight:600;">Refund Pending (Awaiting Admin)</td></tr>
                  </table>
                  <p style="margin:18px 0 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                    Our admin team will review and approve the refund shortly. We will email you once it is finalized.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });
  return { sent: true };
};

const sendRefundApprovedEmail = async ({ to, name, bookingId, refundAmount }) => {
  if (!to) return { sent: false, reason: 'No recipient email' };
  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[REFUND-APPROVED]', { to, bookingId, refundAmount });
    return { sent: false, reason: 'SMTP not configured' };
  }
  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Nepal - Refund Approved & Processed',
    text: `Dear ${name || 'Traveler'},\n\nWe are pleased to inform you that your refund of Rs. ${refundAmount} for Booking ID: ${bookingId} has been approved and processed successfully.\n\nThe amount has been refunded back to your account.\n\nThank you for choosing TravelPort Nepal.\n\nRegards,\nTravelPort Nepal`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#f0fdf4;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #bbf7d0;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#059669 0%,#065f46 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Refund Approved & Processed</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Dear ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Great news! Your cancellation refund has been approved by our admin team and has been successfully processed.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${bookingId}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Refunded Amount</td><td style="font-size:14px;color:#059669;font-weight:600;font-size:18px;">Rs. ${refundAmount}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Status</td><td style="font-size:14px;color:#059669;font-weight:600;">Refunded & Closed</td></tr>
                  </table>
                  <p style="margin:18px 0 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                    The refund amount has been credited back to your payment source. If you have any questions, please contact us.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });
  return { sent: true };
};

const sendCancellationNotRefundableEmail = async ({ to, name, bookingId, totalPrice }) => {
  if (!to) return { sent: false, reason: 'No recipient email' };
  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[CANCELLATION-NOT-REFUNDABLE]', { to, bookingId });
    return { sent: false, reason: 'SMTP not configured' };
  }
  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: 'TravelPort Nepal - Booking Cancelled',
    text: `Dear ${name || 'Traveler'},\n\nWe have received your cancellation request for Booking ID: ${bookingId}.\n\nBased on our Cancellation & Refund Policy, this cancellation is not refundable as it was made less than 24 hours before the trip departure.\n\nTicket Amount: Rs. ${totalPrice}\nRefund Amount: Rs. 0\nRefund Status: Not Refundable\n\nYour booking cancellation has been recorded.\n\nRegards,\nTravelPort Nepal`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#f8fafc;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#64748b 0%,#334155 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Booking Cancelled</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Dear ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Your booking cancellation has been successfully recorded. According to our Cancellation & Refund Policy, this trip is not eligible for a refund.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">${bookingId}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Ticket Amount</td><td style="font-size:14px;color:#111827;font-weight:600;">Rs. ${totalPrice}</td></tr>
                    <tr><td style="font-size:14px;color:#dc2626;font-weight:600;">Refund Amount</td><td style="font-size:14px;color:#dc2626;font-weight:600;">Rs. 0 (Not Refundable)</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Status</td><td style="font-size:14px;color:#64748b;font-weight:600;">Cancelled & Not Refundable</td></tr>
                  </table>
                  <p style="margin:18px 0 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                    If you have any questions or require support, please feel free to reach out to our team.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });
  return { sent: true };
};

const sendPackageUpdateEmail = async ({ to, name, bookingId, packageTitle, status, message }) => {
  if (!to) {
    return { sent: false, reason: 'No recipient email' };
  }

  if (!hasSmtpConfig() || !nodemailer) {
    console.log('[PACKAGE-UPDATE-EMAIL]', { to, bookingId, status, message });
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();

  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: `TravelPort Nepal - Package Booking #${bookingId} Update: ${status.charAt(0).toUpperCase() + status.slice(1)}`,
    text: `Dear ${name || 'Traveler'},\n\nYour package booking #${bookingId} has been updated.\n\nPackage: ${packageTitle || 'Custom Plan'}\nNew Status: ${status.charAt(0).toUpperCase() + status.slice(1)}\n\nDetails: ${message}\n\nRegards,\nTravelPort Nepal`,
    html: `
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0;padding:0;background:#eef4ff;">
        <tr>
          <td align="center" style="padding:28px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dbe6ff;font-family:Segoe UI,Arial,sans-serif;">
              <tr>
                <td style="padding:26px 28px;background:linear-gradient(135deg,#1d4ed8 0%,#1e3a8a 100%);color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.9;">TravelPort Nepal</div>
                  <div style="margin-top:6px;font-size:24px;font-weight:700;line-height:1.2;">Package Booking Update</div>
                </td>
              </tr>
              <tr>
                <td style="padding:28px;">
                  <p style="margin:0 0 14px 0;font-size:16px;color:#111827;">Dear ${name || 'Traveler'},</p>
                  <p style="margin:0 0 18px 0;font-size:15px;line-height:1.7;color:#374151;">
                    Your package booking status has been updated.
                  </p>
                  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 10px;">
                    <tr><td style="font-size:14px;color:#6b7280;">Booking ID</td><td style="font-size:14px;color:#111827;font-weight:600;">#${bookingId}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">Package</td><td style="font-size:14px;color:#111827;font-weight:600;">${packageTitle || 'Custom Plan'}</td></tr>
                    <tr><td style="font-size:14px;color:#6b7280;">New Status</td><td style="font-size:14px;color:#2563eb;font-weight:700;text-transform:uppercase;">${status}</td></tr>
                  </table>
                  <div style="margin-top:20px;padding:15px;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;">
                    <p style="margin:0 0 6px 0;font-size:13px;font-weight:700;color:#475569;text-transform:uppercase;">Update Details</p>
                    <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
                      ${message}
                    </p>
                  </div>
                  <p style="margin:20px 0 0 0;font-size:14px;line-height:1.6;color:#4b5563;">
                    If you have any questions or require support, please feel free to reach out to our team.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;">
                  TravelPort Nepal Support • Kathmandu, Nepal
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `
  });

  return { sent: true };
};

module.exports = {
  sendPasswordResetEmail,
  sendBookingConfirmationEmail,
  sendBusArrivalAlertEmail,
  sendBusWaitingAtStopEmail,
  sendPackageBookingConfirmationEmail,
  sendTripCompletionReportEmail,
  sendCancellationPendingEmail,
  sendRefundApprovedEmail,
  sendCancellationNotRefundableEmail,
  sendPackageUpdateEmail
};
