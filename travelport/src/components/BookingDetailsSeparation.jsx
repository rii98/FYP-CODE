import React from "react";
import { 
  ArrowRight, Calendar, CheckCircle2, MapPin, Route, Wallet, 
  Printer, Compass, ShieldAlert, AlertTriangle, MessageSquare, Info, Star, X
} from "lucide-react";
import { FeatureGuard } from "./FeatureGuard";

export const statusStyles = {
  "pending": "bg-slate-100 text-slate-700 border-slate-200 shadow-sm",
  "under review": "bg-amber-50 text-amber-700 border-amber-200 shadow-sm",
  "negotiation pending": "bg-violet-50 text-violet-700 border-violet-200 shadow-sm",
  "awaiting approval": "bg-sky-50 text-sky-700 border-sky-200 ring-2 ring-sky-100 shadow-sm animate-pulse",
  "awaiting advance payment": "bg-orange-50 text-orange-700 border-orange-200 shadow-sm animate-pulse",
  "awaiting payment": "bg-orange-50 text-orange-700 border-orange-200 shadow-sm animate-pulse",
  "confirmed": "bg-emerald-600 text-white border-emerald-700 font-bold shadow-md",
  "reserved (cash)": "bg-teal-50 text-teal-700 border-teal-200 font-bold shadow-sm",
  "preparing": "bg-blue-50 text-blue-700 border-blue-200 font-semibold shadow-sm",
  "ongoing": "bg-indigo-600 text-white border-indigo-700 font-semibold shadow-md animate-pulse",
  "completed": "bg-slate-900 text-white border-slate-950 shadow-sm",
  "rejected": "bg-red-50 text-red-700 border-red-200 shadow-sm",
  "cancelled": "bg-gray-100 text-gray-500 border-gray-200 italic shadow-sm",
  "cancellation requested": "bg-rose-50 text-rose-700 border-rose-200 ring-2 ring-rose-200 font-bold shadow-sm animate-pulse",
  "refund processing": "bg-yellow-50 text-yellow-700 border-yellow-200 font-semibold shadow-sm animate-pulse",
  "refunded": "bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold shadow-sm"
};

const toDisplayText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    return value.title || value.description || value.name || "";
  }
  return "";
};

/**
 * FixedBookingView
 * Renders ONLY the essential booking info for standard tour packages.
 * Absolutely no negotiation logs, discussions, budgets, or price simulators are present.
 */
