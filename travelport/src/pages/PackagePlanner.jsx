import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, BedDouble, Bus, Calendar, CheckCircle2, CreditCard, Hotel, Loader2, MapPin, Route, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { toast } from "react-toastify";
import { packageBookingAPI } from "../utils/api";
import { resolveAdvanceAmount } from "../utils/packagePricing";
import NepalLocationPicker from "../components/ui/NepalLocationPicker";

const transportOptions = [
  { value: "Tourist Bus", price: 2000, icon: <Bus className="h-5 w-5" />, desc: "Affordable intercity comfort" },
  { value: "Sofa Bus", price: 3500, icon: <Bus className="h-5 w-5" />, desc: "More legroom and upgraded seats" },
  { value: "Private Jeep", price: 6500, icon: <ShieldCheck className="h-5 w-5" />, desc: "Flexible route with private pickup" },
  { value: "Private Car", price: 5000, icon: <MapPin className="h-5 w-5" />, desc: "Comfortable private transfer" }
];

const hotelOptions = [
  { tier: "Standard", roomTypes: ["Single", "Double", "Family"], price: 0, desc: "3-star stay" },
  { tier: "Deluxe", roomTypes: ["Single", "Double", "Family"], price: 2500, desc: "4-star upgrade" },
  { tier: "Luxury", roomTypes: ["Single", "Double", "Family"], price: 5000, desc: "5-star premium stay" }
];

