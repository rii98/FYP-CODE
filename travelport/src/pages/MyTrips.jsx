import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Calendar, CheckCircle2, Clock3, Loader2, MapPin, Route, Wallet, X, Printer, Compass, ShieldAlert, AlertTriangle, MessageSquare, Info, ShieldCheck, Check, Star } from "lucide-react";
import { packageBookingAPI } from "../utils/api";
import { toast } from "react-toastify";
import ReviewModal from "../components/ReviewModal";
import BookingDetailsWrapper from "../components/BookingDetailsSeparation";

const toDisplayText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    return value.title || value.description || value.name || "";
  }
  return "";
};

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
  "refunded": "bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold shadow-sm",
  "at station": "bg-blue-50 text-blue-700 border-blue-200 font-semibold shadow-sm",
  "left": "bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold shadow-sm",
  "arrived": "bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold shadow-sm",
  "delayed": "bg-rose-50 text-rose-700 border-rose-200 font-semibold shadow-sm"
};

const bookingTypeStyles = {
  "fixed-package": "bg-sky-50 text-sky-700 border-sky-200",
  "custom-package": "bg-emerald-50 text-emerald-700 border-emerald-200"
};

const getBookingTypeLabel = (trip) => (
  trip.bookingType === "custom-package" ? "Custom Package" : "Fixed Package"
);

// Money-state label for a package booking. Reflects refunds and completion so
// users never see a stale "Pending" on a refunded/completed trip.
const getPackagePaidLabel = (trip) => {
  const status = String(trip.status || "").toLowerCase();
  const total = Number(trip.totalPrice || 0);
  const advance = Number(trip.advanceAmount || 0);
  const refund = Number(trip.refundAmount || 0);
  if (status === "completed") return `Rs. ${total.toLocaleString()} (Fully Paid)`;
  if (status === "refunded") return refund ? `Refunded Rs. ${refund.toLocaleString()}` : "Refunded";
  if (status === "cancelled") return "Cancelled";
  if (status === "cancellation requested") {
    return trip.refundStatus === "Refund Pending"
      ? `Refund pending (Rs. ${refund.toLocaleString()})`
      : "Cancellation pending";
  }
  if (trip.paymentStatus === "paid" || ["confirmed", "preparing", "ongoing", "at station", "left", "arrived", "delayed"].includes(status)) {
    return `Rs. ${advance.toLocaleString()}`;
  }
  if (status === "reserved (cash)") return "Pay in cash";
  return "Pending";
};

const getPackageBalanceLabel = (trip) => {
  const status = String(trip.status || "").toLowerCase();
  const total = Number(trip.totalPrice || 0);
  const advance = Number(trip.advanceAmount || 0);
  const paid = status === "completed"
    ? total
    : trip.paymentStatus === "paid" || ["confirmed", "preparing", "ongoing", "at station", "left", "arrived", "delayed"].includes(status)
    ? advance
    : 0;
  if (status === "cancelled" || status === "refunded") return "Rs. 0";
  return `Rs. ${Math.max(total - paid, 0).toLocaleString()}`;
};

const transportOptions = [
  { value: "Tourist Bus", price: 2000, desc: "Affordable intercity comfort" },
  { value: "Sofa Bus", price: 3500, desc: "More legroom and upgraded seats" },
  { value: "Private Jeep", price: 6500, desc: "Flexible route with private pickup" },
  { value: "Private Car", price: 5000, desc: "Comfortable private transfer" }
];

const hotelOptions = [
  { tier: "Standard", price: 0, desc: "3-star stay" },
  { tier: "Deluxe", price: 2500, desc: "4-star upgrade" },
  { tier: "Luxury", price: 5000, desc: "5-star premium stay" }
];

const mealOptions = [
  { value: "Breakfast Only", price: 0, desc: "Continental breakfast included" },
  { value: "Half Board", price: 1500, desc: "Breakfast & Dinner included (+ Rs. 1,500/day)" },
  { value: "Full Board", price: 3000, desc: "Breakfast, Lunch & Dinner included (+ Rs. 3,000/day)" }
];

const activityCatalog = {
  Lumbini: [
    { name: "Temple Tour", price: 1200 },
    { name: "Meditation Session", price: 900 },
    { name: "Monastery Visit", price: 1000 }
  ],
  Pokhara: [
    { name: "Paragliding", price: 4500 },
    { name: "Boating", price: 1000 },
    { name: "Zipline", price: 2800 }
  ],
  Chitwan: [
    { name: "Jungle Safari", price: 3200 },
    { name: "Elephant Breeding Center", price: 900 },
    { name: "Canoe Ride", price: 1100 }
  ],
  Kathmandu: [
    { name: "Pashupatinath Temple Tour", price: 1500 },
    { name: "Swayambhunath Stupa Visit", price: 1000 },
    { name: "Boudhanath Stupa Walk", price: 800 },
    { name: "Durbar Square Heritage Walk", price: 1200 }
  ]
};

const premiumActivities = [
  { name: "ATV Ride", price: 5000 },
  { name: "Horse Riding", price: 3000 },
  { name: "Campfire", price: 2000 }
];

