import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { CheckCircle, XCircle, Clock, ArrowRight, Printer } from "lucide-react";
import { bookingsAPI } from "../utils/api";
import { toast } from "react-toastify";

const openPrintableTicket = (booking) => {
  if (!booking) return;
  const formatDate = (value) => {
    if (!value) return "N/A";
    try {
      return new Date(value).toLocaleDateString();
    } catch (_e) {
      return "N/A";
    }
  };
  const seatNumbers = Array.isArray(booking.seatNumbers) ? booking.seatNumbers : [];
  const passengers = Array.isArray(booking.passengerDetails) ? booking.passengerDetails : [];
  const route = booking.schedule?.route
    ? `${booking.schedule.route.from} → ${booking.schedule.route.to}`
    : "Bus Journey";
  const busName = booking.schedule?.bus?.busName || "TravelPort Bus";

  const html = `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>TravelPort Ticket #${booking.id || ""}</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #eef4ff; margin: 0; padding: 24px; color: #0f172a; }
        .wrap { max-width: 640px; margin: 0 auto; }
        .ticket { background: #fff; border: 1px solid #dbe6ff; border-radius: 16px; padding: 22px; box-shadow: 0 10px 30px -18px rgba(37,99,235,0.4); }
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
        @media print { body { background: #fff; padding: 0; } .ticket { box-shadow: none; } .no-print { display: none; } }
        .no-print { text-align:center; margin-top: 18px; }
        .no-print button { background:#2563eb; color:#fff; border:none; padding:12px 24px; border-radius:10px; font-size:14px; font-weight:700; cursor:pointer; }
      </style>
    </head>
    <body>
      <div class="wrap">
        <div class="ticket">
          <div class="ticket-header">
            <div>
              <div class="brand">TravelPort Nepal</div>
              <div class="leg-label">Bus Ticket</div>
            </div>
            <div class="booking-id">#${booking.id || ""}</div>
          </div>
          <div class="route">${route}</div>
          <div class="grid">
            <div><span>Bus</span><strong>${busName}</strong></div>
            <div><span>Travel Date</span><strong>${formatDate(booking.schedule?.date)}</strong></div>
            <div><span>Departure</span><strong>${booking.schedule?.departureTime || "N/A"}</strong></div>
            <div><span>Arrival</span><strong>${booking.schedule?.arrivalTime || "N/A"}</strong></div>
            <div><span>Seats</span><strong>${seatNumbers.join(", ") || "-"}</strong></div>
            <div><span>Amount</span><strong>Rs. ${Number(booking.totalPrice || 0).toLocaleString()}</strong></div>
          </div>
          <div class="passengers">
            <span>Passengers</span>
            ${passengers.map((p) => `<div>${p?.name || "Passenger"} • ${p?.age || "-"} yrs • ${p?.gender || "-"}</div>`).join("") || "<div>-</div>"}
          </div>
        </div>
        <div class="no-print">
          <button onclick="window.print()">🖨️ Print Ticket</button>
        </div>
      </div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
    </body>
    </html>`;

  const ticketWindow = window.open("", "_blank", "width=720,height=900");
  if (!ticketWindow) {
    toast.error("Please allow pop-ups to print your ticket");
    return;
  }
  ticketWindow.document.open();
  ticketWindow.document.write(html);
  ticketWindow.document.close();
};

export default function PaymentReturn() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [ticketLoading, setTicketLoading] = useState(false);

  const status = String(searchParams.get("status") || "pending").toLowerCase();
  const bookingId = searchParams.get("bookingId") || "";
  const provider = searchParams.get("provider") || "ESEWA";
  const reference = searchParams.get("reference") || "";
  const errorMessage = searchParams.get("error") || "";
  const isRoundTrip = searchParams.get("roundTrip") === "1";

  const handleDownloadTicket = async () => {
    if (!bookingId) {
      toast.error("Booking reference is missing");
      return;
    }
    setTicketLoading(true);
    try {
      const res = await bookingsAPI.getById(bookingId);
      if (res.success && res.data) {
        openPrintableTicket(res.data);
      } else {
        toast.error("Could not load your ticket");
      }
    } catch (error) {
      toast.error(error.message || "Could not load your ticket");
    } finally {
      setTicketLoading(false);
    }
  };

  useEffect(() => {
    if (!bookingId) {
      // Missing proper parameters, fallback navigation
      const timer = setTimeout(() => navigate("/"), 5000);
      return () => clearTimeout(timer);
    }
  }, [bookingId, navigate]);

  const renderStatusContent = () => {
    if (status === "success") {
      return (
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Payment Successful!</h2>
          <p className="text-gray-600 mb-6">
            {isRoundTrip
              ? `Your round trip has been confirmed via ${provider}. Both journeys are now booked.`
              : `Your booking has been confirmed via ${provider}.`}
          </p>
          
          <div className="bg-gray-50 rounded-xl p-6 mb-8 text-left border border-gray-100">
            <p className="text-sm text-gray-500 mb-1">Booking ID</p>
            <p className="font-semibold text-gray-900 mb-4">{bookingId}</p>
            
            {reference && (
              <>
                <p className="text-sm text-gray-500 mb-1">Transaction Ref</p>
                <p className="font-semibold text-gray-900">{reference}</p>
              </>
            )}
          </div>

          <button
            onClick={handleDownloadTicket}
            disabled={ticketLoading}
            className={`w-full mb-4 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors ${
              ticketLoading
                ? "bg-emerald-300 text-white cursor-not-allowed"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            <Printer className="w-5 h-5" />
            {ticketLoading ? "Preparing Ticket..." : "🖨️ Download / Print Ticket"}
          </button>
        </div>
      );
    }
    
    if (status === "failed" || status === "failure") {
      return (
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
            <XCircle className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Payment Failed</h2>
          <p className="text-gray-600 mb-6">Unfortunately, your payment via {provider} could not be processed.</p>
          
          <div className="bg-gray-50 rounded-xl p-6 mb-8 text-left border border-gray-100">
            <p className="text-sm text-gray-500 mb-1">Booking ID</p>
            <p className="font-semibold text-gray-900 mb-4">{bookingId || 'N/A'}</p>
            
            {errorMessage && (
              <>
                <p className="text-sm text-gray-500 mb-1">Error</p>
                <p className="font-semibold text-gray-900 text-red-600">{errorMessage}</p>
              </>
            )}
          </div>
        </div>
      );
    }
    
    return (
      <div className="text-center">
        <div className="mx-auto w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mb-6">
          <Clock className="w-10 h-10 text-yellow-600" />
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Payment Pending</h2>
        <p className="text-gray-600 mb-6">Your payment status is still updating.</p>
        
        <div className="bg-gray-50 rounded-xl p-6 mb-8 text-left border border-gray-100">
          <p className="text-sm text-gray-500 mb-1">Booking ID</p>
          <p className="font-semibold text-gray-900">{bookingId}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 py-20 px-6">
      <div className="max-w-md mx-auto">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="p-8">
            {renderStatusContent()}

            <button
              onClick={() => navigate("/profile", { state: { tab: "bookings" } })}
              className="w-full text-white bg-blue-600 hover:bg-blue-700 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
            >
              View My Bookings
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate("/")}
              className="w-full mt-3 text-gray-600 bg-gray-100 hover:bg-gray-200 py-3 rounded-xl font-bold transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