const mealOptions = [
  { value: "Breakfast Only", price: 0, desc: "Continental breakfast included" },
  { value: "Half Board", price: 1500, desc: "Breakfast & Dinner included (+ Rs. 1,500/day per traveler)" },
  { value: "Full Board", price: 3000, desc: "Breakfast, Lunch & Dinner included (+ Rs. 3,000/day per traveler)" }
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

const defaultPackage = {
  id: "custom-nepal-plan",
  title: "Nepal Custom Discovery",
  location: "Pokhara",
  description: "A flexible itinerary adjusted to your dates and budget.",
  price: 18000,
  duration: "4 Days / 3 Nights",
  rating: 4.8,
  reviews: 64,
  includes: ["Transport planning", "Hotel coordination", "Travel support"],
  highlights: ["Flexible itinerary", "Local assistance", "Pickup support"],
  originalPrice: 22000
};

const stageLabels = [
  "Traveler Information",
  "Transport Selection",
  "Hotel Selection",
  "Activities",
  "Summary & Advance"
];

const submitEsewaPayment = (payment) => {
  if (!payment?.formAction || !payment?.formData) {
    throw new Error("eSewa payment payload is incomplete");
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = payment.formAction;
  form.style.display = "none";
  Object.entries(payment.formData).forEach(([key, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = String(value ?? "");
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
};

const toDateInputValue = (date) => date.toISOString().split("T")[0];
const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export default function PackagePlanner() {
  const navigate = useNavigate();
  const location = useLocation();
  const packageData = location.state?.packageData || defaultPackage;
  const customPlan = location.state?.customPlan || null;
  const bookingMode = location.state?.mode || "customize"; // 'direct' or 'customize'
  const isCustom = !!customPlan || bookingMode === "customize";
  const [destination, setDestination] = useState(packageData.location || "Pokhara");
  const destinationKey = activityCatalog[destination] ? destination : "Pokhara";
  const activityOptions = activityCatalog[destinationKey] || activityCatalog["Pokhara"];

  const savedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch (error) {
      return {};
    }
  }, []);

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [traveler, setTraveler] = useState({
    name: savedUser.name || "",
    email: savedUser.email || "",
    phone: savedUser.phone || "",
    travelDate: "",
    travelerCount: 2,
    pickupLocation: "",
    specialRequests: "",
    budget: 25000,
    customNotes: ""
  });
  const [transport, setTransport] = useState("Tourist Bus");
  const [hotelTier, setHotelTier] = useState("Standard");
  const [roomType, setRoomType] = useState("Double");
  const [mealPreference, setMealPreference] = useState("Breakfast Only");
  const [selectedActivities, setSelectedActivities] = useState(activityOptions.slice(0, 2).map((item) => item.name));
  const [paymentMethod, setPaymentMethod] = useState("ESEWA");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const minimumTravelDate = isCustom
    ? toDateInputValue(addDays(new Date(), 7))
    : toDateInputValue(new Date());

  const selectedTransport = transportOptions.find((item) => item.value === transport);
  const selectedHotel = hotelOptions.find((item) => item.tier === hotelTier);
  const chosenActivities = activityOptions.filter((item) => selectedActivities.includes(item.name));
  const safeDescription = typeof packageData.description === "string"
    ? packageData.description
    : packageData.description?.description || packageData.description?.title || "";
  const normalizedHighlights = Array.isArray(packageData.highlights)
    ? packageData.highlights
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          return item.title || item.description || "";
        }
        return "";
      })
      .filter(Boolean)
    : [];

  const pricing = useMemo(() => {
    const travelers = Number(traveler.travelerCount || 1);
    const basePrice = bookingMode === "direct" ? Number(packageData.price || 0) : Number(packageData.price || 0);
    const packagePrice = basePrice * travelers;
    const transportPrice = bookingMode === "direct" ? 0 : Number(selectedTransport?.price || 0) * travelers;
    const hotelPrice = bookingMode === "direct" ? 0 : Number(selectedHotel?.price || 0);
    const activityPrice = bookingMode === "direct" ? 0 : chosenActivities.reduce((sum, item) => sum + Number(item.price || 0), 0) * travelers;
    
    const durationDays = (packageData.itinerary && packageData.itinerary.length) || 4;
    const chosenMealOption = mealOptions.find(m => m.value === mealPreference) || mealOptions[0];
    const mealPrice = bookingMode === "direct" ? 0 : Number(chosenMealOption.price) * travelers * durationDays;

    return {
      packagePrice,
      transportPrice,
      hotelPrice,
      activityPrice,
      mealPrice,
      total: packagePrice + transportPrice + hotelPrice + activityPrice + mealPrice
    };
  }, [traveler.travelerCount, packageData.price, selectedTransport, selectedHotel, chosenActivities, mealPreference, packageData.itinerary, bookingMode]);

  const itinerary = useMemo(() => {
    if (packageData.itinerary?.length > 0) {
      return packageData.itinerary;
    }
    const loc = String(packageData.location || "").toLowerCase();
    if (loc.includes("mustang")) {
      return [
        { title: "Day 1: Kathmandu to Pokhara", description: "Scenic drive from Kathmandu to Pokhara. Evening lakeside walk and overnight stay." },
        { title: "Day 2: Pokhara to Jomsom", description: "Scenic jeep drive from Pokhara to Jomsom. Explore the local Thakali culture." },
        { title: "Day 3: Jomsom to Muktinath (Mustang)", description: "Drive up to Muktinath temple. Visit the holy 108 water sprouts and ancient monastery." },
        { title: "Day 4: Explore Mustang & Kagbeni", description: "Explore the ancient village of Kagbeni, Marpha village, and local apple orchards." },
        { title: "Day 5: Return Journey to Kathmandu", description: "Drive back to Pokhara, and return to Kathmandu with beautiful memories." }
      ];
    }
    return [
      { title: "Arrival", description: `Arrival and transfer to ${packageData.location}` },
      { title: "Exploration", description: `${chosenActivities[0]?.name || "Guided sightseeing"} and local exploration` },
      { title: "Activities", description: `${chosenActivities[1]?.name || "Flexible activity block"} with support team check-in` },
      { title: "Departure", description: `Hotel checkout and ${transport.toLowerCase()} departure` }
    ];
  }, [packageData.location, chosenActivities, transport, packageData.itinerary]);

  const goNext = () => {
    if (step === 0 && (!traveler.name || !traveler.email || !traveler.travelDate)) {
      toast.error("Complete traveler details before continuing.");
      return;
    }
    if (step === 0 && isCustom && traveler.travelDate < minimumTravelDate) {
      toast.error("Custom packages must be booked at least 1 week before the travel date.");
      return;
    }

    if (bookingMode === "direct" && step === 0) {
      setStep(4);
      return;
    }

    if (step < stageLabels.length - 1) {
      setStep((prev) => prev + 1);
    }
  };

  const goBack = () => {
    if (bookingMode === "direct" && step === 4) {
      setStep(0);
      return;
    }

    if (step > 0) {
      setStep((prev) => prev - 1);
      return;
    }

    navigate(-1);
  };

  const submitBooking = async () => {
    if (!traveler.name || !traveler.name.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    if (!traveler.email || !traveler.email.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    if (!traveler.travelDate) {
      toast.error("Select a travel date.");
      return;
    }
    if (isCustom && traveler.travelDate < minimumTravelDate) {
      toast.error("Custom packages must be booked at least 1 week before the travel date.");
      return;
    }
    if (!traveler.travelerCount || Number(traveler.travelerCount) < 1) {
      toast.error("Please enter the number of travelers.");
      return;
    }
    if (!policyAccepted) {
      toast.warning("Please read and accept the Refund & Cancellation Policy first.");
      return;
    }

    setSubmitting(true);

    try {
      const bookingType = isCustom ? "custom-package" : "fixed-package";
      const displayTitle = customPlan ? `${destination} Custom Plan` : packageData.title;

      // Single source of truth for the advance (custom plans are priced by admin → 0 up-front)
      const calculatedAdvance = bookingType === "custom-package"
        ? 0
        : resolveAdvanceAmount(packageData, pricing.total);

      // Fixed packages carry their predefined inclusions/activities so the admin
      // can see exactly what the customer booked.
      const packageIncludedActivities = Array.isArray(packageData.includes)
        ? packageData.includes
            .map((item) => (typeof item === "string" ? item : item?.title || item?.name || item?.description || ""))
            .filter(Boolean)
        : [];

      // Base payload shared by both booking types.
      const basePayload = {
        packageId: packageData.id,
        packageTitle: packageData.title,
        bookingType,
        displayTitle,
        destination,
        name: traveler.name,
        email: traveler.email,
        phone: traveler.phone,
        travelDate: traveler.travelDate,
        travelerCount: Number(traveler.travelerCount),
        pickupLocation: traveler.pickupLocation,
        specialRequests: traveler.specialRequests,
        paymentMethod,
        totalPrice: pricing.total,
        advanceAmount: calculatedAdvance,
        itinerary,
        activities: isCustom ? [] : packageIncludedActivities
      };

      // Custom packages additionally negotiate transport / hotel / activities /
      // budget. Fixed packages must NOT submit any of these custom-only fields.
      const requestBody = isCustom
        ? {
            ...basePayload,
            transport,
            hotelTier,
            roomType,
            activities: selectedActivities,
            mealPreference,
            budget: Number(traveler.budget || pricing.total),
            customNotes: traveler.customNotes,
            customPlan
          }
        : basePayload;

      const response = await packageBookingAPI.create(requestBody);

      if (bookingType === "fixed-package") {
        const paymentInit = await packageBookingAPI.initiatePayment(response.data.id);
        const paymentPayload = paymentInit?.data;
        if (paymentPayload?.paymentMethod === "KHALTI" && paymentPayload?.paymentUrl) {
          toast.success("Redirecting to Khalti for advance payment.");
          window.location.href = paymentPayload.paymentUrl;
          return;
        } else if (paymentPayload?.formAction && paymentPayload?.formData) {
          toast.success("Redirecting to eSewa for advance payment.");
          submitEsewaPayment(paymentPayload);
          return;
        }
        toast.success("Advance payment not required. Booking confirmed.");
      } else {
        toast.success("Request submitted! Our team will review and send a trip plan soon.");
      }
      navigate("/package-booking-success", {
        state: {
          booking: response.data
        }
      });
    } catch (error) {
      toast.error(error.message || "Unable to submit booking right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eff5ff_0%,#f7faff_45%,#ffffff_100%)]">
      <section className="bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.2),_transparent_26%),linear-gradient(135deg,#1e3a8a_0%,#2563eb_54%,#1d4ed8_100%)] py-20 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
            <div>
              <button type="button" onClick={goBack} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-blue-50 backdrop-blur transition hover:bg-white/15">
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <h1 className="mt-6 text-5xl font-extrabold leading-tight">{packageData.title}</h1>
              <p className="mt-4 max-w-2xl text-lg leading-8 text-blue-100">{safeDescription}</p>
            </div>

            <div className="rounded-[30px] border border-white/15 bg-white/10 p-6 backdrop-blur">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-100">Booking Flow</p>
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 sm:gap-3">
                {stageLabels.map((label, index) => (
                  <div key={label} className={`flex min-h-[2.5rem] w-full items-center justify-center rounded-2xl px-2 py-2 text-center text-[11px] font-semibold sm:text-xs transition ${index === step ? "bg-white text-blue-700 shadow-sm" : index < step ? "bg-emerald-400/20 text-white" : "bg-white/10 text-blue-100"}`}>
                    {index + 1}. {label.split(" ")[0]}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 -mt-10 pb-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
            <div className="rounded-[32px] border border-blue-100 bg-white p-8 shadow-[0_24px_70px_-32px_rgba(37,99,235,0.32)]">
              <div className="mb-8">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-700">Step {step + 1}</p>
                <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{stageLabels[step]}</h2>
              </div>

               {step === 0 ? (
                <div className="grid gap-5 md:grid-cols-2">
                  {isCustom && (
                    <label className="block md:col-span-2">
                      <span className="mb-2 block text-sm font-semibold text-slate-700">Destination</span>
                      <select
                        value={destination}
                        onChange={(event) => {
                          const newDest = event.target.value;
                          setDestination(newDest);
                          const catalogKey = activityCatalog[newDest] ? newDest : "Pokhara";
                          setSelectedActivities(activityCatalog[catalogKey].slice(0, 2).map((item) => item.name));
                        }}
                        className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option value="Pokhara">Pokhara</option>
                        <option value="Chitwan">Chitwan</option>
                        <option value="Lumbini">Lumbini</option>
                        <option value="Kathmandu">Kathmandu</option>
                      </select>
                    </label>
                  )}
                  <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Full Name</span><input value={traveler.name} onChange={(event) => setTraveler((prev) => ({ ...prev, name: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Email</span><input type="email" value={traveler.email} onChange={(event) => setTraveler((prev) => ({ ...prev, email: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Phone Number</span><input value={traveler.phone} onChange={(event) => setTraveler((prev) => ({ ...prev, phone: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Number of Travelers</span><input type="number" min="1" max="20" value={traveler.travelerCount} onChange={(event) => setTraveler((prev) => ({ ...prev, travelerCount: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Travel Date</span><input type="date" min={minimumTravelDate} value={traveler.travelDate} onChange={(event) => setTraveler((prev) => ({ ...prev, travelDate: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />{isCustom && <span className="mt-1 block text-xs font-semibold text-slate-500">Custom packages must be booked at least 1 week in advance.</span>}</label>
                  <div className="md:col-span-2">
                    <NepalLocationPicker
                      value={traveler.pickupLocation}
                      onChange={(nextValue) => setTraveler((prev) => ({ ...prev, pickupLocation: nextValue }))}
                    />
                  </div>
                  {isCustom && (
                    <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Target Budget (Rs.)</span><input type="number" min="1" value={traveler.budget} onChange={(event) => setTraveler((prev) => ({ ...prev, budget: event.target.value }))} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  )}
                  {isCustom && (
                    <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-700">Custom Notes</span><input value={traveler.customNotes} onChange={(event) => setTraveler((prev) => ({ ...prev, customNotes: event.target.value }))} placeholder="Prefer specific departure timings, etc." className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                  )}
                  <label className="block md:col-span-2"><span className="mb-2 block text-sm font-semibold text-slate-700">Special Requests</span><textarea rows="4" value={traveler.specialRequests} onChange={(event) => setTraveler((prev) => ({ ...prev, specialRequests: event.target.value }))} placeholder="Dietary notes, senior travelers, pickup timing..." className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
                </div>
              ) : null}

              {step === 1 ? (
                <div className="grid gap-4">
                  {transportOptions.map((option) => {
                    const active = option.value === transport;
                    return (
                      <button key={option.value} type="button" onClick={() => setTransport(option.value)} className={`rounded-[28px] border p-5 text-left transition ${active ? "border-blue-600 bg-blue-600 text-white shadow-xl" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 hover:bg-blue-50"}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-3 text-lg font-bold">{option.icon}{option.value}</div>
                            <p className={`mt-2 text-sm ${active ? "text-blue-100" : "text-slate-600"}`}>{option.desc}</p>
                          </div>
                          <div className={`rounded-2xl px-4 py-3 text-sm font-bold ${active ? "bg-white/15" : "bg-white text-blue-700"}`}>Rs. {option.price.toLocaleString()}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {step === 2 ? (
                <div className="grid gap-4 md:grid-cols-3">
                  {hotelOptions.map((option) => {
                    const active = option.tier === hotelTier;
                    return (
                      <button key={option.tier} type="button" onClick={() => { setHotelTier(option.tier); setRoomType(option.roomTypes[1]); }} className={`rounded-[28px] border p-5 text-left transition ${active ? "border-blue-600 bg-blue-600 text-white shadow-xl" : "border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50"}`}>
                        <Hotel className="h-6 w-6" />
                        <h3 className="mt-4 text-xl font-extrabold">{option.tier}</h3>
                        <p className={`mt-2 text-sm ${active ? "text-blue-100" : "text-slate-600"}`}>{option.desc}</p>
                        <p className="mt-4 text-sm font-semibold">{option.price === 0 ? "Included" : `+ Rs. ${option.price.toLocaleString()}`}</p>
                      </button>
                    );
                  })}
                  <div className="md:col-span-3">
                    <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Room Type</p>
                    <div className="grid gap-3 md:grid-cols-3">
                      {(selectedHotel?.roomTypes || []).map((option) => (
                        <button key={option} type="button" onClick={() => setRoomType(option)} className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${roomType === option ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300"}`}>
                          <BedDouble className="mr-2 inline h-4 w-4" />
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-3 mt-6">
                    <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Meal Preference</p>
                    <div className="grid gap-4 md:grid-cols-3">
                      {mealOptions.map((option) => {
                        const active = option.value === mealPreference;
                        return (
                          <button key={option.value} type="button" onClick={() => setMealPreference(option.value)} className={`rounded-[24px] border p-5 text-left transition ${active ? "border-blue-600 bg-blue-600 text-white shadow-xl" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 hover:bg-blue-50"}`}>
                            <div className="text-lg font-bold">{option.value}</div>
                            <p className={`mt-2 text-xs leading-relaxed ${active ? "text-blue-100" : "text-slate-500"}`}>{option.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div>
                  <div className="grid gap-4 md:grid-cols-3">
                    {activityOptions.map((activity) => {
                      const active = selectedActivities.includes(activity.name);
                      return (
                        <button key={activity.name} type="button" onClick={() => setSelectedActivities((prev) => prev.includes(activity.name) ? prev.filter((item) => item !== activity.name) : [...prev, activity.name])} className={`rounded-[28px] border p-5 text-left transition ${active ? "border-blue-600 bg-blue-600 text-white shadow-xl" : "border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50"}`}>
                          <p className="text-lg font-extrabold">{activity.name}</p>
                          <p className={`mt-3 text-sm ${active ? "text-blue-100" : "text-slate-500"}`}>Rs. {activity.price.toLocaleString()} per traveler</p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-4 text-sm text-slate-500">Select one or more activities for the final itinerary.</p>
                </div>
              ) : null}

              {step === 4 ? (
                <div className="space-y-8">
                  <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-6">
                    <h3 className="text-2xl font-extrabold text-slate-900">Trip Summary</h3>
                    <div className="mt-6 grid gap-4 md:grid-cols-2">
                      <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Destination</p><p className="mt-2 font-bold text-slate-900">{destination}</p></div>
                      <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Dates</p><p className="mt-2 font-bold text-slate-900">{traveler.travelDate || "Select date"}</p></div>
                      <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Travelers</p><p className="mt-2 font-bold text-slate-900">{traveler.travelerCount}</p></div>
                      {isCustom && (
                        <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Transport</p><p className="mt-2 font-bold text-slate-900">{transport}</p></div>
                      )}
                      {isCustom && (
                        <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Hotel</p><p className="mt-2 font-bold text-slate-900">{hotelTier} / {roomType}</p></div>
                      )}
                      {isCustom && (
                        <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Meals</p><p className="mt-2 font-bold text-slate-900">{mealPreference}</p></div>
                      )}
                      {isCustom && (
                        <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Target Budget</p><p className="mt-2 font-bold text-blue-600">Rs. {Number(traveler.budget || pricing.total).toLocaleString()}</p></div>
                      )}
                      {isCustom && (
                        <div className="rounded-2xl bg-white p-4"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Activities</p><p className="mt-2 font-bold text-slate-900">{selectedActivities.join(", ") || "None selected"}</p></div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[28px] border border-slate-200 bg-white p-6">
                    <h3 className="text-2xl font-extrabold text-slate-900">Payment Method</h3>
                    <div className="mt-5 grid gap-4 md:grid-cols-3">
                      {[
                        { value: "ESEWA", label: "Pay with eSewa", desc: "Secure advance payment for instant confirmation." },
                        { value: "KHALTI", label: "Pay with Khalti", desc: "Secure advance payment using Khalti Wallet." }
                      ].map((option) => (
                        <button key={option.value} type="button" onClick={() => setPaymentMethod(option.value)} className={`rounded-[24px] border p-5 text-left transition ${paymentMethod === option.value ? "border-blue-600 bg-blue-600 text-white shadow-xl" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 hover:bg-blue-50"}`}>
                          <div className="flex items-center gap-3 text-lg font-bold"><CreditCard className="h-5 w-5" />{option.label}</div>
                          <p className={`mt-2 text-sm ${paymentMethod === option.value ? "text-blue-100" : "text-slate-600"}`}>{option.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[28px] border border-rose-100 bg-rose-50/50 p-6 mt-8">
                    <h3 className="text-2xl font-extrabold text-rose-900 flex items-center gap-2">
                      📜 Cancellation & Refund Policy
                    </h3>
                    <div className="mt-4 text-sm text-rose-800 space-y-2 leading-relaxed">
                      {isCustom ? (
                        <>
                          <p>For custom trips, cancellation refund rules depend on the review state:</p>
                          <ul className="list-disc pl-5 space-y-1 font-semibold">
                            <li>Before admin confirmation: <strong>100% refund</strong> of advance</li>
                            <li>After admin confirmation: <strong>50% refund</strong> of advance</li>
                            <li>After itinerary finalized & hotels booked: <strong>No refund</strong></li>
                          </ul>
                        </>
                      ) : (
                        <>
                          <p>For fixed packages, cancellation refund rules are calculated based on travel date:</p>
                          <ul className="list-disc pl-5 space-y-1 font-semibold">
                            <li>More than 7 days before trip: <strong>80% refund</strong></li>
                            <li>3 to 7 days before trip: <strong>50% refund</strong></li>
                            <li>Less than 3 days before trip: <strong>No refund</strong></li>
                          </ul>
                        </>
                      )}
                      <p className="text-xs text-rose-600 mt-3 italic">
                        * Refund calculations are done automatically when you request cancellation via your Trips panel.
                      </p>
                    </div>

                    <label className="mt-6 flex items-start gap-2.5 text-sm text-rose-955 font-bold cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={policyAccepted}
                        onChange={(e) => setPolicyAccepted(e.target.checked)}
                        className="mt-1 rounded border-rose-300 text-rose-600 focus:ring-rose-500 h-4 w-4"
                      />
                      <span>I have read and accept the Refund & Cancellation Policy.</span>
                    </label>
                  </div>
                </div>
              ) : null}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6">
                <button type="button" onClick={goBack} className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>

                {step < stageLabels.length - 1 ? (
                  <button type="button" onClick={goNext} className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-blue-700">
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button type="button" onClick={submitBooking} disabled={submitting} className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:from-blue-700 hover:to-blue-800 disabled:cursor-not-allowed disabled:opacity-70">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                    {isCustom ? "Submit Booking Request" : "Proceed to Advance Payment"}
                  </button>
                )}
              </div>
            </div>

            <aside className="space-y-6">
              <div className="rounded-[32px] border border-blue-100 bg-white p-6 shadow-[0_24px_70_36px_rgba(15,23,42,0.22)]">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-700">Selected Package</p>
                <h3 className="mt-3 text-3xl font-extrabold text-slate-900">{packageData.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">{safeDescription}</p>
                
                {bookingMode === "direct" && packageData.hotelDetails && (
                  <div className="mt-6 rounded-2xl bg-amber-50 p-4 border border-amber-100">
                    <p className="text-xs font-bold text-amber-800 uppercase tracking-widest flex items-center gap-2"><Hotel className="h-3 w-3" /> Accommodation Info</p>
                    <p className="mt-2 text-sm text-amber-900 leading-relaxed">
                      {typeof packageData.hotelDetails === 'string' ? packageData.hotelDetails : JSON.stringify(packageData.hotelDetails)}
                    </p>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  {normalizedHighlights.map((item) => (
                    <span key={item} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{item}</span>
                  ))}
                </div>
              </div>

              <div className="rounded-[32px] border border-slate-200 bg-slate-950 p-6 text-white shadow-[0_24px_70px_-36px_rgba(15,23,42,0.45)]">
                <h3 className="text-2xl font-extrabold">Price Breakdown</h3>
                <div className="mt-6 space-y-4 text-sm">
                  <div className="flex items-center justify-between"><span>Package Price</span><span>Rs. {pricing.packagePrice.toLocaleString()}</span></div>
                  {isCustom && (
                    <>
                      <div className="flex items-center justify-between"><span>Transport</span><span>Rs. {pricing.transportPrice.toLocaleString()}</span></div>
                      <div className="flex items-center justify-between"><span>Hotel Upgrade</span><span>Rs. {pricing.hotelPrice.toLocaleString()}</span></div>
                      <div className="flex items-center justify-between"><span>Activities</span><span>Rs. {pricing.activityPrice.toLocaleString()}</span></div>
                    </>
                  )}
                  <div className="border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-blue-300">
                      <span>Total Price</span>
                      <span>Rs. {pricing.total.toLocaleString()}</span>
                    </div>
                    {!isCustom && (
                      <div className="mt-3 flex items-center justify-between text-lg font-extrabold text-white">
                        <span>Advance to Pay</span>
                        <span>Rs. {resolveAdvanceAmount(packageData, pricing.total).toLocaleString()}</span>
                      </div>
                    )}
                    {isCustom && (
                      <div className="mt-3 text-xs italic text-blue-200">Price and advance will be finalized by admin</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-[32px] border border-slate-200 bg-white p-6">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Itinerary Preview</p>
                <div className="mt-5 space-y-3">
                  {itinerary.map((item, idx) => {
                    const title = typeof item === 'string' ? item : item.title;
                    const desc = typeof item === 'string' ? '' : item.description;
                    return (
                      <div key={idx} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
                        <CheckCircle2 className="mt-1 h-5 w-5 text-blue-600 shrink-0" />
                        <div>
                          <span className="text-sm font-bold text-slate-900 block">{title}</span>
                          {desc && <span className="text-sm leading-6 text-slate-600 mt-1 block">{desc}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {customPlan ? (
                <div className="rounded-[32px] border border-emerald-100 bg-emerald-50 p-6">
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">Custom Brief</p>
                  <div className="mt-4 grid gap-3 text-sm text-emerald-900">
                    <div className="flex items-center gap-2"><UserRound className="h-4 w-4" /> {customPlan.travelType} trip</div>
                    <div className="flex items-center gap-2"><Calendar className="h-4 w-4" /> {customPlan.travelDays} days</div>
                    <div className="flex items-center gap-2"><Wallet className="h-4 w-4" /> Rs. {Number(customPlan.budget || 0).toLocaleString()} target budget</div>
                    <div className="flex items-center gap-2"><Route className="h-4 w-4" /> {customPlan.recommendedPlan}</div>
                  </div>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