const calculateSimulatedPrice = (trip, form) => {
  const travelers = Number(trip.travelerCount || 1);
  const durationDays = (trip.itinerary && trip.itinerary.length) || 4;
  
  const chosenTransport = transportOptions.find(t => t.value === form.transport) || transportOptions[0];
  const chosenHotel = hotelOptions.find(h => h.tier === form.hotelTier) || hotelOptions[0];
  const chosenMeal = mealOptions.find(m => m.value === form.mealPreference) || mealOptions[0];
  
  const destKey = Object.keys(activityCatalog).find(
    key => key.toLowerCase() === String(trip.destination || "").trim().toLowerCase()
  ) || "Pokhara";

  const allActivitiesList = [
    ...(activityCatalog[destKey] || activityCatalog["Pokhara"]),
    ...premiumActivities
  ];
  
  const chosenActivitiesPrice = (form.activities || []).reduce((sum, name) => {
    const act = allActivitiesList.find(a => a.name === name);
    return sum + (act ? act.price : 0);
  }, 0);

  const orig = trip.originalRequest || {};
  const origTransport = transportOptions.find(t => t.value === orig.transport) || transportOptions[0];
  const origHotel = hotelOptions.find(h => h.tier === orig.hotelTier) || hotelOptions[0];
  const origMeal = mealOptions.find(m => m.value === orig.mealPreference) || mealOptions[0];
  const origActivitiesPrice = (orig.activities || []).reduce((sum, act) => {
    const name = typeof act === 'string' ? act : act.name;
    const item = allActivitiesList.find(a => a.name === name);
    return sum + (item ? item.price : 0);
  }, 0);
  
  const origTotalPrice = Number(orig.totalPrice || trip.totalPrice || 0);
  const basePackageCost = Math.max(
    0,
    origTotalPrice -
    (origTransport.price * travelers) -
    origHotel.price -
    (origActivitiesPrice * travelers) -
    (origMeal.price * travelers * durationDays)
  );

  const simulatedTransportPrice = chosenTransport.price * travelers;
  const simulatedHotelPrice = chosenHotel.price;
  const simulatedMealPrice = chosenMeal.price * travelers * durationDays;
  const simulatedActivitiesPrice = chosenActivitiesPrice * travelers;

  return basePackageCost + simulatedTransportPrice + simulatedHotelPrice + simulatedMealPrice + simulatedActivitiesPrice;
};

