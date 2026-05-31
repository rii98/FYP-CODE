import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, CheckCircle2, Loader2, Mail, MapPin, Phone, Route, Trash2, UserRound, UsersRound, Wallet } from "lucide-react";
import { toast } from "react-toastify";
import { useLocation, useSearchParams } from "react-router-dom";
import { packageBookingAPI } from "../../utils/api";
import NepalLocationPicker from "../../components/ui/NepalLocationPicker";

const statusStyles = {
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

const bookingTypeStyles = {
  "fixed-package": "bg-sky-50 text-sky-700 border-sky-200",
  "custom-package": "bg-emerald-50 text-emerald-700 border-emerald-200"
};

const getBookingTypeLabel = (trip) => (
  trip.bookingType === "custom-package" ? "Custom Package" : "Fixed Package"
);

const FIXED_PACKAGE_TRANSITIONS = {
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

const isTransitionAllowed = (currentStatus, targetStatus) => {
  const normCurrent = String(currentStatus || '').toLowerCase();
  const normTarget = String(targetStatus || '').toLowerCase();
  if (normCurrent === normTarget) return true;
  const allowed = FIXED_PACKAGE_TRANSITIONS[normCurrent] || [];
  return allowed.includes(normTarget);
};

const formatMoney = (value) => `Rs. ${Number(value || 0).toLocaleString()}`;

const getPaymentSummary = (trip) => {
  const status = String(trip.status || '').toLowerCase();
  const total = Number(trip.totalPrice || 0);
  const advance = Number(trip.advanceAmount || 0);
  const isCompleted = status === 'completed';
  const isCashReservation = status === 'reserved (cash)' || trip.paymentMethod === 'CASH';
  const advancePaid = isCompleted
    ? total
    : trip.paymentStatus === 'paid' || ['confirmed', 'preparing', 'ongoing'].includes(status)
    ? advance
    : 0;
  return {
    total,
    advancePaid,
    remaining: isCompleted ? 0 : Math.max(total - advancePaid, 0),
    method: trip.paymentMethod === 'ESEWA' ? 'eSewa' : trip.paymentMethod === 'KHALTI' ? 'Khalti' : 'Cash on Arrival',
    statusLabel: isCompleted
      ? 'Fully Paid'
      : isCashReservation && advancePaid === 0
      ? 'Reserved - Cash Due'
      : advancePaid > 0
      ? 'Advance Paid'
      : ['awaiting advance payment', 'awaiting payment', 'pending'].includes(status)
      ? 'Awaiting Advance'
      : 'Pending',
    paidDate: trip.fullPaymentCollectedAt || trip.paymentConfirmedAt
  };
};

const getPackageOperations = (trip) => ({
  hotelBooked: Boolean(trip.packageOperations?.hotelBooked),
  transportBooked: Boolean(trip.packageOperations?.transportBooked),
  activitiesBooked: Boolean(trip.packageOperations?.activitiesBooked),
  note: trip.packageOperations?.note || '',
  updatedAt: trip.packageOperations?.updatedAt || null
});

const hasBookableActivities = (trip) => Array.isArray(trip.activities) && trip.activities.length > 0;

const isPreparationReady = (trip) => {
  const ops = getPackageOperations(trip);
  return ops.hotelBooked && ops.transportBooked && (!hasBookableActivities(trip) || ops.activitiesBooked);
};

function PreparationChecklist({ trip, updatingId, runAdminAction }) {
  const ops = getPackageOperations(trip);
  const activitiesRequired = hasBookableActivities(trip);
  const updateOps = (nextOps, note = 'Updated trip preparation checklist.') => {
    runAdminAction(trip.id, {
      action: 'update-operations',
      packageOperations: {
        ...ops,
        ...nextOps
      },
      note
    }, 'Preparation checklist updated');
  };

  const rows = [
    { key: 'hotelBooked', label: 'Hotel stay booked', desc: 'Accommodation is reserved and ready for traveler arrival.' },
    { key: 'transportBooked', label: 'Transportation booked', desc: 'Vehicle/operator assignment is confirmed for the package route.' },
    ...(activitiesRequired
      ? [{ key: 'activitiesBooked', label: 'Activities booked', desc: 'Included activities/tickets/guides are confirmed.' }]
      : [])
  ];

  return (
    <div className="rounded-[28px] border border-blue-100 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">Preparation Checklist</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">Use this during Preparing before starting the live trip.</p>
        </div>
        <button
          type="button"
          disabled={updatingId === trip.id}
          onClick={() => {
            const note = window.prompt('Preparation note', ops.note || '');
            if (note !== null) updateOps({ note }, 'Updated preparation note.');
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
        >
          Add Note
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {rows.map((row) => {
          const checked = Boolean(ops[row.key]);
          return (
            <label key={row.key} className={`rounded-2xl border p-4 transition ${checked ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}>
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={updatingId === trip.id}
                  onChange={(event) => updateOps({ [row.key]: event.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <div className={`text-sm font-extrabold ${checked ? 'text-emerald-800' : 'text-slate-800'}`}>{row.label}</div>
                  <div className="mt-1 text-xs font-medium leading-5 text-slate-500">{row.desc}</div>
                </div>
              </div>
            </label>
          );
        })}
      </div>

      {ops.note ? (
        <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Preparation note</span>
          <div className="mt-1">{ops.note}</div>
        </div>
      ) : null}

      {!isPreparationReady(trip) ? (
        <p className="mt-4 text-xs font-semibold text-orange-600">Complete required preparation items before starting the trip.</p>
      ) : (
        <p className="mt-4 text-xs font-semibold text-emerald-700">Preparation is ready. You can start the trip when the traveler begins Day 1.</p>
      )}
    </div>
  );
}

const toDraft = (trip) => ({
  travelDate: trip.travelDate || "",
  transport: trip.transport || "",
  hotelTier: trip.hotelTier || "",
  roomType: trip.roomType || "",
  activities: Array.isArray(trip.activities) ? trip.activities.join(", ") : "",
  mealPreference: trip.mealPreference || "Breakfast Only",
  budget: String(trip.budget || ""),
  totalPrice: String(trip.totalPrice || ""),
  advanceAmount: String(trip.advanceAmount || ""),
  pickupLocation: trip.pickupLocation || "",
  specialRequests: trip.specialRequests || "",
  itineraryText: Array.isArray(trip.itinerary) 
    ? trip.itinerary.map(item => typeof item === 'string' ? item : `${item.title}: ${item.description}`).join("\n") 
    : "",
  note: ""
});

export default function AdminPackageTrips() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const targetBookingId = searchParams.get("bookingId");
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [updatingId, setUpdatingId] = useState(null);
  const [drafts, setDrafts] = useState({});

  const loadTrips = async ({ showSpinner = false } = {}) => {
    if (showSpinner) setLoading(true);
    try {
      const response = await packageBookingAPI.getAllForAdmin();
      if (response.success) {
        const nextTrips = response.data || [];
        setTrips(nextTrips);
        setDrafts(Object.fromEntries(nextTrips.map((trip) => [trip.id, toDraft(trip)])));
      } else {
        toast.error(response.message || "Failed to load package trips");
      }
    } catch (_error) {
      toast.error("Unable to load package trips");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (targetBookingId) {
      setFilterStatus("all");
    }
  }, [targetBookingId]);

  // Scroll to the deep-linked booking only once (when arriving via a notification),
  // NOT every time `trips` updates — otherwise a status change would re-scroll/jump.
  const scrolledToRef = useRef(null);
  useEffect(() => {
    if (!targetBookingId || trips.length === 0) return;
    if (scrolledToRef.current === targetBookingId) return;
    const timer = setTimeout(() => {
      const element = document.getElementById(`booking-card-package-${targetBookingId.toUpperCase()}`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        scrolledToRef.current = targetBookingId;
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [targetBookingId, trips, filterStatus]);

  useEffect(() => {
    scrolledToRef.current = null;
    loadTrips({ showSpinner: trips.length === 0 });
  }, [targetBookingId, location.state?.refreshAt]);

  const filteredTrips = useMemo(() => {
    return trips
      .filter((trip) => {
        if (filterStatus === "all") return true;
        const status = String(trip.status || '').toLowerCase();
        if (filterStatus === "pending") {
          return ["pending", "under review"].includes(status);
        }
        if (filterStatus === "negotiation_pending") {
          return ["negotiation pending", "accepted by customer", "awaiting approval"].includes(status);
        }
        if (filterStatus === "confirmed") {
          return ["confirmed", "reserved (cash)", "awaiting payment", "awaiting advance payment"].includes(status);
        }
        return status === filterStatus.toLowerCase();
      })
      .map((trip) => ({
        ...trip,
        formattedDate: trip.travelDate ? new Date(trip.travelDate).toLocaleDateString() : "Pending date",
        createdLabel: trip.createdAt ? new Date(trip.createdAt).toLocaleDateString() : ""
      }));
  }, [filterStatus, trips]);

  const updateDraft = (tripId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [tripId]: {
        ...(prev[tripId] || {}),
        [field]: value
      }
    }));
  };

  const applyTripUpdate = (updatedTrip) => {
    setTrips((prev) => prev.map((trip) => (trip.id === updatedTrip.id ? updatedTrip : trip)));
    setDrafts((prev) => ({
      ...prev,
      [updatedTrip.id]: toDraft(updatedTrip)
    }));
  };

  const runAdminAction = async (tripId, payload, successMessage) => {
    if ((payload.action === "negotiate" || payload.action === "send-plan") && Number(payload.advanceAmount || 0) <= 0) {
      toast.error("Advance payment cannot be Rs. 0. Please specify a valid advance amount.");
      return;
    }
    const scrollY = window.scrollY;
    try {
      setUpdatingId(tripId);
      const response = await packageBookingAPI.adminAction(tripId, payload);
      if (response.success) {
        applyTripUpdate(response.data);
        toast.success(successMessage);
        // Keep the admin where they were instead of jumping to the top.
        requestAnimationFrame(() => window.scrollTo({ top: scrollY }));
      } else {
        toast.error(response.message || "Failed to update package trip");
      }
    } catch (_error) {
      toast.error("Unable to update package trip");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleApprovePackageRefund = async (tripId) => {
    if (!window.confirm("Approve this cancellation request? If a refund applies it will be processed at the same time.")) return;

    const scrollY = window.scrollY;
    try {
      setUpdatingId(tripId);
      const response = await packageBookingAPI.approveRefund(tripId);
      if (response.success) {
        applyTripUpdate(response.data);
        toast.success("Cancellation approved successfully!");
        requestAnimationFrame(() => window.scrollTo({ top: scrollY }));
      } else {
        toast.error(response.message || "Failed to approve cancellation");
      }
    } catch (_error) {
      toast.error("Unable to approve cancellation");
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteTrip = async (tripId) => {
    const confirmed = window.confirm("Delete this package booking request? This cannot be undone.");
    if (!confirmed) {
      return;
    }

    try {
      setUpdatingId(tripId);
      const response = await packageBookingAPI.deleteByAdmin(tripId);
      if (response.success) {
        setTrips((prev) => prev.filter((trip) => trip.id !== tripId));
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[tripId];
          return next;
        });
        toast.success("Package request deleted");
      } else {
        toast.error(response.message || "Failed to delete package trip");
      }
    } catch (_error) {
      toast.error("Unable to delete package trip");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleProgressTrip = async (tripId, day, isAuto, status) => {
    const scrollY = window.scrollY;
    try {
      setUpdatingId(tripId);
      const response = await packageBookingAPI.progressTrip(tripId, {
        currentDay: day,
        autoProgressDay: isAuto,
        status: status
      });
      if (response.success) {
        applyTripUpdate(response.data);
        toast.success("Trip itinerary progress updated successfully!");
        requestAnimationFrame(() => window.scrollTo({ top: scrollY }));
      } else {
        toast.error(response.message || "Failed to update trip progress");
      }
    } catch (_error) {
      toast.error("Unable to update trip progress");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-blue-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-700">Trip Approvals</p>
            <h3 className="mt-2 text-3xl font-extrabold text-slate-900">Package booking requests</h3>
            <p className="mt-2 max-w-2xl text-slate-500">
              Confirm or cancel fixed package bookings and manage trip progress. Custom trip requests can additionally be negotiated before approval.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["all", "pending", "negotiation_pending", "confirmed", "preparing", "ongoing", "completed", "cancelled", "cancellation requested"].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  filterStatus === status ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700"
                }`}
              >
                {status.replaceAll("_", " ")}
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="rounded-[28px] border border-blue-100 bg-white p-12 text-center shadow-sm">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-blue-600" />
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="rounded-[28px] border border-blue-100 bg-white p-12 text-center shadow-sm">
          <h3 className="text-2xl font-extrabold text-slate-900">No package trips found</h3>
          <p className="mt-3 text-slate-500">There are no requests matching the selected status.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredTrips.map((trip) => {
            const draft = drafts[trip.id] || toDraft(trip);
            const activeProposal = trip.adminProposal || null;
            const paymentSummary = getPaymentSummary(trip);

            const isHighlighted = targetBookingId && trip.bookingId?.toLowerCase() === targetBookingId.toLowerCase();
            return (
              <div
                key={trip.id}
                id={`booking-card-package-${trip.bookingId}`}
                className={`rounded-[32px] border transition-all duration-500 p-6 ${
                  isHighlighted
                    ? "border-blue-500 ring-4 ring-blue-500/50 shadow-xl scale-[1.01]"
                    : "border-blue-100 bg-white shadow-sm"
                }`}
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">{trip.bookingId}</span>
                      <span className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${bookingTypeStyles[trip.bookingType] || bookingTypeStyles["fixed-package"]}`}>{getBookingTypeLabel(trip)}</span>
                      <span className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${statusStyles[trip.status] || statusStyles.pending}`}>{trip.status.replaceAll("_", " ")}</span>
                      {trip.refundStatus === 'Refund Pending' && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 animate-pulse font-extrabold">Refund Pending</span>
                      )}
                      {trip.refundStatus === 'Refunded' && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 font-extrabold">Refunded</span>
                      )}
                    </div>
                    <h2 className="mt-4 text-3xl font-extrabold text-slate-900">{trip.displayTitle || trip.packageTitle}</h2>
                    <p className="mt-2 text-sm text-slate-500">Submitted on {trip.createdLabel}</p>
                  </div>

                  <div className="flex flex-wrap items-start gap-3">
                    <div className="rounded-[28px] bg-slate-950 px-5 py-4 text-white">
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-300">Current Price</div>
                      <div className="mt-2 text-2xl font-extrabold">Rs. {Number(trip.totalPrice || 0).toLocaleString()}</div>
                    </div>
                    {trip.refundStatus === 'Refund Pending' && (
                      <div className="rounded-[28px] bg-rose-50 border border-rose-100 px-5 py-4 text-slate-900">
                        <div className="text-xs uppercase tracking-[0.18em] text-rose-700 font-extrabold">Refund Pending</div>
                        <div className="mt-2 text-2xl font-extrabold text-rose-600">Rs. {Number(trip.refundAmount || 0).toLocaleString()}</div>
                        <div className="text-[10px] text-slate-500 font-bold mt-1">({trip.refundPercent}% of Advance Fee)</div>
                      </div>
                    )}
                    {trip.refundStatus === 'Refunded' && (
                      <div className="rounded-[28px] bg-emerald-50 border border-emerald-100 px-5 py-4 text-slate-900">
                        <div className="text-xs uppercase tracking-[0.18em] text-emerald-700 font-extrabold">Refunded</div>
                        <div className="mt-2 text-2xl font-extrabold text-emerald-600">Rs. {Number(trip.refundAmount || 0).toLocaleString()}</div>
                      </div>
                    )}
                    {trip.refundStatus === 'Refund Pending' && (
                      <button
                        type="button"
                        disabled={updatingId === trip.id}
                        onClick={() => handleApprovePackageRefund(trip.id)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-70"
                      >
                        Approve Cancellation &amp; Refund
                      </button>
                    )}
                    {trip.status === 'cancellation requested' && trip.refundStatus !== 'Refund Pending' && (
                      <button
                        type="button"
                        disabled={updatingId === trip.id}
                        onClick={() => handleApprovePackageRefund(trip.id)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-rose-700 disabled:opacity-70"
                      >
                        Approve Cancellation
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={updatingId === trip.id}
                      onClick={() => deleteTrip(trip.id)}
                      className="inline-flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 disabled:opacity-70"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Request
                    </button>
                  </div>
                </div>

                {trip.bookingType === "fixed-package" ? (
                  <div className="mt-6 space-y-6">
                    {/* Fixed Package Details Grid */}
                    <div className="grid gap-6 md:grid-cols-2">
                      {/* Column 1: Traveler Details */}
                      <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-5 space-y-4">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Traveler Information</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="rounded-2xl bg-white p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Booked By</span>
                            <span className="font-bold text-slate-900">{trip.travelerName || "Unknown"}</span>
                          </div>
                          <div className="rounded-2xl bg-white p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Travelers Count</span>
                            <span className="font-bold text-slate-900">{trip.travelerCount} Person(s)</span>
                          </div>
                          <div className="rounded-2xl bg-white p-4 col-span-2">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Email</span>
                            <span className="font-bold text-slate-900 break-all">{trip.travelerEmail || "Not provided"}</span>
                          </div>
                          <div className="rounded-2xl bg-white p-4 col-span-2">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Phone</span>
                            <span className="font-bold text-slate-900">{trip.travelerPhone || "Not provided"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Column 2: Booking Details */}
                      <div className="rounded-[28px] border border-slate-200 bg-white p-5 space-y-4">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Trip & Booking Specifications</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Destination</span>
                            <span className="font-bold text-slate-900">{trip.destination}</span>
                          </div>
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Travel Date</span>
                            <span className="font-bold text-slate-900">{trip.formattedDate}</span>
                          </div>
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Transport</span>
                            <span className="font-bold text-slate-900">{trip.transport || "Standard transport included"}</span>
                          </div>
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Hotel Preference</span>
                            <span className="font-bold text-slate-900">{trip.hotelTier || "Standard hotel included"} {trip.roomType ? `(${trip.roomType})` : ""}</span>
                          </div>
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Payment Method</span>
                            <span className="font-bold text-slate-900">{paymentSummary.method}</span>
                          </div>
                          <div className="rounded-2xl bg-slate-50 p-4">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Payment Status</span>
                            <span className={`font-bold ${paymentSummary.advancePaid > 0 || trip.status === 'completed' ? 'text-emerald-700' : 'text-blue-700'}`}>
                              {paymentSummary.statusLabel}
                            </span>
                          </div>
                          {trip.pickupLocation && (
                            <div className="rounded-2xl bg-slate-50 p-4 col-span-2">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Pickup Location</span>
                              <span className="font-bold text-slate-900">{trip.pickupLocation}</span>
                            </div>
                          )}
                          {trip.specialRequests && (
                            <div className="rounded-2xl bg-slate-50 p-4 col-span-2">
                              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Special Requests</span>
                              <span className="font-bold text-slate-900">{trip.specialRequests}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-4">
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Package</span>
                        <div className="mt-2 text-2xl font-extrabold text-slate-900">{formatMoney(paymentSummary.total)}</div>
                      </div>
                      <div className="rounded-[24px] border border-emerald-100 bg-emerald-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Advance Paid</span>
                        <div className="mt-2 text-2xl font-extrabold text-emerald-700">{formatMoney(paymentSummary.advancePaid)}</div>
                      </div>
                      <div className="rounded-[24px] border border-orange-100 bg-orange-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Cash Balance Left</span>
                        <div className="mt-2 text-2xl font-extrabold text-orange-700">{formatMoney(paymentSummary.remaining)}</div>
                      </div>
                      <div className="rounded-[24px] border border-blue-100 bg-blue-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Paid Date</span>
                        <div className="mt-2 text-sm font-extrabold text-blue-900">
                          {paymentSummary.paidDate ? new Date(paymentSummary.paidDate).toLocaleString() : paymentSummary.statusLabel}
                        </div>
                      </div>
                    </div>

                    {/* Activities & Itinerary */}
                    <div className="grid gap-6 md:grid-cols-3">
                      {/* Activities */}
                      <div className="rounded-[28px] border border-slate-200 bg-white p-5 space-y-4">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">🎯 Included Activities</p>
                        <div className="flex flex-wrap gap-2">
                          {Array.isArray(trip.activities) && trip.activities.length > 0 ? (
                            trip.activities.map((act, idx) => (
                              <span key={idx} className="rounded-full bg-blue-50 border border-blue-100 px-3 py-1.5 text-xs font-bold text-blue-700">
                                {act}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-500 italic text-sm">No special activities specified</span>
                          )}
                        </div>
                      </div>

                      {/* Itinerary */}
                      <div className="rounded-[28px] border border-slate-200 bg-white p-5 space-y-4 md:col-span-2">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">📅 Day-wise Itinerary</p>
                        <div className="grid gap-3 sm:grid-cols-2 max-h-[300px] overflow-y-auto pr-2">
                          {Array.isArray(trip.itinerary) && trip.itinerary.length > 0 ? (
                            trip.itinerary.map((item, idx) => {
                              const title = typeof item === 'string' ? `Day ${idx + 1}` : item.title || `Day ${idx + 1}`;
                              const desc = typeof item === 'string' ? item : item.description || '';
                              return (
                                <div key={idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                  <span className="font-bold text-blue-700 text-xs uppercase block mb-1">{title}</span>
                                  <span className="text-sm text-slate-700 block leading-relaxed">{desc}</span>
                                </div>
                              );
                            })
                          ) : (
                            <span className="text-slate-500 italic text-sm col-span-2">No itinerary schedule defined</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Admin Operations Console for Fixed Package */}
                    <div className="rounded-[28px] border border-blue-100 bg-slate-50 p-6 space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                          <h4 className="text-sm font-bold uppercase tracking-[0.18em] text-slate-700">Fixed Package Controls</h4>
                          <p className="text-xs text-slate-400 mt-1">Manage status transitions directly. Operations are strictly isolated from custom package logic.</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-bold text-slate-500">Select Status:</span>
                          <select 
                            value={trip.status.toLowerCase()} 
                            onChange={(e) => runAdminAction(trip.id, { action: "set-status", status: e.target.value }, `Trip status updated to ${e.target.value}`)}
                            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-blue-500"
                          >
                            {!['pending', 'confirmed', 'preparing', 'ongoing', 'completed', 'cancelled'].includes(trip.status.toLowerCase()) && (
                              <option value={trip.status.toLowerCase()}>{trip.status.replaceAll("_", " ")}</option>
                            )}
                            <option value="pending" disabled={!isTransitionAllowed(trip.status, "pending")}>Pending</option>
                            <option value="confirmed" disabled={!isTransitionAllowed(trip.status, "confirmed")}>Confirmed</option>
                            <option value="preparing" disabled={!isTransitionAllowed(trip.status, "preparing")}>Preparing</option>
                            <option value="ongoing" disabled={!isTransitionAllowed(trip.status, "ongoing")}>Ongoing</option>
                            <option value="completed" disabled={!isTransitionAllowed(trip.status, "completed")}>Completed</option>
                            <option value="cancelled" disabled={!isTransitionAllowed(trip.status, "cancelled")}>Cancelled</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                        {['confirmed', 'preparing', 'ongoing', 'completed'].includes(trip.status.toLowerCase()) ? (
                          <button
                            type="button"
                            disabled
                            className="rounded-2xl bg-emerald-100 text-emerald-800 border border-emerald-250 px-5 py-3 text-sm font-bold cursor-not-allowed transition duration-200"
                          >
                            ✓ Booking Confirmed
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingId === trip.id || !isTransitionAllowed(trip.status.toLowerCase(), 'confirmed')}
                            onClick={() => runAdminAction(trip.id, { action: "set-status", status: "confirmed" }, "Booking confirmed successfully!")}
                            className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/10 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
                          >
                            Confirm Booking
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={updatingId === trip.id || !isTransitionAllowed(trip.status.toLowerCase(), 'cancelled')}
                          onClick={() => runAdminAction(trip.id, { action: "set-status", status: "cancelled" }, "Booking cancelled successfully!")}
                          className="rounded-2xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/10 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
                        >
                          Cancel Booking
                        </button>

                        {/* Move a confirmed booking into "preparing" (book hotels/transport).
                            This does NOT start the day-by-day journey. */}
                        {isTransitionAllowed(trip.status.toLowerCase(), 'preparing') && (
                          <button
                            type="button"
                            disabled={updatingId === trip.id}
                            onClick={() => runAdminAction(trip.id, { action: "set-status", status: "preparing" }, "Trip moved to Preparing. The customer has been notified.")}
                            className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/10 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
                          >
                            Move to Preparing
                          </button>
                        )}

                        {/* Explicit manual start — begins Day 1 of the journey. */}
                        {isTransitionAllowed(trip.status.toLowerCase(), 'ongoing') && (
                          <button
                            type="button"
                            disabled={updatingId === trip.id || !isPreparationReady(trip)}
                            onClick={() => runAdminAction(trip.id, { action: "set-status", status: "ongoing" }, "Trip started! Day 1 is now active.")}
                            className="rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/10 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
                          >
                            Start Trip (Day 1)
                          </button>
                        )}

                        {trip.status.toLowerCase() === 'completed' ? (
                          <button
                            type="button"
                            disabled
                            className="rounded-2xl bg-slate-200 text-slate-700 px-5 py-3 text-sm font-bold cursor-not-allowed transition duration-200"
                          >
                            ✓ Booking Completed
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingId === trip.id || !isTransitionAllowed(trip.status.toLowerCase(), 'completed')}
                            onClick={() => runAdminAction(trip.id, { action: "set-status", status: "completed" }, "Booking completed successfully!")}
                            className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-slate-950 disabled:opacity-50 disabled:cursor-not-allowed transition duration-200"
                          >
                            Mark Completed
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={updatingId === trip.id}
                          onClick={() => deleteTrip(trip.id)}
                          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 transition duration-200 ml-auto"
                        >
                          Delete Request
                        </button>
                      </div>

                      {trip.status.toLowerCase() === 'preparing' && (
                        <PreparationChecklist
                          trip={trip}
                          updatingId={updatingId}
                          runAdminAction={runAdminAction}
                        />
                      )}

                      {/* Itinerary tracking controls (if active/preparing/ongoing) */}
                      {['ongoing', 'at station', 'left', 'arrived', 'delayed'].includes(trip.status.toLowerCase()) && (
                        <div className="border-t border-slate-200 pt-6">
                          <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 mb-4">Itinerary Tracking Controls</h4>
                          <div className="grid gap-6 md:grid-cols-2">
                            <div className="flex items-center gap-4">
                              <span className="text-sm font-medium text-slate-700">Current Trip Day:</span>
                              <select
                                value={trip.currentDay || 1}
                                onChange={(e) => handleProgressTrip(trip.id, Number(e.target.value), !!trip.autoProgressDay, trip.status)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:border-blue-500"
                              >
                                {Array.from({ length: Array.isArray(trip.itinerary) ? trip.itinerary.length : 4 }, (_, i) => i + 1).map((day) => (
                                  <option key={day} value={day}>Day {day}</option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-3">
                              <input
                                id={`fixed-auto-progress-${trip.id}`}
                                type="checkbox"
                                checked={!!trip.autoProgressDay}
                                onChange={(e) => handleProgressTrip(trip.id, trip.currentDay || 1, e.target.checked, trip.status)}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                              />
                              <label htmlFor={`fixed-auto-progress-${trip.id}`} className="text-sm font-semibold text-slate-700 cursor-pointer select-none">
                                Enable Auto-Progress Days (moves to next day daily)
                              </label>
                            </div>
                          </div>

                          <div className="mt-4 p-4 rounded-xl bg-white border border-slate-100">
                            <div className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-2">Active Day Highlight</div>
                            <div className="text-sm text-slate-800 leading-relaxed font-bold">
                              {Array.isArray(trip.itinerary) && trip.itinerary[Number(trip.currentDay || 1) - 1] 
                                ? (typeof trip.itinerary[Number(trip.currentDay || 1) - 1] === 'string' 
                                   ? trip.itinerary[Number(trip.currentDay || 1) - 1] 
                                   : `${trip.itinerary[Number(trip.currentDay || 1) - 1].title || `Day ${trip.currentDay}`}: ${trip.itinerary[Number(trip.currentDay || 1) - 1].description || ''}`)
                                : "Itinerary day not found"
                              }
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-2xl bg-blue-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600"><UserRound className="h-4 w-4" />Booked By</div>
                        <p className="mt-2 font-bold text-slate-900">{trip.travelerName || "Unknown traveler"}</p>
                      </div>
                      <div className="rounded-2xl bg-blue-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600"><Mail className="h-4 w-4" />Email</div>
                        <p className="mt-2 break-words font-bold text-slate-900">{trip.travelerEmail || "Not provided"}</p>
                      </div>
                      <div className="rounded-2xl bg-blue-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600"><Phone className="h-4 w-4" />Phone</div>
                        <p className="mt-2 font-bold text-slate-900">{trip.travelerPhone || "Not provided"}</p>
                      </div>
                      <div className="rounded-2xl bg-blue-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600"><UsersRound className="h-4 w-4" />Travelers</div>
                        <p className="mt-2 font-bold text-slate-900">{trip.travelerCount}</p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><MapPin className="h-4 w-4 text-blue-600" />Destination</div><p className="mt-2 font-bold text-slate-900">{trip.destination}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Calendar className="h-4 w-4 text-blue-600" />Travel Date</div><p className="mt-2 font-bold text-slate-900">{trip.formattedDate}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Route className="h-4 w-4 text-blue-600" />Transport</div><p className="mt-2 font-bold text-slate-900">{trip.transport}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Wallet className="h-4 w-4 text-blue-600" />Payment</div><p className="mt-2 font-bold text-slate-900">{paymentSummary.method}</p></div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-4">
                      <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Package</span>
                        <div className="mt-2 text-xl font-extrabold text-slate-900">{formatMoney(paymentSummary.total)}</div>
                      </div>
                      <div className="rounded-[24px] border border-emerald-100 bg-emerald-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Advance Paid</span>
                        <div className="mt-2 text-xl font-extrabold text-emerald-700">{formatMoney(paymentSummary.advancePaid)}</div>
                      </div>
                      <div className="rounded-[24px] border border-orange-100 bg-orange-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Cash Balance Left</span>
                        <div className="mt-2 text-xl font-extrabold text-orange-700">{formatMoney(paymentSummary.remaining)}</div>
                      </div>
                      <div className="rounded-[24px] border border-blue-100 bg-blue-50 p-5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Payment Status</span>
                        <div className="mt-2 text-sm font-extrabold text-blue-900">{paymentSummary.statusLabel}</div>
                      </div>
                    </div>

                    {trip.bookingType === "custom-package" && trip.customPlan ? (
                      <div className="mt-6 rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">Traveler Custom Brief</p>
                        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-sm text-slate-700">
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Trip Style:</span> {trip.customPlan.travelType || "Flexible"}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Days:</span> {trip.customPlan.travelDays || "Not set"}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Budget:</span> Rs. {Number(trip.customPlan.budget || 0).toLocaleString()}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Suggested Plan:</span> {trip.customPlan.recommendedPlan || "Not set"}</div>
                        </div>
                      </div>
                    ) : null}

                    {activeProposal && ['negotiation pending', 'awaiting approval'].includes(trip.status.toLowerCase()) ? (
                      <div className="mt-6 rounded-[28px] border border-violet-200 bg-violet-50 p-5">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-700">Pending Offer Sent To User</p>
                        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-2xl bg-white p-4 text-sm text-slate-700"><span className="font-semibold">Date:</span> {activeProposal.travelDate || "Not set"}</div>
                          <div className="rounded-2xl bg-white p-4 text-sm text-slate-700"><span className="font-semibold">Transport:</span> {activeProposal.transport || "Not set"}</div>
                          <div className="rounded-2xl bg-white p-4 text-sm text-slate-700"><span className="font-semibold">Hotel:</span> {activeProposal.hotelTier || "Not set"} / {activeProposal.roomType || "Not set"}</div>
                          <div className="rounded-2xl bg-white p-4 text-sm text-slate-700"><span className="font-semibold">Price:</span> Rs. {Number(activeProposal.totalPrice || 0).toLocaleString()}</div>
                        </div>
                        {activeProposal.note ? (
                          <div className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-700"><span className="font-semibold">Note:</span> {activeProposal.note}</div>
                        ) : null}
                      </div>
                    ) : null}

                    {['awaiting advance payment', 'awaiting payment'].includes(trip.status.toLowerCase()) && (
                      <div className="mt-6 rounded-[28px] border-2 border-orange-200 bg-orange-50 p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <div className="flex-1">
                            <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-orange-700">⏳ Awaiting Advance Payment from Traveler</p>
                            <p className="mt-2 text-sm text-orange-600">
                              The traveler has accepted the plan. They must pay the advance amount of <strong>Rs. {Number(trip.advanceAmount || 0).toLocaleString()}</strong> via eSewa to confirm the booking.
                              Once payment is received, the status will automatically update to <strong>Confirmed</strong>.
                            </p>
                          </div>
                          <div className="rounded-2xl bg-white border border-orange-200 px-5 py-4 text-center min-w-[140px]">
                            <div className="text-xs uppercase tracking-[0.14em] text-orange-500 font-semibold">Advance Due</div>
                            <div className="mt-1 text-2xl font-extrabold text-orange-700">Rs. {Number(trip.advanceAmount || 0).toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {trip.status.toLowerCase() === 'awaiting approval' && (
                      <div className="mt-6 rounded-[28px] border-2 border-sky-200 bg-sky-50 p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <div className="flex-1">
                            <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-sky-700">⏳ Awaiting Traveler Approval</p>
                            <p className="mt-2 text-sm text-sky-600">
                              The final plan has been sent to the traveler. We are currently awaiting their response (Acceptance or Cancellation).
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {!['confirmed', 'reserved (cash)', 'preparing', 'ongoing', 'at station', 'left', 'arrived', 'delayed', 'completed', 'cancelled', 'rejected', 'accepted by customer', 'advance payment pending', 'awaiting advance payment', 'awaiting payment', 'awaiting approval'].includes(trip.status.toLowerCase()) && (
                      <div className="mt-6 space-y-6">
                        <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
                          <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-5">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Prepare Trip Plan & Negotiation</p>
                              <button 
                                onClick={() => runAdminAction(trip.id, { action: "review" }, "Status changed to Under Review")}
                                className="text-xs font-bold text-blue-600 hover:underline"
                              >
                                Mark as Under Review
                              </button>
                            </div>
                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Travel Date</label>
                                <input type="date" value={draft.travelDate} onChange={(event) => updateDraft(trip.id, "travelDate", event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Transport</label>
                                <input value={draft.transport} onChange={(event) => updateDraft(trip.id, "transport", event.target.value)} placeholder="Transport" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Hotel Tier</label>
                                <input value={draft.hotelTier} onChange={(event) => updateDraft(trip.id, "hotelTier", event.target.value)} placeholder="Hotel tier" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Room Type</label>
                                <input value={draft.roomType} onChange={(event) => updateDraft(trip.id, "roomType", event.target.value)} placeholder="Room type" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>
                              
                              {/* Meal Preference Selector */}
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Meal Preference</label>
                                <select 
                                  value={draft.mealPreference} 
                                  onChange={(event) => updateDraft(trip.id, "mealPreference", event.target.value)} 
                                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm outline-none focus:border-blue-500"
                                >
                                  <option value="Breakfast Only">Breakfast Only</option>
                                  <option value="Half Board">Half Board</option>
                                  <option value="Full Board">Full Board</option>
                                </select>
                              </div>

                              {/* Budget field */}
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Target Budget (Rs.)</label>
                                <input type="number" value={draft.budget} onChange={(event) => updateDraft(trip.id, "budget", event.target.value)} placeholder="Budget" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>

                              {/* Comma-separated activities */}
                              <div className="md:col-span-2 space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Activities (comma-separated list)</label>
                                <input value={draft.activities} onChange={(event) => updateDraft(trip.id, "activities", event.target.value)} placeholder="ATV Ride, Horse Riding, Campfire, Temple Tour..." className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Final Price (Rs)</label>
                                <input value={draft.totalPrice} onChange={(event) => updateDraft(trip.id, "totalPrice", event.target.value)} placeholder="Total price" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none" />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1 text-blue-600 font-extrabold">Advance Amount (Rs)</label>
                                <input value={draft.advanceAmount} onChange={(event) => updateDraft(trip.id, "advanceAmount", event.target.value)} placeholder="Advance req." className="w-full rounded-2xl border-2 border-blue-100 bg-white px-4 py-3 text-sm outline-none font-bold text-blue-700 placeholder:text-blue-200" />
                              </div>
                              <div className="md:col-span-2">
                                <NepalLocationPicker
                                  compact
                                  value={draft.pickupLocation}
                                  onChange={(nextValue) => updateDraft(trip.id, "pickupLocation", nextValue)}
                                />
                              </div>
                              <textarea rows="3" value={draft.specialRequests} onChange={(event) => updateDraft(trip.id, "specialRequests", event.target.value)} placeholder="Special requests" className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none md:col-span-2" />
                              <div className="md:col-span-2 space-y-2">
                                <label className="text-[10px] font-bold uppercase text-slate-400 px-1">Day-wise Itinerary (One per line)</label>
                                <textarea rows="5" value={draft.itineraryText} onChange={(event) => updateDraft(trip.id, "itineraryText", event.target.value)} placeholder="Day 1: Arrival...&#10;Day 2: Sightseeing..." className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none lg:text-base leading-7" />
                              </div>
                              <textarea rows="2" value={draft.note} onChange={(event) => updateDraft(trip.id, "note", event.target.value)} placeholder="Message to traveler" className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none md:col-span-2" />
                            </div>

                            <div className="mt-5 flex flex-wrap gap-3">
                              <button
                                type="button"
                                disabled={updatingId === trip.id}
                                onClick={() => runAdminAction(trip.id, { 
                                  action: "negotiate",
                                  travelDate: draft.travelDate,
                                  transport: draft.transport,
                                  hotelTier: draft.hotelTier,
                                  roomType: draft.roomType,
                                  mealPreference: draft.mealPreference,
                                  budget: Number(draft.budget || 0),
                                  activities: draft.activities ? draft.activities.split(",").map(a => a.trim()).filter(Boolean) : [],
                                  totalPrice: Number(draft.totalPrice || 0),
                                  advanceAmount: Number(draft.advanceAmount || 0),
                                  pickupLocation: draft.pickupLocation,
                                  specialRequests: draft.specialRequests,
                                  itinerary: draft.itineraryText.split("\n").map((item) => item.trim()).filter(Boolean),
                                  note: draft.note
                                }, "Negotiation sent")}
                                className="rounded-2xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-violet-700 disabled:opacity-70"
                              >
                                Send Negotiation
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === trip.id}
                                onClick={() => runAdminAction(trip.id, {
                                  action: "send-plan",
                                  travelDate: draft.travelDate,
                                  transport: draft.transport,
                                  hotelTier: draft.hotelTier,
                                  roomType: draft.roomType,
                                  mealPreference: draft.mealPreference,
                                  budget: Number(draft.budget || 0),
                                  activities: draft.activities ? draft.activities.split(",").map(a => a.trim()).filter(Boolean) : [],
                                  totalPrice: Number(draft.totalPrice || 0),
                                  advanceAmount: Number(draft.advanceAmount || 0),
                                  pickupLocation: draft.pickupLocation,
                                  specialRequests: draft.specialRequests,
                                  itinerary: draft.itineraryText.split("\n").map((item) => item.trim()).filter(Boolean),
                                  note: draft.note
                                }, "Final plan sent to traveler")}
                                className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-blue-700 disabled:opacity-70"
                              >
                                Send Final Plan
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === trip.id}
                                onClick={() => runAdminAction(trip.id, { action: "approve", note: draft.note }, "Trip approved")}
                                className="rounded-2xl border border-emerald-600 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-70"
                              >
                                Approve Directly
                              </button>
                            </div>
                          </div>

                          {/* Request Details displaying ALL user customizations */}
                          <div className="rounded-[28px] border border-slate-200 bg-white p-5 space-y-4">
                            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Request Customization Details</p>
                            
                            {/* Selected Activities */}
                            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                              <span className="font-bold block text-slate-900 mb-2">🎯 Selected Activities</span>
                              {Array.isArray(trip.activities) && trip.activities.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                  {trip.activities.map((act, idx) => (
                                    <span key={idx} className="rounded-full bg-violet-100 border border-violet-200 px-3 py-1 text-xs font-bold text-violet-700">
                                      {act}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-500 italic">None selected</span>
                              )}
                            </div>

                            {/* Preferences Details */}
                            <div className="grid grid-cols-2 gap-3 text-xs leading-6 text-slate-700">
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Hotel Preference</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.hotelTier || "Standard"} ({trip.roomType || "Double"})</span>
                              </div>
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Transport Preference</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.transport || "None"}</span>
                              </div>
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Meal Preference</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.mealPreference || "Breakfast Only"}</span>
                              </div>
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Target Budget</span>
                                <span className="font-bold text-blue-700 mt-1 block">Rs. {Number(trip.budget || 0).toLocaleString()}</span>
                              </div>
                            </div>

                            {/* Dates & Travelers */}
                            <div className="grid grid-cols-2 gap-3 text-xs leading-6 text-slate-700">
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Traveler Count</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.travelerCount} Person(s)</span>
                              </div>
                              <div className="rounded-2xl bg-slate-50 p-4">
                                <span className="font-semibold block text-slate-400">Travel Date</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.formattedDate}</span>
                              </div>
                            </div>

                            {/* Pickup and Special Notes */}
                            {trip.pickupLocation && (
                              <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-700">
                                <span className="font-semibold block text-slate-400">Pickup Location</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.pickupLocation}</span>
                              </div>
                            )}
                            {trip.specialRequests && (
                              <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-700">
                                <span className="font-semibold block text-slate-400">Special Requests</span>
                                <span className="font-bold text-slate-800 mt-1 block">{trip.specialRequests}</span>
                              </div>
                            )}
                            {trip.customNotes && (
                              <div className="rounded-2xl bg-blue-50/30 border border-blue-100 p-4 text-xs text-slate-700">
                                <span className="font-semibold block text-blue-600">Custom Notes from User</span>
                                <span className="font-semibold text-slate-800 mt-1 block">{trip.customNotes}</span>
                              </div>
                            )}

                            {/* Immutable original snapshot of the first customization request */}
                            {trip.originalRequest && (
                              <div className="rounded-2xl bg-amber-50/50 border border-amber-100 p-4 text-xs text-slate-700">
                                <span className="font-bold block text-amber-800 mb-2">Immutable Original Request Snapshot</span>
                                <div className="space-y-1 text-[11px]">
                                  <div><span className="font-semibold">Transport:</span> {trip.originalRequest.transport}</div>
                                  <div><span className="font-semibold">Hotel Tier:</span> {trip.originalRequest.hotelTier} ({trip.originalRequest.roomType})</div>
                                  {trip.originalRequest.mealPreference && <div><span className="font-semibold">Meals:</span> {trip.originalRequest.mealPreference}</div>}
                                  <div><span className="font-semibold">Budget:</span> Rs. {Number(trip.originalRequest.budget || 0).toLocaleString()}</div>
                                  <div><span className="font-semibold">Total Price:</span> Rs. {Number(trip.originalRequest.totalPrice || 0).toLocaleString()}</div>
                                  <div><span className="font-semibold">Activities:</span> {Array.isArray(trip.originalRequest.activities) ? trip.originalRequest.activities.join(", ") : "None"}</div>
                                </div>
                              </div>
                            )}

                            {trip.userResponse ? (
                              <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-700 border border-slate-200">
                                <span className="font-semibold block text-slate-400">Latest User Response</span>
                                <span className="font-bold text-slate-800 mt-1 block capitalize">{trip.userResponse.action}</span>
                                {trip.userResponse.note && <span className="text-slate-500 italic mt-1 block">"{trip.userResponse.note}"</span>}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        {/* Chronological Negotiation History Panel */}
                        {Array.isArray(trip.negotiationHistory) && trip.negotiationHistory.length > 0 && (
                          <div className="rounded-[28px] border border-slate-200 bg-white p-5">
                            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 mb-4">💬 Negotiation History Log</p>
                            <div className="space-y-4 relative pl-4 before:absolute before:left-6 before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                              {trip.negotiationHistory.map((round, idx) => {
                                const isUser = round.actor === 'user';
                                const dateStr = round.at ? new Date(round.at).toLocaleString() : '';
                                
                                return (
                                  <div key={idx} className="relative flex gap-4 items-start">
                                    <div className={`z-10 flex h-6 w-6 items-center justify-center rounded-full shrink-0 border-2 ${
                                      isUser ? "bg-emerald-500 border-emerald-500" : "bg-blue-600 border-blue-600"
                                    }`}>
                                      <span className="text-[10px] font-bold text-white uppercase">{round.actor[0]}</span>
                                    </div>
                                    <div className={`flex-1 p-4 rounded-2xl border text-sm ${
                                      isUser ? "bg-emerald-50/40 border-emerald-100" : "bg-blue-50/40 border-blue-100"
                                    }`}>
                                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                        <span className={`font-bold ${isUser ? "text-emerald-800" : "text-blue-900"}`}>
                                          {isUser ? "Traveler (User)" : "Agent (Admin)"} &bull; <span className="capitalize">{round.action}</span>
                                        </span>
                                        <span className="text-slate-400 text-xs font-semibold">{dateStr}</span>
                                      </div>

                                      {round.note && (
                                        <p className="text-slate-700 italic bg-white/70 rounded-xl p-3 border border-slate-100 font-semibold mb-2">
                                          "{round.note}"
                                        </p>
                                      )}

                                      {round.proposal && (
                                        <div className="text-xs space-y-1 bg-white/50 border border-slate-100 rounded-xl p-3 text-slate-600">
                                          <div className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1">Proposed Updates:</div>
                                          <div>Price: <strong className="text-blue-700">Rs. {Number(round.proposal.totalPrice || 0).toLocaleString()}</strong> (Advance: Rs. {Number(round.proposal.advanceAmount || 0).toLocaleString()})</div>
                                          <div>Transport: <strong>{round.proposal.transport}</strong></div>
                                          <div>Hotel Tier: <strong>{round.proposal.hotelTier} ({round.proposal.roomType})</strong></div>
                                          {round.proposal.mealPreference && <div>Meals: <strong>{round.proposal.mealPreference}</strong></div>}
                                          {Array.isArray(round.proposal.activities) && round.proposal.activities.length > 0 && (
                                            <div>Activities: <strong>{round.proposal.activities.join(", ")}</strong></div>
                                          )}
                                        </div>
                                      )}

                                      {round.updatedFields && (
                                        <div className="text-xs space-y-1 bg-white/50 border border-slate-100 rounded-xl p-3 text-slate-600">
                                          <div className="font-bold text-slate-800 uppercase tracking-wider text-[10px] mb-1">Requested Adjustments:</div>
                                          {round.updatedFields.budget !== undefined && <div>Target Budget: <strong className="text-emerald-700">Rs. {Number(round.updatedFields.budget).toLocaleString()}</strong></div>}
                                          {round.updatedFields.transport && <div>Transport: <strong>{round.updatedFields.transport}</strong></div>}
                                          {round.updatedFields.hotelTier && <div>Hotel Tier: <strong>{round.updatedFields.hotelTier} ({round.updatedFields.roomType || ''})</strong></div>}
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
                    )}

                    {['confirmed', 'reserved (cash)', 'preparing', 'ongoing', 'at station', 'left', 'arrived', 'delayed', 'completed'].includes(trip.status.toLowerCase()) && (
                      <div className="mt-6 rounded-[28px] border border-slate-200 bg-slate-50 p-6 space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div>
                            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Trip Execution Stage</h4>
                            <p className="text-xs text-slate-400 mt-1">Manually update the status of this journey to track its progress.</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-medium text-slate-500">Select Status:</span>
                            <select 
                              value={trip.status.toLowerCase()} 
                              onChange={(e) => runAdminAction(trip.id, { action: "set-status", status: e.target.value }, `Trip status updated to ${e.target.value}`)}
                              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-blue-500"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="reserved (cash)">Reserved (Cash)</option>
                              <option value="preparing">Preparing</option>
                              <option value="ongoing" disabled={trip.status.toLowerCase() === 'preparing' && !isPreparationReady(trip)}>Ongoing</option>
                              <option value="at station">At Station</option>
                              <option value="left">Left</option>
                              <option value="arrived">Arrived</option>
                              <option value="delayed">Delayed</option>
                              <option value="completed">Completed</option>
                            </select>
                          </div>
                        </div>

                        {trip.status.toLowerCase() === 'preparing' && (
                          <PreparationChecklist
                            trip={trip}
                            updatingId={updatingId}
                            runAdminAction={runAdminAction}
                          />
                        )}

                        {['ongoing', 'at station', 'left', 'arrived', 'delayed'].includes(trip.status.toLowerCase()) && (
                          <div className="border-t border-slate-200 pt-6">
                            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500 mb-4">Itinerary Tracking Controls</h4>
                            <div className="grid gap-6 md:grid-cols-2">
                              <div className="flex items-center gap-4">
                                <span className="text-sm font-medium text-slate-700">Current Trip Day:</span>
                                <select
                                  value={trip.currentDay || 1}
                                  onChange={(e) => handleProgressTrip(trip.id, Number(e.target.value), !!trip.autoProgressDay, trip.status)}
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:border-blue-500"
                                >
                                  {Array.from({ length: Array.isArray(trip.itinerary) ? trip.itinerary.length : 4 }, (_, i) => i + 1).map((day) => (
                                    <option key={day} value={day}>Day {day}</option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex items-center gap-3">
                                <input
                                  id={`auto-progress-${trip.id}`}
                                  type="checkbox"
                                  checked={!!trip.autoProgressDay}
                                  onChange={(e) => handleProgressTrip(trip.id, trip.currentDay || 1, e.target.checked, trip.status)}
                                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                                />
                                <label htmlFor={`auto-progress-${trip.id}`} className="text-sm font-semibold text-slate-700 cursor-pointer select-none">
                                  Enable Auto-Progress Days (moves to next day daily)
                                </label>
                              </div>
                            </div>

                            <div className="mt-4 p-4 rounded-xl bg-white border border-slate-100">
                              <div className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-2">Active Day Highlight</div>
                              <div className="text-sm text-slate-800 leading-relaxed font-bold">
                                {Array.isArray(trip.itinerary) && trip.itinerary[Number(trip.currentDay || 1) - 1] 
                                  ? (typeof trip.itinerary[Number(trip.currentDay || 1) - 1] === 'string' 
                                     ? trip.itinerary[Number(trip.currentDay || 1) - 1] 
                                     : `${trip.itinerary[Number(trip.currentDay || 1) - 1].title || `Day ${trip.currentDay}`}: ${trip.itinerary[Number(trip.currentDay || 1) - 1].description || ''}`)
                                  : "Itinerary day not found"
                                }
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