export function FixedBookingView({
  trip,
  respondingId,
  handleCancelPackage,
  handleAdvancePayment,
  handlePrintItinerary
}) {
  const statusPath = [
    "request submitted",
    "under review",
    "awaiting advance payment",
    "confirmed"
  ];

  const getTimelineStatus = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "reserved (cash)" || ["preparing", "ongoing", "completed", "cancelled"].includes(s)) {
      return "confirmed";
    }
    if (s === "pending") return "request submitted";
    return s;
  };

  // --- Payment summary (single source of truth for the fixed-package money view) ---
  const status = String(trip.status || "").toLowerCase();
  const isCashReservation = status === "reserved (cash)";
  const isCompleted = status === "completed";
  const isRefunded = status === "refunded";
  const isCancelled = status === "cancelled" || status === "cancellation requested";
  const isPaid =
    trip.paymentStatus === "paid" ||
    ["confirmed", "preparing", "ongoing", "completed"].includes(status);
  const needsPayment =
    !isPaid &&
    !isCashReservation &&
    !isRefunded &&
    !isCancelled &&
    ["pending", "awaiting advance payment", "awaiting payment"].includes(status);
  const totalPrice = Number(trip.totalPrice || 0);
  const advanceAmount = Number(trip.advanceAmount || 0);
  const refundAmount = Number(trip.refundAmount || 0);
  // Once the trip is completed the full balance has been collected.
  const advancePaid = isCompleted
    ? totalPrice
    : isPaid && !isCashReservation
    ? advanceAmount
    : 0;
  const remainingBalance = isCompleted ? 0 : Math.max(totalPrice - advancePaid, 0);
  const paidDate = trip.fullPaymentCollectedAt
    ? new Date(trip.fullPaymentCollectedAt).toLocaleDateString()
    : trip.paymentConfirmedAt
    ? new Date(trip.paymentConfirmedAt).toLocaleDateString()
    : null;
  const paymentMethodLabel =
    trip.paymentMethod === "ESEWA"
      ? "eSewa"
      : trip.paymentMethod === "KHALTI"
      ? "Khalti"
      : trip.paymentMethod === "CASH"
      ? "Cash on Arrival"
      : trip.paymentMethod || "—";
  const paymentStatusLabel = isRefunded
    ? `Refunded${refundAmount ? ` (Rs. ${refundAmount.toLocaleString()})` : ""}`
    : status === "cancellation requested"
    ? "Cancellation Requested"
    : status === "cancelled"
    ? "Cancelled"
    : isCompleted
    ? "Fully Paid"
    : isCashReservation
    ? "Reserved (Pay on arrival)"
    : isPaid
    ? "Paid (Advance)"
    : needsPayment
    ? "Awaiting Payment"
    : "Pending";
  // Tone for the status pill / text.
  const paymentTone = isRefunded || isCompleted || isPaid
    ? "emerald"
    : isCancelled
    ? "rose"
    : isCashReservation
    ? "teal"
    : "orange";

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Essential Grid Overview */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <MapPin className="h-4 w-4 text-blue-600" />
            Destination
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.destination}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Calendar className="h-4 w-4 text-blue-600" />
            Travel Date
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.formattedDate}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Route className="h-4 w-4 text-blue-600" />
            Travelers
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.travelerCount} Person(s)</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Wallet className="h-4 w-4 text-blue-600" />
            Payment Status
          </div>
          <p className={`mt-2 font-bold ${
            paymentTone === "emerald" ? "text-emerald-700"
            : paymentTone === "rose" ? "text-rose-700"
            : paymentTone === "teal" ? "text-teal-700"
            : "text-orange-600"
          }`}>
            {paymentStatusLabel}
          </p>
        </div>
      </div>

      {/* Fixed-package payment summary */}
      <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">Payment Summary</p>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
              paymentTone === "emerald"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : paymentTone === "rose"
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : paymentTone === "teal"
                ? "bg-teal-50 text-teal-700 border border-teal-200"
                : "bg-orange-50 text-orange-700 border border-orange-200"
            }`}
          >
            {paymentStatusLabel}
          </span>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Price</span>
            <span className="text-lg font-extrabold text-slate-900">Rs. {totalPrice.toLocaleString()}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">{isCompleted ? "Total Paid" : "Advance Paid"}</span>
            <span className="text-lg font-extrabold text-emerald-700">Rs. {advancePaid.toLocaleString()}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">{isRefunded ? "Refunded" : "Remaining Balance"}</span>
            <span className={`text-lg font-extrabold ${isRefunded ? "text-emerald-700" : "text-slate-900"}`}>Rs. {(isRefunded ? refundAmount : remainingBalance).toLocaleString()}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Payment Method</span>
            <span className="font-bold text-slate-900">{paymentMethodLabel}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Payment Status</span>
            <span className="font-bold text-slate-900">{paymentStatusLabel}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Paid Date</span>
            <span className="font-bold text-slate-900">{paidDate || (isCashReservation ? "Pay on arrival" : "—")}</span>
          </div>
        </div>

        {/* Pay / retry advance — visible whenever the advance is still owed */}
        {needsPayment && advanceAmount > 0 && (
          <div className="mt-5 rounded-2xl bg-blue-50/60 border border-blue-100 p-5 text-center">
            <p className="text-xs text-blue-700 font-medium">
              {trip.status === "awaiting advance payment"
                ? "Confirm this package by paying the advance now."
                : "Your payment was not completed. You can retry the advance payment to confirm your booking."}
            </p>
            <button
              onClick={() => handleAdvancePayment(trip)}
              disabled={respondingId === trip.id}
              className="mt-3 w-full bg-emerald-600 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-emerald-100 hover:bg-emerald-700 hover:scale-[1.01] transition-all disabled:opacity-70"
            >
              {trip.status === "awaiting advance payment" ? "Pay Advance" : "Retry Advance Payment"}: Rs. {advanceAmount.toLocaleString()}
            </button>
          </div>
        )}
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        
        {/* Left Column: Visual Timeline Progress */}
        <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500 mb-4">Trip Progress Tracker</h4>
          <div className="space-y-3">
            {statusPath.map((status) => {
              const mappedStatus = getTimelineStatus(trip.status);
              const reached = statusPath.indexOf(status) <= statusPath.indexOf(mappedStatus);
              const active = status === mappedStatus;
              
              return (
                <div
                  key={status}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition-all ${
                    active 
                      ? "bg-blue-600 text-white shadow-lg scale-[1.01]" 
                      : "bg-slate-50 border border-slate-100"
                  }`}
                >
                  <CheckCircle2 className={`h-5 w-5 ${active ? "text-white" : reached ? "text-blue-600" : "text-slate-300"}`} />
                  <span className={`text-sm font-semibold capitalize ${active ? "text-white" : "text-slate-600"}`}>
                    {status}
                  </span>
                </div>
              );
            })}
          </div>

        </div>

        {/* Right Column: Packaged Itinerary and Direct Actions */}
        <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">Package Itinerary</p>
              <div className="text-right">
                <span className="text-[10px] uppercase text-slate-400 block font-semibold">Total Price</span>
                <span className="text-xl font-extrabold text-slate-900">
                  Rs. {Number(trip.totalPrice).toLocaleString()}
                </span>
              </div>
            </div>

            {/* List Out Predefined Itinerary */}
            <div className="mt-6 space-y-3">
              {trip.itinerary && trip.itinerary.length > 0 ? (
                trip.itinerary.map((item, idx) => (
                  <div
                    key={`${trip.id}-fixed-itinerary-${idx}`}
                    className="rounded-2xl bg-slate-50 p-4 border border-slate-100 text-sm leading-relaxed text-slate-700 flex gap-3 items-start"
                  >
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700 mt-0.5">
                      {idx + 1}
                    </div>
                    <div>{toDisplayText(item)}</div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-xs text-slate-400 font-medium">Standard package plan will be displayed here shortly.</div>
              )}
            </div>

            {trip.pickupLocation && (
              <div className="mt-4 rounded-xl bg-blue-50/40 p-4 border border-blue-100/50 text-xs text-slate-700 flex gap-2">
                <span className="font-bold text-blue-700 shrink-0">Pickup Point:</span>
                <span>{trip.pickupLocation}</span>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="mt-8 flex flex-wrap gap-3 pt-4 border-t border-slate-100 justify-between items-center">
            <button
              onClick={() => handlePrintItinerary(trip)}
              className="flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-2.5 text-xs transition"
            >
              <Printer className="h-4 w-4" /> Download PDF
            </button>

            {!["cancelled", "completed", "rejected", "cancellation requested", "refund processing", "refunded", "preparing", "ongoing", "at station", "left", "arrived", "delayed"].includes(trip.status.toLowerCase()) && (
              <button
                onClick={() => handleCancelPackage(trip.id)}
                disabled={respondingId === trip.id}
                className="rounded-xl border border-red-200 hover:border-red-300 hover:bg-red-50 text-red-600 font-semibold px-4 py-2.5 text-xs transition"
              >
                Cancel Package Booking
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * CustomBookingView
 * Keeps the existing complex negotiation flow, price simulator, discussion forms, and historical records.
 */
export function CustomBookingView({
  trip,
  respondingId,
  handleProposalResponse,
  handleCancelPackage,
  handleAdvancePayment,
  setDiscussTrip,
  setDiscussForm,
  handlePrintItinerary
}) {
  const statusPath = [
    "request submitted",
    "under review",
    "negotiation sent",
    "plan sent",
    "awaiting advance payment",
    "confirmed"
  ];

  const getTimelineStatus = (status) => {
    const s = String(status || "").toLowerCase();
    if (s === "reserved (cash)" || ["preparing", "ongoing", "completed", "cancelled"].includes(s)) {
      return "confirmed";
    }
    if (s === "accepted by customer") return "awaiting advance payment";
    if (s === "negotiation pending") return "negotiation sent";
    if (s === "awaiting approval") return "plan sent";
    return s;
  };

  const mappedTimelineStatus = getTimelineStatus(trip.status);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Essential Grid Overview */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <MapPin className="h-4 w-4 text-blue-600" />
            Destination
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.destination}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Calendar className="h-4 w-4 text-blue-600" />
            Travel Date
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.formattedDate}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Route className="h-4 w-4 text-blue-600" />
            Transport
          </div>
          <p className="mt-2 font-bold text-slate-900">{trip.transport}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 border border-slate-100">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            <Wallet className="h-4 w-4 text-blue-600" />
            Advance Status
          </div>
          <p className="mt-2 font-bold text-blue-700">
            {["confirmed", "reserved (cash)", "preparing", "ongoing", "completed"].includes(trip.status.toLowerCase())
              ? `Rs. ${Number(trip.advanceAmount || 0).toLocaleString()}`
              : "Pending Negotiation"}
          </p>
        </div>
      </div>

      {/* Custom request brief card */}
      {trip.customPlan && (
        <div className="rounded-3xl border border-emerald-100 bg-emerald-50/30 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Custom Request Preferences</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
            <div className="rounded-xl bg-white p-3 border border-emerald-50"><span className="font-semibold text-slate-500 block mb-0.5">Trip Style</span> {trip.customPlan.travelType || "Flexible"}</div>
            <div className="rounded-xl bg-white p-3 border border-emerald-50"><span className="font-semibold text-slate-500 block mb-0.5">Days</span> {trip.customPlan.travelDays || "Not set"}</div>
            <div className="rounded-xl bg-white p-3 border border-emerald-50"><span className="font-semibold text-slate-500 block mb-0.5">Target Budget</span> Rs. {Number(trip.customPlan.budget || 0).toLocaleString()}</div>
            <div className="rounded-xl bg-white p-3 border border-emerald-50"><span className="font-semibold text-slate-500 block mb-0.5">Suggested Route</span> {trip.customPlan.recommendedPlan || "Standard"}</div>
          </div>
        </div>
      )}

      {/* Grid containing Timeline and Details Panels */}
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        
        {/* Left Column: Negotiation Progression */}
        <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500 mb-4">Negotiation Timeline</p>
          <div className="space-y-3">
            {statusPath.map((status) => {
              const reached = statusPath.indexOf(status) <= statusPath.indexOf(mappedTimelineStatus);
              const active = status === mappedTimelineStatus;
              
              return (
                <div
                  key={status}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition ${
                    active 
                      ? "bg-blue-600 text-white shadow-lg scale-[1.01]" 
                      : "bg-slate-50 border border-slate-100"
                  }`}
                >
                  <CheckCircle2 className={`h-5 w-5 ${active ? "text-white" : reached ? "text-blue-600" : "text-slate-300"}`} />
                  <span className={`text-sm font-semibold capitalize ${active ? "text-white" : "text-slate-600"}`}>
                    {status}
                  </span>
                </div>
              );
            })}
          </div>

          {trip.status === "awaiting advance payment" && (
            <div className="mt-6 p-6 rounded-3xl bg-blue-50 border border-blue-100">
              <span className="text-xs font-bold text-blue-800 uppercase tracking-widest block mb-1">Pay Advance to Confirm</span>
              <p className="text-xs text-blue-600 font-medium">Your customized plan is negotiated! Complete payment to active state.</p>
              <button
                onClick={() => handleAdvancePayment(trip)}
                disabled={respondingId === trip.id}
                className="mt-4 w-full bg-blue-600 text-white font-bold py-4 rounded-2xl shadow-xl shadow-blue-200 hover:bg-blue-700 transition"
              >
                Pay Advance Rs. {Number(trip.advanceAmount).toLocaleString()}
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Custom Plan, proposals, and action forms */}
        <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">Proposed Travel Program</p>
              <div className="text-xl font-extrabold text-slate-900 border-b-4 border-blue-200 pb-1">
                Rs. {Number(trip.totalPrice).toLocaleString()}
              </div>
            </div>

            {/* Proposal boxes */}
            {["negotiation pending", "awaiting approval"].includes(trip.status) && trip.adminProposal ? (
              <div className="mt-5 rounded-[24px] border border-violet-200 bg-violet-50/50 p-5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">
                  {trip.status === "awaiting approval" ? "Final Trip Proposal (Locked)" : "Active Negotiation Offer"}
                </p>
                
                <div className="mt-4 space-y-3 text-xs text-slate-700">
                  <div className="rounded-2xl bg-white p-4 border border-slate-100 space-y-3">
                    <span className="text-[10px] uppercase text-violet-650 block font-bold tracking-wider mb-2">Negotiation Summary vs Original Request</span>
                    <div className="grid grid-cols-2 gap-4 text-xs font-semibold border-t border-slate-100 pt-3">
                      <div>
                        <span className="text-[10px] uppercase text-violet-600 block mb-2 font-bold">Negotiated Proposed Terms</span>
                        <div className="space-y-1.5">
                          <div>Total Price: <strong className="text-blue-700">Rs. {Number(trip.adminProposal.totalPrice || 0).toLocaleString()}</strong></div>
                          <div>Advance Paid: <strong>Rs. {Number(trip.adminProposal.advanceAmount || 0).toLocaleString()}</strong></div>
                          <div>Transport: <strong>{trip.adminProposal.transport || "Not set"}</strong></div>
                          <div>Hotel: <strong>{trip.adminProposal.hotelTier || "Standard"} ({trip.adminProposal.roomType || "Double"})</strong></div>
                          {trip.adminProposal.mealPreference && <div>Meals: <strong>{trip.adminProposal.mealPreference}</strong></div>}
                        </div>
                      </div>
                      <div className="border-l border-slate-200 pl-4">
                        <span className="text-[10px] uppercase text-slate-400 block mb-2 font-bold">Your Original Request</span>
                        <div className="space-y-1.5 text-slate-500 font-medium">
                          <div>Target Budget: <strong>Rs. {Number(trip.customPlan?.budget || trip.budget || 0).toLocaleString()}</strong></div>
                          <div>Pickup: <strong>{trip.pickupLocation || "Not set"}</strong></div>
                          <div>Transport: <strong>{trip.originalRequest?.transport || trip.transport || "Tourist Bus"}</strong></div>
                          <div>Hotel: <strong>{trip.originalRequest?.hotelTier || trip.hotelTier || "Standard"}</strong></div>
                          {trip.originalRequest?.mealPreference && <div>Meals: <strong>{trip.originalRequest?.mealPreference || "Breakfast Only"}</strong></div>}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="rounded-2xl bg-white p-4 border border-slate-100">
                    <span className="font-bold text-slate-800 block mb-3">Proposed Daily Schedule:</span>
                    <div className="space-y-2">
                      {(trip.adminProposal.itinerary || []).map((step, idx) => (
                        <div key={idx} className="flex gap-2 items-start text-xs font-semibold">
                          <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-500 flex-shrink-0" />
                          <span>{toDisplayText(step)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {trip.adminProposal.note && (
                    <div className="rounded-2xl bg-white p-4 italic text-slate-500 border border-slate-100">
                      "{trip.adminProposal.note}"
                    </div>
                  )}
                </div>

                {trip.status === "awaiting approval" && (
                  <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>This proposal is final. Negotiation is now completed. Review and click Accept, or Cancel Booking.</span>
                  </div>
                )}

                {/* Respond Buttons */}
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={respondingId === trip.id}
                    onClick={() => handleProposalResponse(trip.id, "accept")}
                    className="flex-1 rounded-xl bg-blue-600 px-5 py-4 text-xs font-bold text-white shadow-xl shadow-blue-200 hover:bg-blue-700 disabled:opacity-75 transition-all"
                  >
                    Accept & Approve Plan
                  </button>

                  {trip.status === "awaiting approval" ? (
                    <button
                      type="button"
                      disabled={respondingId === trip.id}
                      onClick={() => handleCancelPackage(trip.id)}
                      className="flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-5 py-4 text-xs font-bold shadow-xl shadow-rose-200 disabled:opacity-75 transition-all"
                    >
                      Cancel Booking
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={respondingId === trip.id}
                      onClick={() => {
                        const base = trip.adminProposal || trip;
                        setDiscussTrip(trip);
                        setDiscussForm({
                          activities: (base.activities || []).map(act => typeof act === "string" ? act : act.name),
                          hotelTier: base.hotelTier || "Standard",
                          transport: base.transport || "Tourist Bus",
                          mealPreference: base.mealPreference || "Breakfast Only",
                          roomType: base.roomType || "Double",
                          specialRequests: base.specialRequests || "",
                          pickupLocation: base.pickupLocation || "",
                          budget: base.budget || base.totalPrice,
                          note: ""
                        });
                      }}
                      className="rounded-xl border border-slate-300 bg-white px-5 py-4 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                    >
                      Discuss Modifications
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {(trip.itinerary || []).map((item, idx) => (
                  <div key={`${trip.id}-itinerary-${idx}`} className="rounded-2xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 border border-slate-100">
                    {toDisplayText(item)}
                  </div>
                ))}
                {trip.pickupLocation && (
                  <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-700 border border-slate-100">
                    <span className="font-bold text-blue-600">Pickup Details:</span> {trip.pickupLocation}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 flex justify-between items-center pt-4 border-t border-slate-100">
            <button
              onClick={() => handlePrintItinerary(trip)}
              className="flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-2.5 text-xs transition"
            >
              <Printer className="h-4 w-4" /> PDF Invoice
            </button>

            {!["cancelled", "completed", "rejected", "cancellation requested", "refund processing", "refunded", "awaiting approval", "preparing", "ongoing", "at station", "left", "arrived", "delayed"].includes(trip.status.toLowerCase()) && (
              <button
                onClick={() => handleCancelPackage(trip.id)}
                disabled={respondingId === trip.id}
                className="rounded-xl border border-red-100 text-red-650 hover:bg-red-50 font-bold px-4 py-2.5 text-xs transition"
              >
                Cancel Booking Request
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Chronological Negotiation Logs Section */}
      {Array.isArray(trip.negotiationHistory) && trip.negotiationHistory.length > 0 && (
        <div className="mt-8 rounded-[28px] border border-slate-100 bg-slate-50/50 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 mb-4 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-blue-600" /> Custom Negotiation Timeline Log
          </p>
          
          <div className="space-y-4 relative pl-4 before:absolute before:left-6 before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
            {trip.negotiationHistory.map((round, idx) => {
              const isUser = round.actor === "user";
              const dateStr = round.at ? new Date(round.at).toLocaleString() : "";
              
              return (
                <div key={idx} className="relative flex gap-4 items-start text-xs font-semibold">
                  <div className={`z-10 flex h-6 w-6 items-center justify-center rounded-full shrink-0 border-2 ${
                    isUser ? "bg-emerald-500 border-emerald-500 shadow-sm" : "bg-blue-600 border-blue-600 shadow-sm"
                  }`}>
                    <span className="text-[10px] font-bold text-white uppercase">{round.actor[0]}</span>
                  </div>
                  
                  <div className={`flex-1 p-4 rounded-2xl border transition-all ${
                    isUser ? "bg-emerald-50/20 border-emerald-100" : "bg-blue-50/20 border-blue-100"
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className={`font-bold ${isUser ? "text-emerald-800" : "text-blue-900"}`}>
                        {isUser ? "You (Client)" : "Agent"} &bull; <span className="capitalize">{round.action}</span>
                      </span>
                      <span className="text-slate-400 font-semibold">{dateStr}</span>
                    </div>

                    {round.note && (
                      <p className="text-slate-700 italic bg-white rounded-xl p-3 border border-slate-100 mb-2">
                        "{round.note}"
                      </p>
                    )}

                    {round.proposal && (
                      <div className="space-y-1 bg-white border border-slate-100 rounded-xl p-3 text-slate-600">
                        <div className="font-bold text-slate-800 uppercase tracking-wider text-[9px] mb-1">Proposed Updates:</div>
                        <div>Price: <strong className="text-blue-700">Rs. {Number(round.proposal.totalPrice || 0).toLocaleString()}</strong> (Adv: Rs. {Number(round.proposal.advanceAmount || 0).toLocaleString()})</div>
                        <div>Transport: <strong>{round.proposal.transport}</strong></div>
                        <div>Hotel Tier: <strong>{round.proposal.hotelTier} ({round.proposal.roomType})</strong></div>
                        {round.proposal.mealPreference && <div>Meals: <strong>{round.proposal.mealPreference}</strong></div>}
                        {Array.isArray(round.proposal.activities) && round.proposal.activities.length > 0 && (
                          <div>Activities: <strong>{round.proposal.activities.join(", ")}</strong></div>
                        )}
                      </div>
                    )}

                    {round.updatedFields && (
                      <div className="space-y-1 bg-white border border-slate-100 rounded-xl p-3 text-slate-600">
                        <div className="font-bold text-slate-800 uppercase tracking-wider text-[9px] mb-1">Requested Adjustments:</div>
                        {round.updatedFields.budget !== undefined && <div>Target Budget: <strong className="text-emerald-700">Rs. {Number(round.updatedFields.budget).toLocaleString()}</strong></div>}
                        {round.updatedFields.transport && <div>Transport: <strong>{round.updatedFields.transport}</strong></div>}
                        {round.updatedFields.hotelTier && <div>Hotel Tier: <strong>{round.updatedFields.hotelTier} ({round.updatedFields.roomType || ""})</strong></div>}
                        {round.updatedFields.mealPreference && <div>Meals: <strong>{round.updatedFields.mealPreference}</strong></div>}
                        {Array.isArray(round.updatedFields.activities) && round.updatedFields.activities.length > 0 && (
                          <div>Activities: <strong>{round.updatedFields.activities.join(", ")}</strong></div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Higher-Order Component / Reusable Wrapper toggler component for Booking Details.
 */
export default function BookingDetailsWrapper({ trip, ...props }) {
  return (
    <FeatureGuard
      bookingType={trip.bookingType}
      fixedOnly
      fallback={
        <CustomBookingView trip={trip} {...props} />
      }
    >
      <FixedBookingView trip={trip} {...props} />
    </FeatureGuard>
  );
}