export default function MyTrips() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const targetBookingId = searchParams.get("bookingId");
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState(null);
  const [activeTab, setActiveTab] = useState("requests");
  const [selectedTripDetails, setSelectedTripDetails] = useState(null);
  const [discussTrip, setDiscussTrip] = useState(null);

  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewSubmitLoading, setReviewSubmitLoading] = useState(false);

  const handleOpenReviewModal = () => {
    setIsReviewModalOpen(true);
  };

  const handleReviewSubmit = async ({ rating, reviewText }) => {
    if (!selectedTripDetails) return;
    setReviewSubmitLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('https://fyp-code-backend.onrender.com/api/reviews/package', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          bookingId: selectedTripDetails.id,
          rating,
          reviewText
        })
      });

      const data = await res.json();
      if (data.success) {
        toast.success(data.message || 'Review submitted successfully!');
        setIsReviewModalOpen(false);
        
        // Fetch fresh list and update detailed view
        const updatedResponse = await packageBookingAPI.getMyTrips();
        if (updatedResponse.success) {
          setTrips(updatedResponse.data || []);
          const updatedTrip = updatedResponse.data?.find(t => t.id === selectedTripDetails.id);
          if (updatedTrip) {
            setSelectedTripDetails(updatedTrip);
          }
        }
      } else {
        toast.error(data.message || 'Failed to submit review');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error submitting review');
    } finally {
      setReviewSubmitLoading(false);
    }
  };
  const [discussForm, setDiscussForm] = useState({
    activities: [],
    hotelTier: "Standard",
    transport: "Tourist Bus",
    mealPreference: "Breakfast Only",
    roomType: "Double",
    specialRequests: "",
    pickupLocation: "",
    budget: 0,
    note: ""
  });

  const base = discussTrip ? (discussTrip.adminProposal || discussTrip) : null;
  const orig = discussTrip ? (discussTrip.originalRequest || {}) : null;
  const simulatedTotal = discussTrip ? calculateSimulatedPrice(discussTrip, discussForm) : 0;
  
  const destKey = discussTrip ? (Object.keys(activityCatalog).find(
    key => key.toLowerCase() === String(discussTrip.destination || "").trim().toLowerCase()
  ) || "Pokhara") : "Pokhara";

  const destActivities = discussTrip ? [
    ...(activityCatalog[destKey] || activityCatalog["Pokhara"]),
    ...premiumActivities
  ] : [];

  const isSubmitting = discussTrip ? (respondingId === discussTrip.id) : false;

  useEffect(() => {
    fetchTrips();
  }, [targetBookingId, location.state?.refreshAt]);

  useEffect(() => {
    if (targetBookingId && trips.length > 0) {
      const matchedTrip = trips.find(t => String(t.bookingId || '').toLowerCase() === targetBookingId.toLowerCase());
      if (matchedTrip) {
        const isRequest = ['pending', 'under review', 'negotiation pending', 'accepted by customer', 'awaiting approval', 'awaiting advance payment', 'awaiting payment'].includes(matchedTrip.status.toLowerCase());
        
        setActiveTab(isRequest ? "requests" : "trips");
        
        if (!isRequest) {
          // Auto-open detailed overlay for trip bookings
          setSelectedTripDetails(matchedTrip);
        }

        // Small timeout to allow DOM to render and tab to switch
        const timer = setTimeout(() => {
          const element = document.getElementById(`booking-card-package-${targetBookingId.toUpperCase()}`);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, [targetBookingId, trips]);

  const fetchTrips = async () => {
    try {
      const response = await packageBookingAPI.getMyTrips();
      if (response.success) {
        const nextTrips = response.data || [];
        setTrips(nextTrips);
        setSelectedTripDetails((current) => {
          if (!current) return current;
          return nextTrips.find((trip) => trip.id === current.id) || current;
        });
      }
    } catch (error) {
      setTrips([]);
    } finally {
      setLoading(false);
    }
  };

  const handleProposalResponse = async (tripId, action) => {
    try {
      setRespondingId(tripId);
      const response = await packageBookingAPI.respondToProposal(tripId, { action });
      if (response.success) {
        setTrips((prev) => prev.map((trip) => (trip.id === tripId ? response.data : trip)));
        toast.success(action === "accept" ? "Plan accepted! Please pay the advance amount below to confirm your trip." : "Response sent back to travel team.");
      } else {
        toast.error(response.message || "Unable to update trip");
      }
    } catch (_error) {
      toast.error("Unable to update trip");
    } finally {
      setRespondingId(null);
    }
  };

  const handleSubmitDiscussion = async (e) => {
    e.preventDefault();
    if (!discussTrip) return;
    
    const base = discussTrip.adminProposal || discussTrip;
    const updatedFields = {};
    
    if (discussForm.hotelTier !== base.hotelTier) updatedFields.hotelTier = discussForm.hotelTier;
    if (discussForm.transport !== base.transport) updatedFields.transport = discussForm.transport;
    if (discussForm.mealPreference !== base.mealPreference) updatedFields.mealPreference = discussForm.mealPreference;
    if (discussForm.roomType !== base.roomType) updatedFields.roomType = discussForm.roomType;
    if (discussForm.pickupLocation !== base.pickupLocation) updatedFields.pickupLocation = discussForm.pickupLocation;
    if (discussForm.specialRequests !== base.specialRequests) updatedFields.specialRequests = discussForm.specialRequests;
    if (Number(discussForm.budget) !== Number(base.budget || base.totalPrice)) updatedFields.budget = Number(discussForm.budget);
    
    const baseActivities = (base.activities || []).map(act => typeof act === 'string' ? act : act.name);
    const activitiesChanged = 
      baseActivities.length !== discussForm.activities.length ||
      !baseActivities.every(act => discussForm.activities.includes(act)) ||
      !discussForm.activities.every(act => baseActivities.includes(act));
      
    if (activitiesChanged) {
      updatedFields.activities = discussForm.activities;
    }

    if (Object.keys(updatedFields).length === 0) {
      toast.warning("No changes detected. Please modify at least one preference (transport, hotel, activities, etc.) before submitting.");
      return;
    }
    
    try {
      setRespondingId(discussTrip.id);
      const response = await packageBookingAPI.respondToProposal(discussTrip.id, {
        action: "discuss",
        note: discussForm.note,
        updatedFields
      });
      
      if (response.success) {
        toast.success("Your modifications and notes have been sent to the travel team!");
        setDiscussTrip(null);
        fetchTrips();
      } else {
        toast.error(response.message || "Failed to submit changes");
      }
    } catch (error) {
      toast.error("Failed to submit changes");
    } finally {
      setRespondingId(null);
    }
  };

  const handleCancelPackage = async (tripId) => {
    if (!window.confirm('Are you sure you want to cancel this package trip? This action cannot be undone.')) {
      return;
    }

    try {
      setRespondingId(tripId);
      const token = localStorage.getItem('token');
      const res = await fetch(`https://fyp-code-backend.onrender.com/api/contact/package-booking/${tripId}/cancel`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await res.json();
      if (data.success) {
        toast.success('Package trip booking cancelled successfully');
        fetchTrips();
        navigate('/packages');
      } else {
        toast.error(data.message || 'Failed to cancel package trip');
      }
    } catch (error) {
      console.error('Package cancellation error:', error);
      toast.error('An error occurred while cancelling');
    } finally {
      setRespondingId(null);
    }
  };

  const handleAdvancePayment = async (trip) => {
    try {
      setRespondingId(trip.id);
      const response = await packageBookingAPI.initiatePayment(trip.id);
      
      if (response.success) {
        const paymentPayload = response.data;
        if (paymentPayload?.paymentMethod === 'KHALTI' && paymentPayload?.paymentUrl) {
          toast.success("Redirecting to Khalti for advance payment.");
          window.location.href = paymentPayload.paymentUrl;
          return;
        } else if (paymentPayload?.formData) {
          const form = document.createElement("form");
          form.method = "POST";
          form.action = paymentPayload.formAction;

          Object.entries(paymentPayload.formData).forEach(([key, value]) => {
            const input = document.createElement("input");
            input.type = "hidden";
            input.name = key;
            input.value = value;
            form.appendChild(input);
          });

          document.body.appendChild(form);
          form.submit();
          return;
        }
      }
      toast.error("Unable to initiate payment. Please try again.");
    } catch (error) {
      toast.error(error.message || "Something went wrong during payment.");
    } finally {
      setRespondingId(null);
    }
  };

  const items = useMemo(() => {
    return trips.map((trip) => ({
      ...trip,
      formattedDate: trip.travelDate ? new Date(trip.travelDate).toLocaleDateString() : "Pending date",
      createdLabel: trip.createdAt ? new Date(trip.createdAt).toLocaleDateString() : ""
    }));
  }, [trips]);

  const statusPath = [
    "request submitted",
    "under review",
    "negotiation sent",
    "plan sent",
    "awaiting advance payment",
    "confirmed"
  ];

  const getTimelineStatus = (status) => {
    const s = String(status || '').toLowerCase();
    if (s === 'reserved (cash)' || ['at station', 'left', 'arrived', 'delayed', 'completed'].includes(s)) {
      return 'confirmed';
    }
    if (s === 'accepted by customer') return 'awaiting advance payment';
    if (s === 'negotiation pending') return 'negotiation sent';
    if (s === 'awaiting approval') return 'plan sent';
    return s;
  };

  const handlePrintItinerary = (trip) => {
    const printWindow = window.open("", "_blank");
    const itineraryHtml = (trip.itinerary || []).map((day, idx) => {
      const title = typeof day === 'string' ? day : day.title;
      const desc = typeof day === 'string' ? '' : day.description;
      return `
        <div style="margin-bottom: 20px; border-left: 3px solid #2563eb; padding-left: 15px;">
          <h3 style="margin: 0; color: #1e293b; font-size: 16px;">${title}</h3>
          ${desc ? `<p style="margin: 5px 0 0 0; color: #475569; font-size: 14px; line-height: 1.6;">${desc}</p>` : ""}
        </div>
      `;
    }).join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>TravelPort Nepal - Trip Itinerary #${trip.bookingId}</title>
          <style>
            body { font-family: 'Inter', system-ui, sans-serif; color: #1e293b; padding: 40px; }
            .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 28px; font-weight: 800; color: #0f172a; }
            .meta { font-size: 14px; color: #64748b; margin-top: 5px; }
            .section { margin-bottom: 30px; }
            .section-title { font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 5px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; }
            .grid-item { background: #f8fafc; padding: 15px; border-radius: 12px; border: 1px solid #f1f5f9; }
            .grid-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 5px; }
            .grid-value { font-size: 15px; font-weight: 600; color: #0f172a; }
            .footer { margin-top: 50px; font-size: 12px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">TravelPort Nepal</div>
              <div class="meta">Official Trip Itinerary & Booking Voucher</div>
            </div>
            <div style="text-align: right;">
              <span style="background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 6px 16px; border-radius: 9999px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;">
                ${trip.status}
              </span>
            </div>
          </div>

          <div class="grid">
            <div class="grid-item">
              <div class="grid-label">Booking Reference</div>
              <div class="grid-value">#${trip.bookingId}</div>
            </div>
            <div class="grid-item">
              <div class="grid-label">Package Name</div>
              <div class="grid-value">${trip.displayTitle || trip.packageTitle}</div>
            </div>
            <div class="grid-item">
              <div class="grid-label">Destination</div>
              <div class="grid-value">${trip.destination}</div>
            </div>
            <div class="grid-item">
              <div class="grid-label">Travel Date</div>
              <div class="grid-value">${trip.formattedDate}</div>
            </div>
            <div class="grid-item">
              <div class="grid-label">Transport Tier</div>
              <div class="grid-value">${trip.transport}</div>
            </div>
            <div class="grid-item">
              <div class="grid-label">Total Price</div>
              <div class="grid-value">Rs. ${Number(trip.totalPrice || 0).toLocaleString()}</div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Day-by-Day Itinerary</div>
            ${itineraryHtml}
          </div>

          <div class="footer">
            Thank you for choosing TravelPort Nepal. Have a safe and wonderful journey!<br/>
            Contact us: support@travelportnepal.com | +977-1-4455667
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const requests = useMemo(() => {
    return items.filter(trip => ['pending', 'under review', 'negotiation pending', 'accepted by customer', 'awaiting approval', 'awaiting advance payment', 'awaiting payment'].includes(trip.status.toLowerCase()));
  }, [items]);

  const activeTrips = useMemo(() => {
    return items.filter(trip => ['confirmed', 'reserved (cash)', 'preparing', 'ongoing', 'completed', 'cancelled', 'cancellation requested', 'refund processing', 'refunded', 'at station', 'left', 'arrived', 'delayed'].includes(trip.status.toLowerCase()));
  }, [items]);

  const displayedItems = activeTab === "requests" ? requests : activeTrips;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eef5ff_0%,#ffffff_100%)]">
      <section className="bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.18),_transparent_28%),linear-gradient(135deg,#0f172a_0%,#2563eb_48%,#1d4ed8_100%)] py-24 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-100">Trip Tracking</p>
          <h1 className="mt-4 text-5xl font-extrabold">My Trips</h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-blue-100">
            Track package status from pending to completed, review itinerary details, and keep your booking IDs ready.
          </p>

          {/* Styled Tab Selector */}
          <div className="flex gap-6 border-b border-white/10 mt-12">
            <button
              onClick={() => setActiveTab("requests")}
              className={`pb-4 px-2 text-base font-bold border-b-2 transition-all ${
                activeTab === "requests"
                  ? "border-blue-300 text-white"
                  : "border-transparent text-blue-200 hover:text-white"
              }`}
            >
              My Requests & Payments ({requests.length})
            </button>
            <button
              onClick={() => setActiveTab("trips")}
              className={`pb-4 px-2 text-base font-bold border-b-2 transition-all ${
                activeTab === "trips"
                  ? "border-blue-300 text-white"
                  : "border-transparent text-blue-200 hover:text-white"
              }`}
            >
              My Trips & Bookings (${activeTrips.length})
            </button>
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto max-w-7xl px-6">
          {loading ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-[32px] border border-blue-100 bg-white p-12 text-center shadow-[0_24px_70px_-36px_rgba(37,99,235,0.3)]">
              <h2 className="text-3xl font-extrabold text-slate-900">
                {activeTab === "requests" ? "No negotiation requests" : "No active bookings"}
              </h2>
              <p className="mt-3 text-slate-600">
                {activeTab === "requests" 
                  ? "You don't have any package requests currently undergoing review or pricing negotiation." 
                  : "You don't have any confirmed trips or ongoing packages yet."
                }
              </p>
              <Link to="/packages" className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-blue-700">
                Browse Packages
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {displayedItems.map((trip) => {
                const isHighlighted = targetBookingId && trip.bookingId?.toLowerCase() === targetBookingId.toLowerCase();
                return (
                  <div
                    key={trip.id}
                    id={`booking-card-package-${trip.bookingId}`}
                    className={`rounded-[32px] border p-6 transition-all duration-500 hover:shadow-[0_24px_70px_-24px_rgba(15,23,42,0.22)] ${
                      isHighlighted
                        ? "border-blue-500 ring-4 ring-blue-500/50 shadow-xl scale-[1.01]"
                        : "border-blue-100 bg-white shadow-[0_24px_70px_-36px_rgba(15,23,42,0.18)]"
                    }`}
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">{trip.bookingId}</span>
                          <span className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${bookingTypeStyles[trip.bookingType] || bookingTypeStyles["fixed-package"]}`}>{getBookingTypeLabel(trip)}</span>
                          <span className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${statusStyles[trip.status] || statusStyles.pending}`}>{trip.status.replaceAll("_", " ")}</span>
                          {trip.refundStatus === 'Refund Pending' && Number(trip.refundAmount || 0) > 0 && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 animate-pulse font-extrabold">Refund Pending</span>
                          )}
                          {trip.refundStatus === 'Refunded' && (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 font-extrabold">Refunded</span>
                          )}
                        </div>
                        <h2 className="mt-4 text-3xl font-extrabold text-slate-900">{trip.displayTitle || trip.packageTitle}</h2>
                        <p className="mt-2 text-sm text-slate-500">Submitted on {trip.createdLabel}</p>
                      </div>

                      <div className="flex flex-col items-end gap-3 min-w-[200px]">
                        <div className="rounded-[28px] bg-slate-950 px-5 py-4 text-white text-right w-full">
                          <div className="text-xs uppercase tracking-[0.18em] text-slate-300">Total Price</div>
                          <div className="mt-2 text-2xl font-extrabold">Rs. {Number(trip.totalPrice || 0).toLocaleString()}</div>
                        </div>
                        
                        {activeTab === "trips" && (
                          <button
                            onClick={() => setSelectedTripDetails(trip)}
                            className="w-full text-center rounded-2xl bg-blue-50 border border-blue-100 hover:bg-blue-100 text-blue-700 font-bold py-2.5 text-xs transition"
                          >
                            View Details & Tracking Progress
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><MapPin className="h-4 w-4 text-blue-600" />Destination</div><p className="mt-2 font-bold text-slate-900">{trip.destination}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Calendar className="h-4 w-4 text-blue-600" />Travel Date</div><p className="mt-2 font-bold text-slate-900">{trip.formattedDate}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Route className="h-4 w-4 text-blue-600" />Transport</div><p className="mt-2 font-bold text-slate-900">{trip.transport || (trip.bookingType === "fixed-package" ? "Included in package" : "—")}</p></div>
                      <div className="rounded-2xl bg-slate-50 p-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"><Wallet className="h-4 w-4 text-blue-600" />{trip.status.toLowerCase() === 'completed' ? 'Total Paid' : 'Advance Paid'}</div>
                        <p className="mt-2 font-bold text-slate-900 font-extrabold text-blue-700">
                          {getPackagePaidLabel(trip)}
                        </p>
                      </div>
                    </div>

                    {["confirmed", "reserved (cash)", "preparing", "ongoing", "at station", "left", "arrived", "delayed", "completed"].includes(trip.status.toLowerCase()) && (
                      <div className="mt-4 grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl border border-slate-100 bg-white p-4">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Package</span>
                          <div className="mt-1 text-lg font-extrabold text-slate-900">Rs. {Number(trip.totalPrice || 0).toLocaleString()}</div>
                        </div>
                        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Advance Paid</span>
                          <div className="mt-1 text-lg font-extrabold text-emerald-700">{getPackagePaidLabel(trip)}</div>
                        </div>
                        <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Cash Balance Left</span>
                          <div className="mt-1 text-lg font-extrabold text-orange-700">{getPackageBalanceLabel(trip)}</div>
                        </div>
                      </div>
                    )}

                    {trip.bookingType === "custom-package" && trip.customPlan && (
                      <div className="mt-6 rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">Custom Request Brief</p>
                        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-sm text-slate-700">
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Trip Style:</span> {trip.customPlan.travelType || "Flexible"}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Days:</span> {trip.customPlan.travelDays || "Not set"}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Budget:</span> Rs. {Number(trip.customPlan.budget || 0).toLocaleString()}</div>
                          <div className="rounded-2xl bg-white p-4"><span className="font-semibold">Suggested Plan:</span> {trip.customPlan.recommendedPlan || "Travel team will review"}</div>
                        </div>
                      </div>
                    )}

                    {activeTab === "requests" && (
                      <BookingDetailsWrapper
                        trip={trip}
                        respondingId={respondingId}
                        handleProposalResponse={handleProposalResponse}
                        handleCancelPackage={handleCancelPackage}
                        handleAdvancePayment={handleAdvancePayment}
                        setDiscussTrip={setDiscussTrip}
                        setDiscussForm={setDiscussForm}
                        handlePrintItinerary={handlePrintItinerary}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Detailed Trip Overlay Modal */}
      {selectedTripDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-[32px] border border-blue-50 bg-white p-8 shadow-2xl">
            <button
              onClick={() => setSelectedTripDetails(null)}
              className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            >
              <X className="h-6 w-6" />
            </button>

            {/* Modal Header */}
            <div className="border-b border-slate-100 pb-6 pr-10">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
                  {selectedTripDetails.bookingId}
                </span>
                <span className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${statusStyles[selectedTripDetails.status] || statusStyles.pending}`}>
                  {selectedTripDetails.status.replaceAll("_", " ")}
                </span>
              </div>
              <h2 className="mt-4 text-3xl font-extrabold text-slate-900">
                {selectedTripDetails.displayTitle || selectedTripDetails.packageTitle}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-500" /> {selectedTripDetails.destination} &bull; Travel Date: {selectedTripDetails.formattedDate}
              </p>
            </div>

            {/* Modal Grid */}
            <div className="mt-6 grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
              
              {/* Timeline & Progress (Left Column) */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4">
                    <Compass className="h-5 w-5 text-blue-600 animate-spin-slow" /> Day-by-Day Journey Timeline
                  </h3>

                  {!['ongoing', 'at station', 'left', 'arrived', 'delayed', 'completed'].includes(selectedTripDetails.status.toLowerCase()) && (
                    <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs font-semibold text-blue-700">
                      Your trip hasn't started yet. Day-by-day progress will begin once our team starts your trip{selectedTripDetails.formattedDate ? ` (scheduled for ${selectedTripDetails.formattedDate})` : ""}.
                    </div>
                  )}

                  {/* Timeline representation */}
                  <div className="space-y-4 relative pl-4 before:absolute before:left-6 before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
                    {(selectedTripDetails.itinerary || []).map((day, idx) => {
                      const dayNum = idx + 1;
                      // The day-by-day timeline only reflects progress once the admin
                      // has actually started the trip. While the booking is merely
                      // confirmed/preparing, no day is "active" yet.
                      const execStages = ['ongoing', 'at station', 'left', 'arrived', 'delayed', 'completed'];
                      const tripStarted = execStages.includes(selectedTripDetails.status.toLowerCase());
                      const isCompleted = selectedTripDetails.status.toLowerCase() === 'completed' || (tripStarted && selectedTripDetails.currentDay && dayNum < selectedTripDetails.currentDay);
                      const isActive = tripStarted && selectedTripDetails.status.toLowerCase() !== 'completed' && selectedTripDetails.currentDay && dayNum === selectedTripDetails.currentDay;
                      
                      const title = typeof day === 'string' ? day : day.title;
                      const desc = typeof day === 'string' ? '' : day.description;

                      return (
                        <div key={idx} className="relative flex gap-4 items-start">
                          {/* Timeline Dot/Icon */}
                          <div className={`z-10 flex h-5 w-5 items-center justify-center rounded-full shrink-0 border-2 ${
                            isCompleted 
                              ? "bg-slate-200 border-slate-300" 
                              : isActive 
                                ? "bg-blue-600 border-blue-600 ring-4 ring-blue-100 animate-pulse" 
                                : "bg-white border-slate-200"
                          }`}>
                            {isCompleted && <div className="h-2 w-2 rounded-full bg-slate-500" />}
                            {isActive && <div className="h-2 w-2 rounded-full bg-white" />}
                          </div>

                          {/* Content Card */}
                          <div className={`flex-1 p-4 rounded-2xl border transition ${
                            isActive 
                              ? "bg-blue-50/50 border-blue-200 shadow-sm" 
                              : "bg-slate-50/50 border-slate-100"
                          }`}>
                            <div className="flex justify-between items-start gap-2">
                              <span className={`text-sm font-bold block ${isActive ? "text-blue-900" : "text-slate-800"}`}>
                                {title}
                              </span>
                              {isActive && (
                                <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-600 text-white px-2 py-0.5 rounded">
                                  Active Today
                                </span>
                              )}
                            </div>
                            {desc && (
                              <p className={`text-xs mt-2 leading-relaxed ${isActive ? "text-blue-800/80 font-medium" : "text-slate-500"}`}>
                                {desc}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Details & Management Actions (Right Column) */}
              <div className="space-y-6">
                
                {/* Booking Details Box */}
                <div className="rounded-[24px] border border-slate-100 bg-slate-50 p-6 space-y-4">
                  <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Booking Info</h4>
                  <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                    <div>
                      <span className="text-slate-400 block uppercase tracking-wider font-semibold">Transport</span>
                      <span className="font-bold text-slate-800 block mt-1">{selectedTripDetails.transport || "Included in package"}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase tracking-wider font-semibold">Hotel Tier</span>
                      <span className="font-bold text-slate-800 block mt-1">{selectedTripDetails.hotelTier || "Standard"}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase tracking-wider font-semibold">Total Cost</span>
                      <span className="font-bold text-slate-800 block mt-1">Rs. {Number(selectedTripDetails.totalPrice || 0).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase tracking-wider font-semibold">{selectedTripDetails.status.toLowerCase() === 'completed' ? 'Total Paid' : 'Advance Paid'}</span>
                      <span className="font-bold text-slate-800 block mt-1">
                        {getPackagePaidLabel(selectedTripDetails)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase tracking-wider font-semibold">Cash Balance Left</span>
                      <span className="font-bold text-orange-700 block mt-1">{getPackageBalanceLabel(selectedTripDetails)}</span>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handlePrintItinerary(selectedTripDetails)}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 text-sm shadow-lg shadow-blue-200 transition"
                  >
                    <Printer className="h-4 w-4" /> Download Booking Itinerary (PDF)
                  </button>
                  
                  {selectedTripDetails.status.toLowerCase() === 'completed' && (
                    <div className="mt-3">
                      {selectedTripDetails.packageReview ? (
                        <div className="w-full bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 flex flex-col gap-1">
                          <span className="text-xs font-bold uppercase tracking-wider">Your Rating</span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map(star => (
                              <Star key={star} className={`h-4 w-4 ${star <= selectedTripDetails.packageReview.rating ? 'fill-green-600 text-green-600' : 'text-green-200'}`} />
                            ))}
                          </div>
                          <p className="text-sm font-semibold italic mt-1">"{selectedTripDetails.packageReview.reviewText}"</p>
                        </div>
                      ) : (
                        <button
                          onClick={handleOpenReviewModal}
                          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 text-sm shadow-lg shadow-emerald-200 transition animate-pulse"
                        >
                          <MessageSquare className="h-4 w-4" /> Submit Trip Review
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Refund & Cancellation Section */}
                {!['preparing', 'ongoing', 'completed', 'at station', 'left', 'arrived', 'delayed', 'cancelled', 'rejected', 'refunded', 'cancellation requested'].includes(selectedTripDetails.status.toLowerCase()) && (
                  <div className="rounded-[24px] border border-rose-100 bg-rose-50/50 p-6 space-y-4">
                    <h4 className="text-sm font-bold text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-rose-600" /> Refund & Cancellation Policy
                    </h4>
                    <p className="text-xs text-rose-700 leading-relaxed font-semibold">
                      Cancellations requested now will calculate refund amounts according to our standard schedule based on travel date relative to today:
                    </p>
                    <ul className="list-disc pl-4 text-[11px] text-rose-700 space-y-1 font-semibold">
                      <li>More than 7 days before departure: <strong>80% refund of advance</strong></li>
                      <li>3 to 7 days before departure: <strong>50% refund</strong></li>
                      <li>Less than 3 days before departure: <strong>No refund</strong></li>
                    </ul>
                    <button
                      onClick={() => {
                        handleCancelPackage(selectedTripDetails.id);
                        setSelectedTripDetails(null);
                      }}
                      className="w-full rounded-xl border-2 border-red-200 hover:border-red-300 hover:bg-red-50 text-red-600 font-bold py-3 text-sm transition"
                    >
                      Request Booking Cancellation
                    </button>
                  </div>
                )}

                {/* If Cancellation requested / refunded, show summary */}
                {['cancellation requested', 'refunded', 'cancelled'].includes(selectedTripDetails.status.toLowerCase()) && (
                  <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-6 space-y-3">
                    <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-slate-600" /> Cancellation Details
                    </h4>
                    <div className="text-xs text-slate-700 space-y-2 font-semibold">
                      <div>
                        <span className="text-slate-400 block font-normal text-[11px]">Refund Status:</span>
                        <span className="font-bold text-slate-800">{selectedTripDetails.refundStatus || "Processed"}</span>
                      </div>
                      {Number(selectedTripDetails.refundAmount || 0) > 0 ? (
                        <>
                          <div>
                            <span className="text-slate-400 block font-normal text-[11px]">Refund Percentage:</span>
                            <span className="font-bold text-slate-800">{selectedTripDetails.refundPercent}% of Advance Fee</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block font-normal text-[11px]">Refund Amount:</span>
                            <span className="font-bold text-emerald-600">Rs. {Number(selectedTripDetails.refundAmount).toLocaleString()}</span>
                          </div>
                        </>
                      ) : (
                        <div className="text-rose-600 font-bold">This booking is not eligible for refund under policy rules.</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {discussTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-[32px] border border-blue-50 bg-white p-8 shadow-2xl">
            <button
                    onClick={() => setDiscussTrip(null)}
                    className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                  >
                    <X className="h-6 w-6" />
                  </button>

                  {/* Header */}
                  <div className="border-b border-slate-100 pb-6 pr-10">
                    <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
                      Package Negotiation Panel
                    </span>
                    <h2 className="mt-4 text-3xl font-extrabold text-slate-900 bg-gradient-to-r from-blue-600 to-indigo-600 text-transparent bg-clip-text bg-fit">
                      Discuss & Modify Trip Choices
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500">
                      Trip ID: <strong className="text-slate-700">#{discussTrip.bookingId}</strong> &bull; Destination: <strong className="text-slate-700">{discussTrip.destination}</strong> &bull; Travelers: <strong className="text-slate-700">{discussTrip.travelerCount}</strong>
                    </p>
                  </div>

                  {/* Step 1: Package Comparison Summary Grid */}
                  <div className="mt-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Package Comparison Summary</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* 1. Original choices */}
                      <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4 text-xs">
                        <div className="font-bold text-blue-700 uppercase tracking-widest text-[10px] mb-2 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span> Original Choices
                        </div>
                        <div className="space-y-1.5 text-slate-600 font-semibold">
                          <div>Transport: <strong className="text-slate-800">{orig.transport || discussTrip.transport || "Standard"}</strong></div>
                          <div>Hotel Tier: <strong className="text-slate-800">{orig.hotelTier || discussTrip.hotelTier || "Standard"} ({orig.roomType || discussTrip.roomType || "Double"})</strong></div>
                          <div>Meal Plan: <strong className="text-slate-800">{orig.mealPreference || discussTrip.mealPreference || "Breakfast Only"}</strong></div>
                          <div className="line-clamp-2">Activities: <strong className="text-slate-800">{(orig.activities || discussTrip.activities || []).map(act => typeof act === 'string' ? act : act.name).join(", ") || "None"}</strong></div>
                          <div className="pt-1.5 border-t border-blue-100/50 mt-1.5 text-slate-800 font-extrabold text-[13px]">
                            Est. Price: Rs. {Number(orig.totalPrice || discussTrip.totalPrice || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {/* 2. Admin Proposal */}
                      <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4 text-xs">
                        <div className="font-bold text-violet-700 uppercase tracking-widest text-[10px] mb-2 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span> Admin's Proposal
                        </div>
                        <div className="space-y-1.5 text-slate-600 font-semibold">
                          <div>Transport: <strong className="text-slate-800">{discussTrip.adminProposal?.transport || "No proposal"}</strong></div>
                          <div>Hotel Tier: <strong className="text-slate-800">{discussTrip.adminProposal?.hotelTier || "No proposal"} ({discussTrip.adminProposal?.roomType || "Double"})</strong></div>
                          <div>Meal Plan: <strong className="text-slate-800">{discussTrip.adminProposal?.mealPreference || "No proposal"}</strong></div>
                          <div className="line-clamp-2">Activities: <strong className="text-slate-800">{(discussTrip.adminProposal?.activities || []).join(", ") || "No proposal"}</strong></div>
                          <div className="pt-1.5 border-t border-violet-100/50 mt-1.5 text-slate-800 font-extrabold text-[13px]">
                            Proposed Price: Rs. {Number(discussTrip.adminProposal?.totalPrice || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {/* 3. Simulated Choices */}
                      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 text-xs">
                        <div className="font-bold text-emerald-700 uppercase tracking-widest text-[10px] mb-2 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Your Simulated Adjustments
                        </div>
                        <div className="space-y-1.5 text-slate-600 font-semibold">
                          <div>Transport: <strong className="text-emerald-900">{discussForm.transport}</strong></div>
                          <div>Hotel Tier: <strong className="text-emerald-900">{discussForm.hotelTier} ({discussForm.roomType})</strong></div>
                          <div>Meal Plan: <strong className="text-emerald-900">{discussForm.mealPreference}</strong></div>
                          <div className="line-clamp-2">Activities: <strong className="text-emerald-900">{discussForm.activities.join(", ") || "None selected"}</strong></div>
                          <div className="pt-1.5 border-t border-emerald-100/50 mt-1.5 text-emerald-900 font-extrabold text-[13px]">
                            Simulated Price: Rs. {Number(simulatedTotal).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Edit Form */}
                  <form onSubmit={handleSubmitDiscussion} className="mt-8 grid gap-8 md:grid-cols-2">
                    {/* Left Column - Customizer Controls */}
                    <div className="space-y-6">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">1. Modify Custom Choices</h3>
                      
                      {/* Transport Select */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Transport Option</label>
                        <select
                          value={discussForm.transport}
                          onChange={(e) => setDiscussForm(prev => ({ ...prev, transport: e.target.value }))}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                        >
                          {transportOptions.map(t => (
                            <option key={t.value} value={t.value}>
                              {t.value} (Rs. {t.price.toLocaleString()}/traveler) &bull; {t.desc}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Hotel Tier & Room Type Select */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Hotel Tier</label>
                          <select
                            value={discussForm.hotelTier}
                            onChange={(e) => setDiscussForm(prev => ({ ...prev, hotelTier: e.target.value }))}
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                          >
                            {hotelOptions.map(h => (
                              <option key={h.tier} value={h.tier}>
                                {h.tier} {h.price > 0 ? `(+Rs. ${h.price.toLocaleString()})` : "(Base)"}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Room Type</label>
                          <select
                            value={discussForm.roomType}
                            onChange={(e) => setDiscussForm(prev => ({ ...prev, roomType: e.target.value }))}
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                          >
                            <option value="Single">Single Room</option>
                            <option value="Double">Double Room</option>
                            <option value="Family">Family Suite</option>
                          </select>
                        </div>
                      </div>

                      {/* Meal board */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Meal Preference</label>
                        <select
                          value={discussForm.mealPreference}
                          onChange={(e) => setDiscussForm(prev => ({ ...prev, mealPreference: e.target.value }))}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                        >
                          {mealOptions.map(m => (
                            <option key={m.value} value={m.value}>
                              {m.value} {m.price > 0 ? `(+Rs. ${m.price.toLocaleString()}/day per traveler)` : "(Breakfast only)"}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Activities Checkboxes */}
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Activities Selection</label>
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 space-y-3 max-h-[220px] overflow-y-auto">
                          {destActivities.map(act => {
                            const isChecked = discussForm.activities.includes(act.name);
                            return (
                              <label key={act.name} className="flex items-center gap-3 p-2 bg-white rounded-xl border border-slate-100 hover:border-blue-200 transition cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {
                                    setDiscussForm(prev => {
                                      const has = prev.activities.includes(act.name);
                                      const next = has
                                        ? prev.activities.filter(a => a !== act.name)
                                        : [...prev.activities, act.name];
                                      return { ...prev, activities: next };
                                    });
                                  }}
                                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4.5 w-4.5 transition cursor-pointer"
                                />
                                <div className="flex-1 flex justify-between items-center pr-2">
                                  <span className="text-sm font-semibold text-slate-700">{act.name}</span>
                                  <span className="text-xs font-bold text-blue-600">Rs. {act.price.toLocaleString()}</span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Right Column - Simulator, Target Budget, and Notes */}
                    <div className="space-y-6 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">2. Discussion Details</h3>
                        
                        {/* Pickup & Special Requests */}
                        <div className="mt-4 grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Pickup Location</label>
                            <input
                              type="text"
                              value={discussForm.pickupLocation}
                              onChange={(e) => setDiscussForm(prev => ({ ...prev, pickupLocation: e.target.value }))}
                              placeholder="e.g. Kathmandu Airport"
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Target Budget (Rs.)</label>
                            <input
                              type="number"
                              value={discussForm.budget}
                              onChange={(e) => setDiscussForm(prev => ({ ...prev, budget: Number(e.target.value || 0) }))}
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                            />
                          </div>
                        </div>

                        {/* Special Requests */}
                        <div className="mt-4">
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Special Requests</label>
                          <input
                            type="text"
                            value={discussForm.specialRequests}
                            onChange={(e) => setDiscussForm(prev => ({ ...prev, specialRequests: e.target.value }))}
                            placeholder="e.g. Vegetarian meals, high floor hotel room"
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                          />
                        </div>

                        {/* Live Price Simulator Panel */}
                        <div className="mt-6 rounded-3xl bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-50 via-slate-50 to-indigo-50 border border-blue-100 p-5 shadow-sm">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block mb-1">
                                Real-time Dynamic Price Simulator
                              </span>
                              <span className="text-xs font-semibold text-slate-500">
                                Simulated Total Estimated Cost
                              </span>
                            </div>
                            <div className="text-right">
                              <div className="text-2xl font-black text-slate-900">
                                Rs. {Number(simulatedTotal).toLocaleString()}
                              </div>
                              {discussTrip.adminProposal && (
                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded mt-1 inline-block ${
                                  simulatedTotal > discussTrip.adminProposal.totalPrice
                                    ? "bg-rose-50 text-rose-600 border border-rose-100"
                                    : "bg-emerald-50 text-emerald-600 border border-emerald-100"
                                }`}>
                                  {simulatedTotal > discussTrip.adminProposal.totalPrice
                                    ? `+Rs. ${(simulatedTotal - discussTrip.adminProposal.totalPrice).toLocaleString()} vs Proposal`
                                    : `-Rs. ${(discussTrip.adminProposal.totalPrice - simulatedTotal).toLocaleString()} vs Proposal`
                                  }
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-3 text-[11px] text-slate-500 leading-relaxed font-semibold flex gap-1.5 items-start">
                            <Info className="h-3.5 w-3.5 text-blue-600 flex-shrink-0 mt-0.5" />
                            This simulator calculates upgrade costs dynamically. Standard baseline cost is reverse-engineered from your initial package preferences. Note: Final offer is subject to reservation and validation by our agent team.
                          </p>
                        </div>

                        {/* Discussion Message Note */}
                        <div className="mt-4">
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Discussion Message / Notes</label>
                          <textarea
                            value={discussForm.note}
                            onChange={(e) => setDiscussForm(prev => ({ ...prev, note: e.target.value }))}
                            required
                            rows={3}
                            placeholder="Write down any notes or reasons for requesting changes. E.g. 'We want deluxe hotels, but standard flight rather than Sofa Bus. Can we keep the total price under Rs. 70,000?'"
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none"
                          />
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-4 mt-6">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setDiscussTrip(null)}
                          className="flex-1 rounded-2xl border border-slate-300 bg-white px-5 py-4 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 text-sm shadow-xl shadow-blue-200 transition flex items-center justify-center gap-2"
                        >
                          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin text-white" />}
                          Submit Changes to Agent
                        </button>
                      </div>
                    </div>
                  </form>
            </div>
          </div>
        )}
        <ReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          onSubmit={handleReviewSubmit}
          submitLoading={reviewSubmitLoading}
          title="Review Travel Package"
        />
      </div>
    );
  }
