// Builds a printable HTML ticket for one or more confirmed bookings (legs) and
// opens it in a new window with the print dialog ready. Shared by the booking
// flow (SeatSelection) and the "My Bookings" section (Profile) so users can
// re-open their digital ticket at any time.
export const generateAndPrintTicket = (bookings = [], { total } = {}) => {
  const legs = (Array.isArray(bookings) ? bookings : [bookings]).filter(Boolean);
  if (legs.length === 0) return;

  const formatDate = (value) => {
    if (!value) return "N/A";
    try {
      return new Date(value).toLocaleDateString();
    } catch (_e) {
      return "N/A";
    }
  };

  const renderSeats = (seatNumbers) =>
    (Array.isArray(seatNumbers) ? seatNumbers : []).join(", ") || "-";

  const renderPassengers = (passengerDetails) => {
    const list = Array.isArray(passengerDetails) ? passengerDetails : [];
    if (list.length === 0) return "<div>-</div>";
    return list
      .map(
        (p) =>
          `<div>${p?.name || "Passenger"} • ${p?.age || "-"} yrs • ${p?.gender || "-"}</div>`
      )
      .join("");
  };

  const firstLeg = legs[0];
  const contactName = firstLeg.contactName || "Traveler";
  const contactEmail = firstLeg.contactEmail || "";
  const contactPhone = firstLeg.contactPhone || "";
  const grandTotal =
    total !== undefined
      ? total
      : legs.reduce((sum, leg) => sum + Number(leg.totalPrice || 0), 0);

  const isLegPending = (leg) =>
    String(leg?.paymentStatus || "").toLowerCase() === "pending";
  const pendingTotal = legs.reduce(
    (sum, leg) => sum + (isLegPending(leg) ? Number(leg.totalPrice || 0) : 0),
    0
  );
  const hasPending = pendingTotal > 0;

  const ticketCards = legs
    .map((leg, index) => {
      const route = leg.schedule?.route
        ? `${leg.schedule.route.from} → ${leg.schedule.route.to}`
        : leg.route || "Bus Journey";
      const busName = leg.schedule?.bus?.busName || "TravelPort Bus";
      const departure = leg.schedule?.departureTime || "N/A";
      const arrival = leg.schedule?.arrivalTime || "N/A";
      const travelDate = formatDate(leg.schedule?.date);
      const legLabel = legs.length > 1 ? (index === 0 ? "Outbound Journey" : "Return Journey") : "Bus Ticket";
      const pending = isLegPending(leg);
      const paymentBadge = pending
        ? `<span class="pay-badge pay-pending">PENDING • Pay on board</span>`
        : `<span class="pay-badge pay-paid">PAID</span>`;

      return `
        <div class="ticket">
          <div class="ticket-header">
            <div>
              <div class="brand">TravelPort Nepal</div>
              <div class="leg-label">${legLabel}</div>
            </div>
            <div class="booking-id">#${leg.id || ""}</div>
          </div>
          <div class="route">${route}</div>
          <div class="grid">
            <div><span>Bus</span><strong>${busName}</strong></div>
            <div><span>Travel Date (Booked For)</span><strong>${travelDate}</strong></div>
            <div><span>Departure</span><strong>${departure}</strong></div>
            <div><span>Arrival</span><strong>${arrival}</strong></div>
            <div><span>Seats</span><strong>${renderSeats(leg.seatNumbers)}</strong></div>
            <div><span>Amount</span><strong>Rs. ${Number(leg.totalPrice || 0).toLocaleString()}</strong></div>
            <div><span>Payment</span><strong>${paymentBadge}</strong></div>
          </div>
          <div class="passengers">
            <span>Passengers</span>
            ${renderPassengers(leg.passengerDetails)}
          </div>
        </div>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>TravelPort Ticket</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #eef4ff; margin: 0; padding: 24px; color: #0f172a; }
        .wrap { max-width: 640px; margin: 0 auto; }
        .ticket { background: #fff; border: 1px solid #dbe6ff; border-radius: 16px; padding: 22px; margin-bottom: 18px; box-shadow: 0 10px 30px -18px rgba(37,99,235,0.4); }
        .ticket-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px dashed #cbd5e1; padding-bottom: 12px; }
        .brand { font-size: 12px; letter-spacing: 1.4px; text-transform: uppercase; color: #2563eb; font-weight: 700; }
        .leg-label { font-size: 18px; font-weight: 800; margin-top: 2px; }
        .booking-id { font-size: 13px; font-weight: 700; color: #64748b; }
        .route { font-size: 22px; font-weight: 900; margin: 14px 0; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; }
        .grid div { display: flex; flex-direction: column; }
        .grid span { font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #94a3b8; }
        .grid strong { font-size: 14px; }
        .passengers { margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 13px; }
        .passengers span { display:block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #94a3b8; margin-bottom: 4px; }
        .summary { background: #0f172a; color: #fff; border-radius: 16px; padding: 18px 22px; display:flex; justify-content: space-between; align-items:center; }
        .summary .total { font-size: 22px; font-weight: 900; }
        .contact { font-size: 13px; color: #475569; margin-top: 10px; text-align:center; }
        @media print { body { background: #fff; padding: 0; } .ticket { box-shadow: none; } .no-print { display: none; } }
        .no-print { text-align:center; margin-top: 18px; }
        .no-print button { background:#2563eb; color:#fff; border:none; padding:12px 24px; border-radius:10px; font-size:14px; font-weight:700; cursor:pointer; }
        .pay-badge { display:inline-block; padding:3px 8px; border-radius:999px; font-size:11px; font-weight:800; letter-spacing:0.4px; }
        .pay-paid { background:#dcfce7; color:#15803d; }
        .pay-pending { background:#fef3c7; color:#b45309; }
        .summary.pending { background:#b45309; }
        .summary .note { font-size:11px; opacity:0.85; font-weight:600; display:block; margin-top:2px; }
      </style>
    </head>
    <body>
      <div class="wrap">
        ${ticketCards}
        <div class="summary${hasPending ? " pending" : ""}">
          <span>
            ${hasPending ? "Amount Due (Pay on board)" : "Total Paid"}
            ${hasPending ? `<span class="note">Total fare Rs. ${Number(grandTotal || 0).toLocaleString()} • please pay the conductor</span>` : ""}
          </span>
          <span class="total">Rs. ${Number(hasPending ? pendingTotal : grandTotal || 0).toLocaleString()}</span>
        </div>
        <div class="contact">${contactName}${contactEmail ? " • " + contactEmail : ""}${contactPhone ? " • " + contactPhone : ""}</div>
        <div class="no-print">
          <button onclick="window.print()">🖨️ Print Ticket</button>
        </div>
      </div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
    </body>
    </html>`;

  const ticketWindow = window.open("", "_blank", "width=720,height=900");
  if (!ticketWindow) {
    return;
  }
  ticketWindow.document.open();
  ticketWindow.document.write(html);
  ticketWindow.document.close();
};

export default generateAndPrintTicket;
