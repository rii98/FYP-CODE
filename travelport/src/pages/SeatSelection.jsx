import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Clock, MapPin, CheckCircle, Mail, Phone, User, Wallet, Star, MessageSquare } from "lucide-react";
import { seatsAPI, bookingsAPI, authAPI } from "../utils/api";
import { formatPhoneForForm } from "../utils/validation";
import { generateAndPrintTicket } from "../utils/ticket";
import { toast } from 'react-toastify';

const DUMMY_REVIEWS = [
  {
    id: 1,
    name: "Sarah Pradhan",
    email: "sarah.traveler@gmail.com",
    avatar: "https://randomuser.me/api/portraits/women/44.jpg",
    rating: 5,
    title: "Smooth ride and clean seats",
    review:
      "The bus left on time, the seats were clean, and the staff handled boarding well. I would book this route again.",
    tripLabel: "Kathmandu to Pokhara"
  },
  {
    id: 2,
    name: "Aarav Gautam",
    email: "aarav.gautam.travel@gmail.com",
    avatar: "https://randomuser.me/api/portraits/men/32.jpg",
    rating: 4,
    title: "Easy booking and helpful updates",
    review:
      "Seat selection was simple and I liked seeing the live tracking details before booking. Boarding could be a little faster.",
    tripLabel: "Tourist day bus"
  }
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


export default function SeatSelection() {
  const location = useLocation();
  const navigate = useNavigate();

  // Trip Info
  const tripType = location.state?.tripType || "one-way";
  const outboundBus = location.state?.outboundBus || (tripType === 'one-way' ? location.state?.bus : null);
  const returnBus = location.state?.returnBus || null;

  // Current View State
  const [currentLeg, setCurrentLeg] = useState("outbound"); // outbound, return
  const [currentBus, setCurrentBus] = useState(outboundBus);
  const [scheduleId, setScheduleId] = useState(outboundBus?.id);

  // Seat Data
  const [bookedSeats, setBookedSeats] = useState([]);
  const [unavailableSeats, setUnavailableSeats] = useState([]); // Damaged/Blocked
  const [totalSeats, setTotalSeats] = useState(45);
  const [loading, setLoading] = useState(false);

  // Selection State
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerDetails, setPassengerDetails] = useState({});
  const [contactDetails, setContactDetails] = useState({ name: '', email: '', phone: '' });
  const [paymentMethod, setPaymentMethod] = useState("DEMO_CASH");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [averageRating, setAverageRating] = useState(4.5);
  const [reviewsCount, setReviewsCount] = useState(0);

  useEffect(() => {
    const fetchReviews = async () => {
      if (!currentBus?.busId) return;
      try {
        const res = await fetch(`https://fyp-code-backend.onrender.com/api/reviews/bus/${currentBus.busId}`);
        const data = await res.json();
        if (data.success) {
          setReviews(data.data.reviews || []);
          setAverageRating(data.data.rating || 0);
          setReviewsCount(data.data.reviewsCount || 0);
        }
      } catch (err) {
        console.error("Error fetching reviews:", err);
      }
    };
    fetchReviews();
  }, [currentBus?.busId]);

  const REVIEWS_PER_PAGE = 3;
  const totalReviewPages = Math.ceil(reviews.length / REVIEWS_PER_PAGE);
  const paginatedReviews = reviews.slice((reviewPage - 1) * REVIEWS_PER_PAGE, reviewPage * REVIEWS_PER_PAGE);

  // Stored Outbound Selection (for Round Trip)
  const [outboundSelection, setOutboundSelection] = useState(null);

  useEffect(() => {
    if (!currentBus) {
      navigate('/buses');
    }
    setTotalSeats(currentBus?.totalSeats || 45);
    setScheduleId(currentBus?.id);
  }, [currentBus, navigate]);

  // Keep a ref of the current selection + schedule so cleanup handlers (which
  // run once) always see the latest values when releasing held seats.
  const selectedSeatsRef = useRef([]);
  const scheduleIdRef = useRef(null);
  useEffect(() => { selectedSeatsRef.current = selectedSeats; }, [selectedSeats]);
  useEffect(() => { scheduleIdRef.current = scheduleId; }, [scheduleId]);

  // Reusable seat-availability loader (used on mount and for live polling).
  const refreshSeats = useCallback(async ({ withSpinner = false } = {}) => {
    if (!scheduleId) return;
    try {
      if (withSpinner) setLoading(true);
      const response = await seatsAPI.getBySchedule(scheduleId);
      if (response.success) {
        setBookedSeats(response.data.bookedSeats || []);
        setUnavailableSeats(response.data.unavailableSeats || []);
        setTotalSeats(response.data.totalSeats || currentBus?.totalSeats || 45);
      }
    } catch (error) {
      console.error("Error fetching seats:", error);
      if (withSpinner) toast.error("Failed to load seats");
    } finally {
      if (withSpinner) setLoading(false);
    }
  }, [scheduleId, currentBus]);

  // Initial load.
  useEffect(() => {
    refreshSeats({ withSpinner: true });
  }, [refreshSeats]);

  // Live polling so seats locked/booked by other travelers appear in near
  // real-time while this user is choosing.
  useEffect(() => {
    if (!scheduleId) return undefined;
    const interval = setInterval(() => refreshSeats(), 12000);
    return () => clearInterval(interval);
  }, [scheduleId, refreshSeats]);

  // Heartbeat: re-affirm the hold on selected seats (for both round-trip legs)
  // before it expires, so the user keeps their seats while filling in details.
  const outboundSelectionRef = useRef(null);
  useEffect(() => { outboundSelectionRef.current = outboundSelection; }, [outboundSelection]);

  useEffect(() => {
    const legs = [];
    if (scheduleId && selectedSeats.length > 0) legs.push([scheduleId, selectedSeats]);
    if (outboundSelection?.scheduleId && outboundSelection.selectedSeats?.length > 0) {
      legs.push([outboundSelection.scheduleId, outboundSelection.selectedSeats]);
    }
    if (legs.length === 0) return undefined;
    const interval = setInterval(() => {
      legs.forEach(([sid, seats]) => seatsAPI.lock(sid, seats).catch(() => {}));
    }, 4 * 60 * 1000);
    return () => clearInterval(interval);
  }, [scheduleId, selectedSeats, outboundSelection]);

  // Release any held seats when leaving the page / closing the tab.
  useEffect(() => {
    const releaseHeld = () => {
      const sched = scheduleIdRef.current;
      const seats = selectedSeatsRef.current;
      if (sched && seats.length > 0) {
        seatsAPI.release(sched, seats).catch(() => {});
      }
      const out = outboundSelectionRef.current;
      if (out?.scheduleId && out.selectedSeats?.length > 0) {
        seatsAPI.release(out.scheduleId, out.selectedSeats).catch(() => {});
      }
    };
    window.addEventListener("beforeunload", releaseHeld);
    return () => {
      window.removeEventListener("beforeunload", releaseHeld);
      releaseHeld();
    };
  }, []);

  // Generate seat layout
  const isSleeper = currentBus?.busType?.includes("Sleeper");
  const seatsPerRow = isSleeper ? 2 : 3;
  const totalRows = Math.ceil(totalSeats / (seatsPerRow * 2));

  const generateSeats = () => {
    const seats = [];
    let seatNumber = 1;
    for (let row = 1; row <= totalRows; row++) {
      const leftSeats = [];
      const rightSeats = [];

      for (let i = 0; i < seatsPerRow; i++) {
        if (seatNumber <= totalSeats) leftSeats.push(seatNumber++);
        if (seatNumber <= totalSeats) rightSeats.push(seatNumber++);
      }
      seats.push({ row, left: leftSeats, right: rightSeats });
    }
    return seats;
  };
  const seats = generateSeats();

  const isSeatBooked = (seatNum) => bookedSeats.includes(seatNum);
  const isSeatUnavailable = (seatNum) => unavailableSeats.some(s => s.seatNumber === seatNum);
  const isSeatSelected = (seatNum) => selectedSeats.includes(seatNum);

  const [lockingSeat, setLockingSeat] = useState(null);

  const toggleSeat = async (seatNum) => {
    if (isSeatBooked(seatNum) || isSeatUnavailable(seatNum) || lockingSeat) return;

    if (isSeatSelected(seatNum)) {
      // Deselect: drop locally and release the hold on the server.
      setSelectedSeats(selectedSeats.filter(s => s !== seatNum));
      const updated = { ...passengerDetails };
      delete updated[seatNum];
      setPassengerDetails(updated);
      if (scheduleId) {
        seatsAPI.release(scheduleId, [seatNum]).catch(() => {});
      }
      return;
    }

    // Select: hold the seat on the server first so two users can't grab it.
    try {
      setLockingSeat(seatNum);
      const res = await seatsAPI.lock(scheduleId, [seatNum]);
      if (res.success) {
        setSelectedSeats([...selectedSeats, seatNum].sort((a, b) => a - b));
        setPassengerDetails({
          ...passengerDetails,
          [seatNum]: { name: "", age: "", gender: "" }
        });
        if (res.data) {
          setBookedSeats(res.data.bookedSeats || []);
          setUnavailableSeats(res.data.unavailableSeats || []);
        }
      }
    } catch (error) {
      // Seat was just taken by someone else — refresh the map so it shows red.
      const summary = error?.raw?.data;
      if (summary) {
        setBookedSeats(summary.bookedSeats || []);
        setUnavailableSeats(summary.unavailableSeats || []);
      } else {
        refreshSeats();
      }
      toast.error(error?.message || "That seat was just taken. Please pick another.");
    } finally {
      setLockingSeat(null);
    }
  };

  const updatePassengerDetail = (seatNum, field, value) => {
    setPassengerDetails({
      ...passengerDetails,
      [seatNum]: {
        ...passengerDetails[seatNum],
        [field]: value
      }
    });
  };

  const validateSelection = () => {
    if (selectedSeats.length === 0) {
      toast.warning("Please select at least one seat");
      return false;
    }
    const allDetailsFilled = selectedSeats.every(seatNum => {
      const details = passengerDetails[seatNum];
      return details && details.name && details.age && details.gender;
    });
    if (!allDetailsFilled) {
      toast.warning("Please fill in all passenger details");
      return false;
    }

    // Validate Contact Details (Only for final step)
    if (!(tripType === 'round-trip' && currentLeg === 'outbound')) {
      const { name, email, phone } = contactDetails;

      if (!name || !email || !phone) {
        toast.warning("Please fill in all contact details");
        return false;
      }

      // Email Validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        toast.warning("Please enter a valid email address");
        return false;
      }

      // Phone Validation (10 digits)
      const phoneRegex = /^\d{10}$/;
      if (!phoneRegex.test(phone)) {
        toast.warning("Please enter a valid 10-digit phone number");
        return false;
      }
    }
    return true;
  };

  const fillContactFromProfile = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      if (!response.success || !response.data) {
        toast.error("Could not load your profile details");
        return;
      }

      if (!response.data.phone) {
        toast.warning("Add a phone number to your profile first");
        return;
      }

      setContactDetails({
        name: response.data.name || "",
        email: response.data.email || "",
        phone: formatPhoneForForm(response.data.phone),
      });
      toast.success("Contact details filled from your profile");
    } catch (error) {
      toast.error(error.message || "Could not load profile details");
    }
  };

  const handleProceed = async () => {
    if (!validateSelection()) return;

    // Check Login
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error("Log in to continue");
      navigate("/login", { state: { from: location } });
      return;
    }

    if (!(tripType === 'round-trip' && currentLeg === 'outbound') && !policyAccepted) {
      toast.warning("Please read and accept the Refund & Cancellation Policy first");
      return;
    }

    // Handle Round Trip Flow
    if (tripType === 'round-trip' && currentLeg === 'outbound') {
      // Save Outbound and Move to Return
      setOutboundSelection({
        scheduleId,
        selectedSeats,
        passengerDetails
      });

      // Switch to Return
      setCurrentLeg('return');
      setCurrentBus(returnBus);
      setSelectedSeats([]);
      setPassengerDetails({});
      window.scrollTo(0, 0);
      toast.info("Now select seats for return journey");
      return;
    }

    // Final Booking Execution
    try {
      setLoading(true);

      if (tripType === "round-trip") {
        const response = await bookingsAPI.createRoundTrip({
          outbound: {
            scheduleId: outboundSelection.scheduleId,
            seatNumbers: outboundSelection.selectedSeats,
            passengerDetails: outboundSelection.selectedSeats.map((num) => outboundSelection.passengerDetails[num]),
          },
          return: {
            scheduleId,
            seatNumbers: selectedSeats,
            passengerDetails: selectedSeats.map((num) => passengerDetails[num]),
          },
          contactName: contactDetails.name,
          contactEmail: contactDetails.email,
          contactPhone: contactDetails.phone,
          paymentMethod,
        });

        if (!response.success) {
          throw new Error(response.message || "Round trip booking failed");
        }

        const esewaPayload = response.data?.payment?.esewaPayload;
        const khaltiPaymentUrl = response.data?.payment?.paymentUrl;

        if (paymentMethod === "KHALTI" && khaltiPaymentUrl) {
          toast.success("Redirecting to Khalti for payment...");
          window.location.href = khaltiPaymentUrl;
          return;
        }

        if (paymentMethod === "ESEWA" && esewaPayload) {
          submitEsewaPayment(esewaPayload);
          return;
        }

        generateAndPrintTicket(
          [response.data?.outbound, response.data?.return],
          { total: response.data?.totalPrice }
        );
        toast.success(`Round trip confirmed! Rs. ${response.data.totalPrice} is payable on board (cash). Confirmation emails have been sent.`);
        navigate("/profile", { state: { tab: "bookings" } });
        return;
      }

      const response = await bookingsAPI.create({
        scheduleId,
        seatNumbers: selectedSeats,
        passengerDetails: selectedSeats.map((num) => passengerDetails[num]),
        contactName: contactDetails.name,
        contactEmail: contactDetails.email,
        contactPhone: contactDetails.phone,
        paymentMethod,
      });

      if (!response.success) {
        throw new Error(response.message || "Booking failed");
      }

      const esewaPayload = response.data?.payment?.esewaPayload;
      const khaltiPaymentUrl = response.data?.payment?.paymentUrl;

      if (paymentMethod === "KHALTI" && khaltiPaymentUrl) {
        toast.success("Redirecting to Khalti for payment...");
        window.location.href = khaltiPaymentUrl;
        return;
      }

      if (paymentMethod === "ESEWA" && esewaPayload) {
        submitEsewaPayment(esewaPayload);
        return;
      }

      generateAndPrintTicket([response.data], { total: response.data?.totalPrice });
      toast.success(`Booking confirmed! Rs. ${response.data.totalPrice} is payable on board (cash). A confirmation email has been sent.`);
      navigate("/profile", { state: { tab: "bookings" } });
    } catch (error) {
      toast.error(error.message || "Booking failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const totalPrice =
    tripType === "round-trip" && currentLeg === "return" && outboundSelection
      ? (outboundBus?.price || 0) * outboundSelection.selectedSeats.length +
        (currentBus?.price || 0) * selectedSeats.length
      : (currentBus?.price || 0) * selectedSeats.length;

  return (
    <div className="bg-gradient-to-b from-blue-50 to-gray-50 min-h-screen pb-20">
      {/* Header */}
      <div className={`text-white py-6 ${currentLeg === 'return' ? 'bg-gradient-to-br from-green-700 via-green-600 to-green-800' : 'bg-gradient-to-br from-blue-700 via-blue-600 to-blue-800'}`}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-between items-center">
            <button
              onClick={() => {
                if (currentLeg === 'return') {
                  // Go back to Outbound View
                  setCurrentLeg('outbound');
                  setCurrentBus(outboundBus);
                  // Restore Outbound Selection
                  if (outboundSelection) {
                    setSelectedSeats(outboundSelection.selectedSeats);
                    setPassengerDetails(outboundSelection.passengerDetails);
                  }
                } else {
                  navigate(-1);
                }
              }}
              className="flex items-center gap-2 text-white hover:text-blue-200 mb-4 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="font-semibold">{currentLeg === 'return' ? 'Back to Outbound' : 'Back to Search'}</span>
            </button>
            <div className="bg-white/20 px-3 py-1 rounded-full text-sm font-bold">
              {tripType === 'round-trip' ? (currentLeg === 'outbound' ? 'Outbound Journey' : 'Return Journey') : 'One Way Trip'}
            </div>
          </div>

          <h1 className="text-3xl md:text-4xl font-extrabold mb-2">Select Your Seats</h1>
          <div className="flex flex-wrap items-center gap-4 text-blue-100">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span className="font-semibold">{currentBus?.busName}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>{currentBus?.departure} - {currentBus?.arrival}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 mt-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Seat Map */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-lg p-6 md:p-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Choose Your Seats</h2>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-6 mb-6 p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-green-500 rounded border-2 border-green-600"></div>
                  <span className="text-sm font-medium text-gray-700">Available</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-600 rounded border-2 border-blue-700"></div>
                  <span className="text-sm font-medium text-gray-700">Selected</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-yellow-400 rounded border-2 border-yellow-500"></div>
                  <span className="text-sm font-medium text-gray-700">Booked</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-gray-400 rounded border-2 border-gray-500"></div>
                  <span className="text-sm font-medium text-gray-700">Unavailable</span>
                </div>
              </div>

              {/* Driver/Steering */}
              <div className="text-center mb-4">
                <div className="inline-block bg-gray-200 px-6 py-2 rounded-lg">
                  <span className="text-sm font-semibold text-gray-600">🚌 Driver</span>
                </div>
              </div>

              {/* Seat Layout */}
              <div className="space-y-4">
                {seats.map((rowData) => (
                  <div key={rowData.row} className="flex items-center justify-between gap-4">
                    {/* Left Side */}
                    <div className="flex gap-2">
                      {rowData.left.map((seatNum) => (
                        <button
                          key={seatNum}
                          onClick={() => toggleSeat(seatNum)}
                          disabled={isSeatBooked(seatNum) || isSeatUnavailable(seatNum)}
                          className={`w-12 h-12 rounded-lg font-semibold text-sm transition-all ${isSeatUnavailable(seatNum)
                            ? "bg-gray-400 border-2 border-gray-500 cursor-not-allowed text-white opacity-50" // Grey for Unavailable/Damaged
                            : isSeatBooked(seatNum)
                              ? "bg-yellow-400 border-2 border-yellow-500 cursor-not-allowed text-white" // Yellow for Booked
                              : isSeatSelected(seatNum)
                                ? "bg-blue-600 border-2 border-blue-700 text-white hover:bg-blue-700"
                                : "bg-green-500 border-2 border-green-600 text-white hover:bg-green-600"
                            }`}
                        >
                          {seatNum}
                        </button>
                      ))}
                    </div>

                    {/* Aisle */}
                    <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>

                    {/* Right Side */}
                    <div className="flex gap-2">
                      {rowData.right.map((seatNum) => (
                        <button
                          key={seatNum}
                          onClick={() => toggleSeat(seatNum)}
                          disabled={isSeatBooked(seatNum) || isSeatUnavailable(seatNum)}
                          className={`w-12 h-12 rounded-lg font-semibold text-sm transition-all ${isSeatUnavailable(seatNum)
                            ? "bg-gray-400 border-2 border-gray-500 cursor-not-allowed text-white opacity-50"
                            : isSeatBooked(seatNum)
                              ? "bg-yellow-400 border-2 border-yellow-500 cursor-not-allowed text-white"
                              : isSeatSelected(seatNum)
                                ? "bg-blue-600 border-2 border-blue-700 text-white hover:bg-blue-700"
                                : "bg-green-500 border-2 border-green-600 text-white hover:bg-green-600"
                            }`}
                        >
                          {seatNum}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Passenger Details Form */}
              {selectedSeats.length > 0 && (
                <div className="mt-8 pt-6 border-t border-gray-200">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Passenger Details</h3>
                  <div className="space-y-4">
                    {selectedSeats.map((seatNum) => (
                      <div key={seatNum} className="bg-gray-50 p-4 rounded-xl">
                        <h4 className="font-semibold text-gray-800 mb-3">Seat {seatNum}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <input
                            type="text"
                            placeholder="Full Name"
                            value={passengerDetails[seatNum]?.name || ""}
                            onChange={(e) => updatePassengerDetail(seatNum, "name", e.target.value)}
                            className="px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 focus:outline-none"
                          />
                          <input
                            type="number"
                            placeholder="Age"
                            min="1"
                            max="120"
                            value={passengerDetails[seatNum]?.age || ""}
                            onChange={(e) => updatePassengerDetail(seatNum, "age", e.target.value)}
                            className="px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 focus:outline-none"
                          />
                          <select
                            value={passengerDetails[seatNum]?.gender || ""}
                            onChange={(e) => updatePassengerDetail(seatNum, "gender", e.target.value)}
                            className="px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-blue-500 focus:outline-none"
                          >
                            <option value="">Select Gender</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contact Details Form (Only in Final Step) */}
              {selectedSeats.length > 0 && !(tripType === 'round-trip' && currentLeg === 'outbound') && (
                <div className="mt-8 pt-6 border-t border-gray-200">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-xl font-bold text-gray-800">Contact Information</h3>
                    <button
                      type="button"
                      onClick={fillContactFromProfile}
                      className="rounded-full border border-blue-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-700 transition hover:bg-blue-50"
                    >
                      Same as profile
                    </button>
                  </div>
                  <div className="bg-blue-50 p-6 rounded-xl border border-blue-100">
                     <p className="text-sm text-gray-600 mb-4">Your ticket will be sent to these details.</p>
                     <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                       <div className="relative">
                         <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                         <input
                           type="text"
                           placeholder="Contact Name"
                           value={contactDetails.name}
                           onChange={(e) => setContactDetails({ ...contactDetails, name: e.target.value })}
                           className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-white focus:border-blue-500 focus:outline-none bg-white"
                         />
                       </div>
                       <div className="relative">
                         <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                         <input
                           type="email"
                           placeholder="Email Address"
                           value={contactDetails.email}
                           onChange={(e) => setContactDetails({ ...contactDetails, email: e.target.value })}
                           className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-white focus:border-blue-500 focus:outline-none bg-white"
                         />
                       </div>
                       <div className="relative">
                         <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                         <input
                           type="tel"
                           placeholder="Phone Number"
                           value={contactDetails.phone}
                           onChange={(e) => setContactDetails({ ...contactDetails, phone: e.target.value })}
                           className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-white focus:border-blue-500 focus:outline-none bg-white"
                         />
                       </div>
                     </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Booking Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-lg p-6 sticky top-6">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Booking Summary</h3>

              <div className="space-y-4 mb-6">
                <div>
                  <p className="text-sm text-gray-600">Bus</p>
                  <p className="font-semibold text-gray-800">{currentBus?.busName}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Route</p>
                  <p className="font-semibold text-gray-800">{currentBus?.route}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Date & Time</p>
                  <p className="font-semibold text-gray-800">{currentBus?.departure} - {currentBus?.arrival}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Selected Seats</p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {selectedSeats.length > 0 ? (
                      selectedSeats.map((seat) => (
                        <span key={seat} className="bg-blue-100 text-blue-700 px-3 py-1 rounded-lg font-semibold">
                          {seat}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400">No seats selected</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4 mb-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-600">Seats ({selectedSeats.length})</span>
                  <span className="font-semibold text-gray-800">Rs. {currentBus?.price} × {selectedSeats.length}</span>
                </div>
                <div className="flex justify-between items-center text-lg font-bold text-gray-800 pt-2 border-t border-gray-200">
                  <span>Total</span>
                  <span className="text-blue-600">Rs. {totalPrice}</span>
                </div>
              </div>

              <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-center gap-2 mb-3 text-blue-800 font-semibold">
                  <Wallet className="w-4 h-4" /> Payment Method
                </div>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer font-bold">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="DEMO_CASH"
                      checked={paymentMethod === "DEMO_CASH"}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    Cash Booking (Pay at Station)
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer font-bold">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="ESEWA"
                      checked={paymentMethod === "ESEWA"}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    eSewa (Instant Online Payment)
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer font-bold">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="KHALTI"
                      checked={paymentMethod === "KHALTI"}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    Khalti (Instant Online Payment)
                  </label>
                </div>
              </div>

              {!(tripType === 'round-trip' && currentLeg === 'outbound') && (
                <div className="mb-6 rounded-xl border border-rose-100 bg-rose-50/50 p-4">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-rose-800 mb-2">
                    📜 Cancellation & Refund Policy
                  </h4>
                  <div className="text-xs text-rose-700 space-y-1.5 leading-relaxed">
                    <p>Please review our policy carefully before completing payment:</p>
                    <ul className="list-disc pl-4 space-y-1 font-semibold">
                      <li>More than 48 hours before trip: <strong>90% refund</strong></li>
                      <li>24 to 48 hours before trip: <strong>50% refund</strong></li>
                      <li>Less than 24 hours before trip: <strong>No refund</strong></li>
                    </ul>
                    <p className="text-[10px] text-rose-600 mt-2">
                      * Admin approval is required for all cancellation refunds. Once approved, the amount will be refunded directly to your payment source.
                    </p>
                  </div>
                  
                  <label className="mt-4 flex items-start gap-2.5 text-xs text-rose-900 font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={policyAccepted}
                      onChange={(e) => setPolicyAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500 h-4 w-4"
                    />
                    <span>I have read and accept the Refund & Cancellation Policy.</span>
                  </label>
                </div>
              )}

              <button
                onClick={handleProceed}
                disabled={loading}
                className={`w-full text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all duration-200 flex items-center justify-center gap-2 ${loading ? 'bg-gray-400' : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800'}`}
              >
                {loading ? 'Processing...' : (tripType === 'round-trip' && currentLeg === 'outbound' ? 'Proceed to Return Bus' : `Confirm Booking (${paymentMethod === 'DEMO_CASH' ? 'Cash' : paymentMethod === 'ESEWA' ? 'eSewa' : 'Khalti'})`)}
                <CheckCircle className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <section className="mt-10">
          <div className="rounded-[28px] bg-white shadow-lg ring-1 ring-blue-100 overflow-hidden">
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-900 px-6 py-6 md:px-8">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-200">Traveler Reviews</p>
              <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-white">What passengers say about this bus journey</h2>
                  <p className="mt-2 max-w-2xl text-sm text-blue-100">
                    Real verified reviews submitted by passengers after completing their trips on this bus.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
                  <Star className="w-4 h-4 fill-yellow-300 text-yellow-300" />
                  <span>{averageRating ? `${averageRating.toFixed(1)} average rating` : "No rating"}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 bg-gradient-to-b from-blue-50/70 to-white p-6 md:p-8 lg:grid-cols-2">
              {reviews.length === 0 ? (
                <div className="col-span-full text-center py-12 rounded-[32px] bg-slate-50 border border-dashed border-blue-200 animate-fadeIn">
                  <MessageSquare className="h-8 w-8 text-blue-300 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-500">No reviews yet for this bus.</p>
                  <p className="text-xs text-slate-400 mt-1 font-medium">Only verified travelers who completed this trip can submit reviews.</p>
                </div>
              ) : (
                paginatedReviews.map((review) => (
                  <article
                    key={review.id}
                    className="group rounded-3xl border border-blue-100 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl animate-fadeIn"
                  >
                    <div className="flex items-start gap-4">
                      <div className="h-14 w-14 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-lg ring-2 ring-blue-200 shrink-0">
                        {review.user?.name ? review.user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : 'U'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-bold text-gray-900">{review.user?.name || 'Verified Traveler'}</h3>
                            <p className="text-xs text-gray-500">{new Date(review.createdAt).toLocaleDateString()}</p>
                          </div>
                          <div className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-amber-600">
                            {Array.from({ length: review.rating }).map((_, index) => (
                              <Star key={index} className="h-3.5 w-3.5 fill-current" />
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 rounded-2xl bg-blue-50 px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Trip Date</p>
                          <p className="mt-1 text-sm font-semibold text-blue-900">{new Date(review.createdAt).toLocaleDateString()}</p>
                        </div>

                        <p className="mt-4 text-sm leading-7 text-gray-600 italic">"{review.reviewText}"</p>
                      </div>
                    </div>
                  </article>
                ))
              )}

              {/* Reviews Pagination Controls */}
              {totalReviewPages > 1 && (
                <div className="col-span-full mt-6 flex justify-center items-center gap-2">
                  <button
                    onClick={() => setReviewPage(p => Math.max(1, p - 1))}
                    disabled={reviewPage === 1}
                    className={`h-9 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center border cursor-pointer ${
                      reviewPage === 1
                        ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                        : 'bg-white text-slate-700 hover:bg-blue-50 border-slate-200 hover:text-blue-600 shadow-sm'
                    }`}
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalReviewPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setReviewPage(page)}
                      className={`h-9 w-9 rounded-xl text-xs font-bold transition cursor-pointer ${
                        reviewPage === page
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 hover:text-blue-600 shadow-sm'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    onClick={() => setReviewPage(p => Math.min(totalReviewPages, p + 1))}
                    disabled={reviewPage === totalReviewPages}
                    className={`h-9 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center border cursor-pointer ${
                      reviewPage === totalReviewPages
                        ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                        : 'bg-white text-slate-700 hover:bg-blue-50 border-slate-200 hover:text-blue-600 shadow-sm'
                    }`}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
