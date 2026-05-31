import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle,
  Clock,
  Gauge,
  LocateFixed,
  MapPin,
  RefreshCw,
  Snowflake,
  Users,
  Wifi,
  Droplet,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { busesAPI, gpsAPI } from "../utils/api";
import { toast } from "react-toastify";
import LiveGoogleBusMap from "../components/tracking/LiveGoogleBusMap";
import GlassPanel from "../components/ui/GlassPanel";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import { BUS_SUGGESTIONS, CITY_IMAGE_MAP } from "../data/siteContent";

const FALLBACKS = {
  sleeper: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80",
  seater: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=1200&q=80",
  default: "https://images.unsplash.com/photo-1515165562835-c3b8c2b1be8b?auto=format&fit=crop&w=1200&q=80",
};

// A bus is considered "departed" exactly when its scheduled departure time
// passes in real time (no grace buffer) — a 2:00 PM bus shows as departed the
// moment the clock hits 2:00 PM. Matches the backend.
const DEPARTURE_BUFFER_MS = 0;

// Builds the actual departure Date from a bus's travel date + departure time.
const parseDepartureDateTime = (bus) => {
  if (!bus?.date) return null;
  const base = new Date(bus.date);
  if (Number.isNaN(base.getTime())) return null;

  const timeStr = String(bus.departure || "").trim();
  const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)?$/i);
  let hour = 0;
  let minutes = 0;
  if (match) {
    hour = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const ampm = match[3];
    if (ampm) {
      if (ampm.toUpperCase() === "PM" && hour < 12) hour += 12;
      if (ampm.toUpperCase() === "AM" && hour === 12) hour = 0;
    }
  } else {
    const parts = timeStr.split(":");
    if (parts.length >= 2) {
      hour = parseInt(parts[0], 10) || 0;
      minutes = parseInt(parts[1], 10) || 0;
    }
  }
  base.setHours(hour, minutes, 0, 0);
  return base;
};

// Real-time departed check: recomputed on the client against the live clock so a
// bus flips to "unavailable" the moment its (buffered) departure time passes,
// without needing a re-fetch. Falls back to the server flag if we can't parse.
const isBusDeparted = (bus, nowMs = Date.now(), bufferMs = DEPARTURE_BUFFER_MS) => {
  const departure = parseDepartureDateTime(bus);
  if (!departure) return Boolean(bus?.hasDeparted);
  return departure.getTime() <= nowMs - bufferMs;
};

export default function FindBus() {
  const navigate = useNavigate();
  const location = useLocation();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [returnDate, setReturnDate] = useState("");
  const [tripType, setTripType] = useState("one-way");
  const [outboundBuses, setOutboundBuses] = useState([]);
  const [returnBuses, setReturnBuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [showFeatured, setShowFeatured] = useState(true);
  const [bookingStep, setBookingStep] = useState(1);
  const [selectedOutboundBus, setSelectedOutboundBus] = useState(null);
  const [showReturnDateModal, setShowReturnDateModal] = useState(false);
  const [tempReturnDate, setTempReturnDate] = useState("");
  const [showDepartedBusModal, setShowDepartedBusModal] = useState(false);
  const [departedBusInfo, setDepartedBusInfo] = useState(null);
  const [autoSelectBusId, setAutoSelectBusId] = useState(null);

  const [expandedTrackId, setExpandedTrackId] = useState(null);
  const [liveGps, setLiveGps] = useState({});
  const [gpsHistory, setGpsHistory] = useState({});
  const [gpsLoadingId, setGpsLoadingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [fallbackReturnDate, setFallbackReturnDate] = useState("");
  const [now, setNow] = useState(Date.now());
  const defaultTravelDate = new Date().toISOString().split("T")[0];

  // Tick the clock every 30s so departed buses are marked in real time.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const searchReturnForDate = async (chosenDate) => {
    if (!chosenDate) {
      toast.error("Please pick a return date");
      return;
    }
    const originBus = selectedOutboundBus;
    const returnFrom = originBus?.to || originBus?.routeDetails?.to || to;
    const returnTo = originBus?.from || originBus?.routeDetails?.from || from;
    if (!returnFrom || !returnTo) {
      toast.error("Unable to determine the return route");
      return;
    }
    setLoading(true);
    try {
      const res = await busesAPI.search({ from: returnFrom, to: returnTo, date: chosenDate });
      if (res.success) {
        setReturnDate(chosenDate);
        setReturnBuses(dedupeSchedules(Array.isArray(res.data) ? res.data : res.data?.outbound || []));
        setCurrentPage(1);
      }
    } catch (error) {
      toast.error("Failed to fetch return buses for that date");
    } finally {
      setLoading(false);
    }
  };

  // Re-runs the current outbound search for a different date (used when every
  // bus on the searched date has already departed). Keeps the round-trip return
  // date sensibly ahead of the new outbound date.
  const searchOutboundForDate = (chosenDate) => {
    if (!chosenDate) {
      toast.error("Please pick a date");
      return;
    }
    if (!from || !to) {
      toast.error("Please choose a route first");
      return;
    }
    setDate(chosenDate);
    let newReturn = returnDate;
    if (tripType === "round-trip") {
      const ret = new Date(chosenDate);
      ret.setDate(ret.getDate() + 2);
      newReturn = ret.toISOString().split("T")[0];
      setReturnDate(newReturn);
    }
    executeSearch({ from, to, date: chosenDate, returnDate: newReturn, tripType });
  };

  // Jumps the outbound search to the day after the currently searched date.
  const searchNextDay = () => {
    const base = new Date(date || defaultTravelDate);
    base.setDate(base.getDate() + 1);
    searchOutboundForDate(base.toISOString().split("T")[0]);
  };

  useEffect(() => {
    if (autoSelectBusId && outboundBuses.length > 0) {
      const matched = outboundBuses.find(b => b.busId === autoSelectBusId || b.id === autoSelectBusId);
      if (matched && !isBusDeparted(matched)) {
        setAutoSelectBusId(null);
        handleBusSelect(matched);
      }
    }
  }, [outboundBuses, autoSelectBusId]);

  // Advanced Filtering and Sorting State
  const [sortBy, setSortBy] = useState("price"); // 'price', 'rating', 'duration', 'departure'
  const [filterBusType, setFilterBusType] = useState("all"); // 'all', 'sleeper', 'seater', 'semi-sleeper'
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const cityCoords = {
    kathmandu: { lat: 27.7172, lng: 85.324 },
    pokhara: { lat: 28.2096, lng: 83.9856 },
    chitwan: { lat: 27.5291, lng: 84.3542 },
    lumbini: { lat: 27.6792, lng: 83.507 },
    biratnagar: { lat: 26.4525, lng: 87.2718 },
    janakpur: { lat: 26.7288, lng: 85.9263 },
  };

  const dedupeSchedules = (items) => {
    const seen = new Set();
    return (items || []).filter((item) => {
      const key = `${item.id}-${item.busId}-${item.date}-${item.departure}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const clearSearchResults = () => {
    setBookingStep(1);
    setSelectedOutboundBus(null);
    setHasSearched(false);
    setCurrentPage(1);
    
    if (!from && !to) {
      loadFeaturedBuses(tripType);
    } else {
      setShowFeatured(false);
      setOutboundBuses([]);
      setReturnBuses([]);
    }
  };

  const handleReset = () => {
    setFrom("");
    setTo("");
    setDate(defaultTravelDate);
    setReturnDate("");
    setFilterBusType("all");
    setSelectedAmenities([]);
    setSortBy("price");
    setHasSearched(false);
    setShowFeatured(true);
    setBookingStep(1);
    setSelectedOutboundBus(null);
    setCurrentPage(1);
    loadFeaturedBuses(tripType, true);
  };

  const loadReturnPreview = async (outboundFrom, outboundTo, baseDate) => {
    if (!outboundFrom || !outboundTo) {
      setReturnBuses([]);
      return [];
    }
    const returnDay = new Date(baseDate || defaultTravelDate);
    returnDay.setDate(returnDay.getDate() + 2);
    try {
      const res = await busesAPI.search({
        from: outboundTo,
        to: outboundFrom,
        date: returnDay.toISOString().split("T")[0],
      });
      if (res.success) {
        const list = dedupeSchedules(Array.isArray(res.data) ? res.data : res.data?.outbound || []);
        setReturnBuses(list);
        return list;
      }
    } catch (error) {
      console.error(error);
    }
    return [];
  };

  // Guarantees a round trip always has a return leg: searches the reverse route
  // forward day-by-day from the requested date until it finds a date that has at
  // least one available (non-departed) return bus. Returns the buses + the date.
  const findAvailableReturnBuses = async (returnFrom, returnTo, startDateStr, maxDays = 30) => {
    if (!returnFrom || !returnTo) {
      return { buses: [], date: startDateStr };
    }
    let cursor = new Date(startDateStr || defaultTravelDate);
    if (Number.isNaN(cursor.getTime())) {
      cursor = new Date(defaultTravelDate);
    }
    // Never search a return date before today.
    const today = new Date(defaultTravelDate);
    if (cursor.getTime() < today.getTime()) {
      cursor = today;
    }

    for (let i = 0; i < maxDays; i += 1) {
      const dateStr = cursor.toISOString().split("T")[0];
      try {
        const res = await busesAPI.search({ from: returnFrom, to: returnTo, date: dateStr });
        if (res.success) {
          const list = dedupeSchedules(Array.isArray(res.data) ? res.data : res.data?.outbound || []);
          const available = list.filter((bus) => !isBusDeparted(bus, Date.now()));
          if (available.length > 0) {
            return { buses: list, date: dateStr };
          }
        }
      } catch (error) {
        // Ignore and try the next day.
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return { buses: [], date: startDateStr };
  };

  const loadFeaturedBuses = async (mode = tripType, force = false) => {
    if (location.state && !force) return;
    setLoading(true);
    try {
      const res = await busesAPI.search({});
      if (res.success) {
        const featured = dedupeSchedules(Array.isArray(res.data) ? res.data : []);
        setOutboundBuses(featured);
        setShowFeatured(true);
        setReturnBuses([]);

        if (mode === "round-trip" && featured.length > 0) {
          const sample = featured[0];
          const preview = await loadReturnPreview(sample.from, sample.to, sample.date || defaultTravelDate);
          // Guarantee the default round-trip view always has return options to
          // browse, even if the reverse-route preview comes back empty.
          if (!preview || preview.length === 0) {
            setReturnBuses(featured.filter((bus) => bus.id !== sample.id));
          }
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (location.state || hasSearched || (from && to)) return;
    loadFeaturedBuses(tripType);
  }, [location.state, tripType]);

  useEffect(() => {
    if (!location.state) return;
    const state = location.state;
    setFrom(state.from || "");
    setTo(state.to || "");
    setDate(state.date || defaultTravelDate);
    setReturnDate(state.returnDate || "");
    setTripType(state.tripType || "one-way");

    if (state.from && state.to) {
      executeSearch({
        from: state.from,
        to: state.to,
        date: state.date || defaultTravelDate,
        returnDate: state.returnDate || "",
        tripType: state.tripType || "one-way",
      });
    }
  }, [defaultTravelDate, location.state]);

  const executeSearch = async (params) => {
    setLoading(true);
    setBookingStep(1);
    setCurrentPage(1);
    setSelectedOutboundBus(null);
    setHasSearched(true);
    setShowFeatured(false);
    try {
      const res = await busesAPI.search({
        from: String(params.from || "").trim(),
        to: String(params.to || "").trim(),
        date: params.date,
        returnDate: params.tripType === "round-trip" ? params.returnDate : undefined,
      });
      if (res.success) {
        if (params.tripType === "round-trip") {
          const outbound = dedupeSchedules(res.data.outbound || []);
          let returnLeg = dedupeSchedules(res.data.return || []);
          setOutboundBuses(outbound);

          // If there are outbound buses but no available return buses on the
          // chosen date, search forward until we find a date that has return
          // buses, so a round trip is always completable.
          const availableReturn = returnLeg.filter((bus) => !isBusDeparted(bus, Date.now()));
          if (outbound.length > 0 && availableReturn.length === 0) {
            const found = await findAvailableReturnBuses(
              params.to,
              params.from,
              params.returnDate || params.date
            );
            if (found.buses.length > 0) {
              returnLeg = found.buses;
              if (found.date) setReturnDate(found.date);
            }
          }
          setReturnBuses(returnLeg);
        } else if (Array.isArray(res.data)) {
          setOutboundBuses(dedupeSchedules(res.data));
          setReturnBuses([]);
        } else {
          setOutboundBuses(dedupeSchedules(res.data?.outbound || []));
          setReturnBuses([]);
        }
      }
    } catch (error) {
      toast.error("Failed to fetch buses");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (!from || !to || !date) {
      toast.error("Please fill in all fields");
      return;
    }
    if (tripType === "round-trip" && !returnDate) {
      setTempReturnDate("");
      setShowReturnDateModal(true);
      return;
    }
    if (tripType === "round-trip" && returnDate < date) {
      toast.error("Return date must be after or equal to the outbound date");
      return;
    }
    executeSearch({ from, to, date, returnDate, tripType });
  };

  const handleBusSelect = async (bus) => {
    if (tripType === "one-way") {
      navigate("/seats", { state: { bus, scheduleId: bus.id, tripType: "one-way" } });
      return;
    }
    
    if (bookingStep === 1) {
      setSelectedOutboundBus(bus);
      setBookingStep(2);
      setCurrentPage(1);
      toast.info("Loading return options...");

      const returnFrom = bus.to || bus.routeDetails?.to || to || "";
      const returnTo = bus.from || bus.routeDetails?.from || from || "";

      // Reuse already-loaded return buses only after a real search (they're the
      // correct reverse route). In the featured view the list is a generic
      // fallback, so always fetch the actual reverse route below.
      const alreadyAvailable = hasSearched
        ? returnBuses.filter((b) => !isBusDeparted(b, Date.now()))
        : [];
      if (alreadyAvailable.length > 0) {
        toast.info("Now select your return bus");
        setHasSearched(true);
        setShowFeatured(false);
        return;
      }

      setLoading(true);
      try {
        // The return must leave on/after the outbound date; start searching there.
        const startDate = returnDate || bus.date || defaultTravelDate;
        const found = await findAvailableReturnBuses(returnFrom, returnTo, startDate);
        setReturnBuses(found.buses);
        if (found.date) setReturnDate(found.date);
        if (found.buses.length === 0) {
          toast.warn("No return buses found for this route on upcoming dates");
        }
      } catch (error) {
        toast.error("Failed to load return buses");
      } finally {
        setLoading(false);
        setHasSearched(true);
        setShowFeatured(false);
      }
      return;
    }

    navigate("/seats", {
      state: { outboundBus: selectedOutboundBus, returnBus: bus, tripType: "round-trip" },
    });
  };

  const refreshGps = async (scheduleId) => {
    try {
      setGpsLoadingId(scheduleId);
      const [liveRes, historyRes] = await Promise.all([
        gpsAPI.getLiveBySchedule(scheduleId),
        gpsAPI.getHistoryBySchedule(scheduleId),
      ]);
      if (liveRes.success) setLiveGps((prev) => ({ ...prev, [scheduleId]: liveRes.data.gps }));
      if (historyRes.success) setGpsHistory((prev) => ({ ...prev, [scheduleId]: historyRes.data || [] }));
    } catch (error) {
      toast.error("Unable to refresh GPS");
    } finally {
      setGpsLoadingId(null);
    }
  };

  const toggleTrackBus = async (bus) => {
    if (expandedTrackId === bus.id) {
      setExpandedTrackId(null);
      return;
    }
    setExpandedTrackId(bus.id);
    if (!liveGps[bus.id]) await refreshGps(bus.id);
  };

  useEffect(() => {
    if (!expandedTrackId) return undefined;
    const timer = setInterval(() => refreshGps(expandedTrackId), 6000);
    return () => clearInterval(timer);
  }, [expandedTrackId]);

  const getAmenityIcon = (amenity) => {
    const a = String(amenity).toLowerCase();
    if (a.includes("ac")) return <Snowflake className="h-4 w-4" />;
    if (a.includes("wifi")) return <Wifi className="h-4 w-4" />;
    if (a.includes("water")) return <Droplet className="h-4 w-4" />;
    return <CheckCircle className="h-4 w-4" />;
  };

  const getBusImage = (bus) => {
    if (bus?.image) return bus.image.startsWith("http") ? bus.image : `http://localhost:5001${bus.image}`;
    const busType = String(bus?.busType || "").toLowerCase();
    if (busType.includes("sleeper")) return FALLBACKS.sleeper;
    if (busType.includes("seater")) return FALLBACKS.seater;
    return FALLBACKS.default;
  };

  const currentBuses = bookingStep === 1 ? outboundBuses : returnBuses;

  // Count return buses that haven't departed yet (real time). For a round trip,
  // an outbound bus is only worth showing if a bookable return bus also exists.
  const availableReturnCount = useMemo(
    () => returnBuses.filter((bus) => !isBusDeparted(bus, now)).length,
    [returnBuses, now]
  );

  // Hide outbound buses when there's no available return bus for a round trip.
  // Only enforced once the user actually searches a route; the default
  // featured view always shows both going and returning buses.
  const roundTripBlocked =
    tripType === "round-trip" &&
    bookingStep === 1 &&
    hasSearched &&
    availableReturnCount === 0;

  // Visual Refresh trigger for loading feedback
  const triggerRefresh = (callback) => {
    setIsRefreshing(true);
    callback();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 500);
  };

  // Local Advanced Filtering and Sorting computation
  const processedBuses = useMemo(() => {
    let result = [...currentBuses];

    // 1. Bus Type Filter
    if (filterBusType !== "all") {
      result = result.filter(bus => 
        String(bus.busType || "").toLowerCase().includes(filterBusType.toLowerCase())
      );
    }

    // 2. Amenities Filter
    if (selectedAmenities.length > 0) {
      result = result.filter(bus => {
        const busAmenities = (bus.amenities || []).map(a => String(a).toLowerCase());
        return selectedAmenities.every(amenity => 
          busAmenities.some(ba => ba.includes(amenity.toLowerCase()))
        );
      });
    }

    // 3. Sorting
    if (sortBy === "price") {
      result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === "rating") {
      result.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (sortBy === "duration") {
      result.sort((a, b) => {
        const parseHrs = (d) => {
          const match = String(d).match(/(\d+(\.\d+)?)\s*hour/i);
          return match ? parseFloat(match[1]) : 99;
        };
        return parseHrs(a.duration) - parseHrs(b.duration);
      });
    } else if (sortBy === "departure") {
      result.sort((a, b) => {
        const parseTime = (t) => {
          const match = String(t).match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (!match) return 0;
          let hrs = parseInt(match[1], 10);
          const mins = parseInt(match[2], 10);
          const ampm = match[3].toUpperCase();
          if (ampm === "PM" && hrs < 12) hrs += 12;
          if (ampm === "AM" && hrs === 12) hrs = 0;
          return hrs * 60 + mins;
        };
        return parseTime(a.departure) - parseTime(b.departure);
      });
    }

    // 4. Always surface available (not-yet-departed) buses first, pushing
    // already-departed ones to the bottom. Array.sort is stable so the chosen
    // sort order above is preserved within each group.
    result.sort((a, b) => {
      const da = isBusDeparted(a, now) ? 1 : 0;
      const db = isBusDeparted(b, now) ? 1 : 0;
      return da - db;
    });

    return result;
  }, [currentBuses, sortBy, filterBusType, selectedAmenities, showFeatured, hasSearched, bookingStep, now]);

  const BUSES_PER_PAGE = 5;
  const totalPages = Math.ceil(processedBuses.length / BUSES_PER_PAGE);
  const paginatedBuses = useMemo(() => {
    return processedBuses.slice((currentPage - 1) * BUSES_PER_PAGE, currentPage * BUSES_PER_PAGE);
  }, [processedBuses, currentPage]);

  const title = useMemo(() => {
    if (bookingStep === 2) return `Return Buses (${processedBuses.length})`;
    if (showFeatured && !hasSearched) return `Upcoming Buses (${processedBuses.length})`;
    return `Outbound Buses (${processedBuses.length})`;
  }, [bookingStep, processedBuses.length, hasSearched, showFeatured]);

  return (
    <div className="min-h-screen overflow-hidden">
      <section className="relative overflow-hidden px-6 py-24 text-white">
        <div className="absolute inset-0">
          <img src={CITY_IMAGE_MAP.Pokhara} alt="Find bus" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(2,6,23,0.9)_0%,rgba(30,64,175,0.72)_45%,rgba(8,47,73,0.9)_100%)]" />
        </div>
        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100 backdrop-blur">
              Find Bus
            </div>
            <h1 className="mt-6 text-5xl font-black tracking-tight md:text-6xl">
              Search buses with a cleaner premium flow
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              One way or round trip, exact-date search, live tracking, and seat selection in one connected experience.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-16 max-w-7xl px-6 pb-14">
        <GlassPanel className="border border-white/40 bg-white/80 p-6 text-slate-900 backdrop-blur-2xl">
          <div className="flex gap-3">
            {["one-way", "round-trip"].map((type) => (
              <button
                key={type}
                onClick={() => {
                  setTripType(type);
                  setFrom("");
                  setTo("");
                  setDate(defaultTravelDate);
                  setReturnDate("");
                  setReturnBuses([]);
                  setOutboundBuses([]);
                  setHasSearched(false);
                  setBookingStep(1);
                  setSelectedOutboundBus(null);
                  setCurrentPage(1);
                  loadFeaturedBuses(type, true);
                }}
                className={`rounded-full px-4 py-2 text-sm font-bold ${tripType === type ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"}`}
              >
                {type === "one-way" ? "One Way" : "Round Trip"}
              </button>
            ))}
          </div>

          <div className={`mt-6 grid gap-4 ${tripType === "round-trip" ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
            <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From" className="rounded-2xl border border-slate-200 px-4 py-4 text-sm font-medium outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="To" className="rounded-2xl border border-slate-200 px-4 py-4 text-sm font-medium outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
            <input id="travel-date-picker" type="date" min={defaultTravelDate} value={date} onChange={(e) => setDate(e.target.value)} className="rounded-2xl border border-slate-200 px-4 py-4 text-sm font-medium outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
            {tripType === "round-trip" ? (
              <input type="date" min={date || defaultTravelDate} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="rounded-2xl border border-emerald-200 px-4 py-4 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500" />
            ) : null}
            <button onClick={handleSearch} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-blue-500/20 hover:from-blue-700 hover:to-cyan-600 transition duration-300">
              Search
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Popular routes</div>
            {BUS_SUGGESTIONS.map((item) => {
              const [start, end] = item.split(" - ");
              return (
                <button
                  key={item}
                  onClick={() => {
                    setFrom(start);
                    setTo(end);
                    const outDate = date || defaultTravelDate;
                    setDate(outDate);
                    let retStr = returnDate;
                    if (tripType === "round-trip") {
                      const ret = new Date(outDate);
                      ret.setDate(ret.getDate() + 2);
                      retStr = ret.toISOString().split("T")[0];
                      setReturnDate(retStr);
                    }
                    executeSearch({
                      from: start,
                      to: end,
                      date: outDate,
                      returnDate: retStr,
                      tripType,
                    });
                  }}
                  className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-700 hover:bg-blue-100 transition duration-200"
                >
                  {item}
                </button>
              );
            })}
          </div>

        </GlassPanel>
      </div>

      {tripType === "round-trip" && (outboundBuses.length > 0 || returnBuses.length > 0) ? (
        <div className="mx-auto max-w-7xl px-6">
          <div className="rounded-[28px] border border-blue-100 bg-white p-5">
            <div className="grid gap-4 md:grid-cols-3 md:items-center">
              <div className={`rounded-2xl px-4 py-4 text-sm font-bold ${bookingStep === 1 ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"}`}>
                1. Select outbound bus ({outboundBuses.length})
              </div>
              <div className="hidden justify-center md:flex"><ArrowRight className="h-5 w-5 text-slate-300" /></div>
              <div className={`rounded-2xl px-4 py-4 text-sm font-bold ${bookingStep === 2 ? "bg-blue-50 text-blue-700" : returnBuses.length > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-400"}`}>
                2. Select return bus ({returnBuses.length})
              </div>
            </div>
            {bookingStep === 1 && returnBuses.length > 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                {returnBuses.length} return option{returnBuses.length === 1 ? "" : "s"} ready after you pick your outbound bus.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {bookingStep === 2 ? (
        <div className="mx-auto max-w-7xl px-6 pt-6">
          <button onClick={() => { setBookingStep(1); setCurrentPage(1); }} className="inline-flex items-center gap-2 text-sm font-bold text-blue-700">
            <ArrowLeft className="h-4 w-4" />
            Back to outbound buses
          </button>
        </div>
      ) : null}

      <section className="mx-auto max-w-7xl px-6 py-16">
        <SectionHeading
          eyebrow={showFeatured && !hasSearched ? "Upcoming Buses" : bookingStep === 2 ? "Return Options" : "Search Results"}
          title={title}
          description="Search, live tracking, and seat selection remain intact under the new layout."
        />

        {/* Brand New Premium Filters & Sorting Row */}
        {(outboundBuses.length > 0 || returnBuses.length > 0) && (
          <div className="mt-8 rounded-[28px] border border-blue-100 bg-white p-6 shadow-[0_12px_45px_-22px_rgba(37,99,235,0.18)]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              
              {/* Bus Type Filter tabs */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-400 mr-2">Bus Type:</span>
                {["all", "sleeper", "seater", "semi-sleeper"].map((type) => (
                  <button
                    key={type}
                    onClick={() => triggerRefresh(() => setFilterBusType(type))}
                    className={`rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
                      filterBusType === type
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20"
                        : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                    }`}
                  >
                    {type === "all" ? "All Types" : type}
                  </button>
                ))}
              </div>

              {/* Sorting and Amenities Filter */}
              <div className="flex flex-wrap items-center gap-4">
                
                {/* Amenities checklist */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400 mr-2">Amenities:</span>
                  {["WiFi", "AC", "Water", "Reclining Seats"].map((amenity) => {
                    const isSelected = selectedAmenities.includes(amenity);
                    return (
                      <button
                        key={amenity}
                        onClick={() => triggerRefresh(() => {
                          setSelectedAmenities((prev) =>
                            prev.includes(amenity)
                              ? prev.filter((a) => a !== amenity)
                              : [...prev, amenity]
                          );
                        })}
                        className={`rounded-xl px-3 py-2 text-xs font-bold transition flex items-center gap-1.5 ${
                          isSelected
                            ? "bg-blue-50 border border-blue-300 text-blue-700"
                            : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {getAmenityIcon(amenity)}
                        {amenity}
                      </button>
                    );
                  })}
                </div>

                {/* Sorting Select */}
                <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-2.5 border border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => triggerRefresh(() => setSortBy(e.target.value))}
                    className="bg-transparent text-xs font-black uppercase tracking-wider text-slate-700 outline-none cursor-pointer"
                  >
                    <option value="price">Price: Low to High</option>
                    <option value="rating">Rating: High to Low</option>
                    <option value="duration">Duration: Fastest First</option>
                    <option value="departure">Time: Earliest First</option>
                  </select>
                </div>

              </div>

            </div>

            {(filterBusType !== "all" || selectedAmenities.length > 0 || hasSearched) && (
              <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                <button
                  onClick={() => triggerRefresh(handleReset)}
                  className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500 hover:text-rose-700 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Clear Search & Filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bus Cards List Container */}
        <div className="mt-10 grid gap-8 relative min-h-[300px]">
          
          {/* Glassmorphic Refreshing Overlay */}
          {isRefreshing && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-[40] flex items-center justify-center rounded-[34px] transition duration-200">
              <div className="flex flex-col items-center gap-4">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent shadow-md"></div>
                <p className="text-sm font-black text-blue-700 tracking-widest uppercase animate-pulse">Refreshing results...</p>
              </div>
            </div>
          )}

          {loading ? (
            Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-[360px] animate-pulse rounded-[34px] bg-white shadow-lg" />)
          ) : roundTripBlocked ? (
            <div className="rounded-[32px] border border-rose-100 bg-white px-8 py-16 text-center shadow-md">
              <div className="text-3xl font-black text-slate-950">Round trip not available</div>
              <p className="mt-4 text-slate-500">
                A round trip needs both legs, but there are no available return buses from{" "}
                <strong>{to || selectedOutboundBus?.to}</strong> to <strong>{from || selectedOutboundBus?.from}</strong>
                {returnDate ? ` on ${returnDate}` : ""}. Outbound buses are hidden until a return bus is available.
              </p>
              <div className="mx-auto mt-8 flex max-w-md flex-col items-stretch gap-3 sm:flex-row">
                <input
                  type="date"
                  min={date || defaultTravelDate}
                  value={fallbackReturnDate || returnDate || ""}
                  onChange={(e) => setFallbackReturnDate(e.target.value)}
                  className="flex-1 rounded-2xl border border-rose-200 px-4 py-3.5 text-sm font-medium outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                />
                <button
                  onClick={() => searchReturnForDate(fallbackReturnDate || returnDate)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/20 hover:from-blue-700 hover:to-cyan-600 transition"
                >
                  Find Return Buses
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={() => setTripType("one-way")}
                className="mt-6 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500 hover:text-slate-700 transition"
              >
                Switch to one-way instead
              </button>
            </div>
          ) : !hasSearched && !showFeatured ? (
            <div className="rounded-[32px] border border-dashed border-blue-200 bg-white px-8 py-20 text-center">
              <div className="text-3xl font-black text-slate-950">Choose a route and travel date</div>
              <p className="mt-4 text-slate-500">Search buses to unlock exact schedules and seat availability.</p>
            </div>
          ) : !hasSearched && showFeatured && processedBuses.length === 0 ? (
            <div className="rounded-[32px] border border-dashed border-blue-200 bg-white px-8 py-20 text-center">
              <div className="text-3xl font-black text-slate-950">No upcoming buses</div>
              <p className="mt-4 text-slate-500">There are no upcoming routes this week. Use the search above to find availability on a specific date.</p>
            </div>
          ) : hasSearched && bookingStep === 2 && processedBuses.length === 0 ? (
            <div className="rounded-[32px] border border-emerald-100 bg-white px-8 py-16 text-center shadow-md">
              <div className="text-3xl font-black text-slate-950">No return buses on this date</div>
              <p className="mt-4 text-slate-500">
                We couldn't find return buses from <strong>{selectedOutboundBus?.to || to}</strong> to{" "}
                <strong>{selectedOutboundBus?.from || from}</strong>{returnDate ? ` on ${returnDate}` : ""}. Pick another return date below.
              </p>
              <div className="mx-auto mt-8 flex max-w-md flex-col items-stretch gap-3 sm:flex-row">
                <input
                  type="date"
                  min={date || defaultTravelDate}
                  value={fallbackReturnDate || returnDate || ""}
                  onChange={(e) => setFallbackReturnDate(e.target.value)}
                  className="flex-1 rounded-2xl border border-emerald-200 px-4 py-3.5 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
                <button
                  onClick={() => searchReturnForDate(fallbackReturnDate || returnDate)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-600 transition"
                >
                  Search Return Buses
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={() => { setBookingStep(1); setCurrentPage(1); }}
                className="mt-6 inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-blue-600 hover:text-blue-800 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to outbound buses
              </button>
            </div>
          ) : hasSearched && processedBuses.length === 0 ? (
            <div className="rounded-[32px] border border-blue-100 bg-white px-8 py-20 text-center shadow-md">
              <div className="text-3xl font-black text-slate-950">No buses found</div>
              <p className="mt-4 text-slate-500">Try adjusting route, date, bus type, or round-trip combination.</p>
              <button
                onClick={handleReset}
                className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition"
              >
                <RefreshCw className="h-4 w-4" />
                Reset Search & Show Featured
              </button>
            </div>
          ) : (
            <>
            {bookingStep === 1 && hasSearched && processedBuses.length > 0 && processedBuses.every((b) => isBusDeparted(b, now)) && (
              <div className="col-span-full mb-2 rounded-[28px] border border-amber-200 bg-amber-50/70 px-6 py-5 shadow-sm">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-amber-600">Already Departed</div>
                    <div className="mt-1 text-lg font-black text-slate-900">All buses for {date || "today"} have left</div>
                    <p className="mt-1 text-sm text-slate-500">
                      Every <strong>{from}</strong> → <strong>{to}</strong> bus has passed its departure time. Book for tomorrow or pick another date.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="date"
                      min={defaultTravelDate}
                      value={date || ""}
                      onChange={(e) => setDate(e.target.value)}
                      className="rounded-2xl border border-amber-200 px-4 py-3 text-sm font-medium outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                    />
                    <button
                      onClick={() => searchOutboundForDate(date)}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-300 px-5 py-3 text-sm font-bold text-amber-700 hover:bg-amber-100 transition"
                    >
                      Search This Date
                    </button>
                    <button
                      onClick={searchNextDay}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-amber-500/20 hover:from-amber-600 hover:to-orange-600 transition"
                    >
                      Book for Tomorrow
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
            {paginatedBuses.map((bus, index) => {
              const departed = isBusDeparted(bus, now);
              return (
              <Reveal key={bus.id} delay={index * 0.04}>
                <div className={`overflow-hidden rounded-[34px] border bg-white shadow-[0_24px_80px_-42px_rgba(37,99,235,0.42)] transition duration-300 ${
                  departed
                    ? "opacity-60 grayscale-[25%] bg-slate-50/50"
                    : selectedOutboundBus?.id === bus.id
                    ? "border-emerald-400"
                    : "border-blue-100 hover:-translate-y-0.5"
                }`}>
                  <div className="grid gap-0 lg:grid-cols-[280px_1fr_240px]">
                    <img src={getBusImage(bus)} alt={bus.busName} className="h-full min-h-[260px] w-full object-cover" />
                    <div className="p-6 md:p-8">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-3xl font-black text-slate-950">{bus.busName}</h3>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">{bus.busType}</span>
                        {departed ? (
                          <span className="rounded-full bg-rose-100 border border-rose-200 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-rose-700 flex items-center gap-1.5 animate-pulse">
                            ❌ Departed / Unavailable Today
                          </span>
                        ) : bus.isFull ? (
                          <span className="rounded-full bg-rose-600 border border-rose-700 px-3 py-1.5 text-xs font-black uppercase tracking-[0.12em] text-white flex items-center gap-1.5">
                            🚫 FULL — No Seats Left
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-emerald-700 flex items-center gap-1.5">
                            ✅ Available — Leaves at {bus.departure}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 text-sm font-semibold text-slate-500">{bus.operator}</div>
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                          <span className="text-sm font-black">{bus.rating ? Number(bus.rating).toFixed(1) : "0.0"}</span>
                        </div>
                        <span className="text-xs font-bold text-slate-400">({bus.reviews || 0} traveler review{bus.reviews === 1 ? "" : "s"})</span>
                      </div>
                      
                      <div className="mt-8 grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
                        <div>
                          <div className="flex items-center gap-2 text-lg font-black text-slate-950"><div className="h-3 w-3 rounded-full bg-emerald-500" />{bus.from}</div>
                          <div className="mt-2 text-sm text-slate-500">{bus.boardingPoint}</div>
                        </div>
                        <div className="text-center">
                          <div className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">{bus.duration}</div>
                          <Clock className="mx-auto mt-3 h-5 w-5 text-blue-500" />
                          <div className="mt-2 text-sm text-slate-500">{bus.distance}</div>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-lg font-black text-slate-950"><div className="h-3 w-3 rounded-full bg-rose-500" />{bus.to}</div>
                          <div className="mt-2 text-sm text-slate-500">{bus.droppingPoint}</div>
                        </div>
                      </div>
                      
                      <div className="mt-8 grid gap-4 md:grid-cols-3">
                        <div className="rounded-2xl bg-slate-50 px-4 py-4"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Departure</div><div className="mt-2 font-black text-slate-950">{bus.departure}</div></div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-4"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Arrival</div><div className="mt-2 font-black text-slate-950">{bus.arrival}</div></div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-4"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Seats left</div><div className={`mt-2 font-black ${bus.isFull ? "text-rose-600" : "text-emerald-600"}`}>{bus.isFull ? "FULL" : bus.seats}</div></div>
                      </div>
                      
                      <div className="mt-6 flex flex-wrap gap-2">
                        {(bus.amenities || []).map((amenity, amenityIndex) => (
                          <span key={`${bus.id}-${amenityIndex}`} className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.15em] text-blue-700">
                            {getAmenityIcon(amenity)}
                            {amenity}
                          </span>
                        ))}
                      </div>
                      
                      <div className="mt-6 rounded-[28px] border border-blue-100 bg-blue-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-sm font-bold text-blue-700"><LocateFixed className="h-4 w-4" />Live GPS</div>
                          <div className="flex items-center gap-2">
                            <button onClick={() => toggleTrackBus(bus)} className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700">{expandedTrackId === bus.id ? "Hide GPS" : "Track Bus"}</button>
                            {expandedTrackId === bus.id ? (
                              <button onClick={() => refreshGps(bus.id)} className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white">
                                <RefreshCw className={`h-3.5 w-3.5 ${gpsLoadingId === bus.id ? "animate-spin" : ""}`} />
                                Refresh
                              </button>
                            ) : null}
                          </div>
                        </div>
                        {expandedTrackId === bus.id ? (
                          <div className="mt-4 space-y-4">
                            <div className="grid gap-3 md:grid-cols-4">
                              <div className="rounded-2xl border border-blue-100 bg-white p-3"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Coordinates</div><div className="mt-2 text-sm font-bold text-slate-900">{(liveGps[bus.id]?.lat ?? bus.gps?.lat ?? "N/A")}, {(liveGps[bus.id]?.lng ?? bus.gps?.lng ?? "N/A")}</div></div>
                              <div className="rounded-2xl border border-blue-100 bg-white p-3"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Status</div><div className="mt-2 text-sm font-bold capitalize text-slate-900">{liveGps[bus.id]?.status || bus.gps?.status || "unknown"}</div></div>
                              <div className="rounded-2xl border border-blue-100 bg-white p-3"><div className="flex items-center gap-1 text-xs font-bold uppercase tracking-[0.18em] text-slate-500"><Gauge className="h-3.5 w-3.5" />Speed</div><div className="mt-2 text-sm font-bold text-slate-900">{liveGps[bus.id]?.speedKph ?? bus.gps?.speedKph ?? 0} km/h</div></div>
                              <div className="rounded-2xl border border-blue-100 bg-white p-3"><div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">ETA</div><div className="mt-2 text-sm font-bold text-slate-900">{(liveGps[bus.id]?.etaMinutes ?? bus.gps?.etaMinutes) !== null && (liveGps[bus.id]?.etaMinutes ?? bus.gps?.etaMinutes) !== undefined ? `${liveGps[bus.id]?.etaMinutes ?? bus.gps?.etaMinutes} min` : "N/A"}</div></div>
                            </div>
                            <LiveGoogleBusMap
                              currentLocation={{ latitude: liveGps[bus.id]?.lat ?? bus.gps?.lat, longitude: liveGps[bus.id]?.lng ?? bus.gps?.lng }}
                              source={cityCoords[String(bus.from || "").toLowerCase()]}
                              destination={cityCoords[String(bus.to || "").toLowerCase()]}
                              history={gpsHistory[bus.id] || []}
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                    
                    <div className="border-t border-blue-100 bg-slate-50 p-6 lg:border-l lg:border-t-0">
                      <div className="rounded-[28px] bg-white p-5 text-center lg:text-left">
                        <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Fare</div>
                        <div className="mt-3 text-4xl font-black text-slate-950">Rs. {bus.price}</div>
                        <div className="mt-1 text-sm text-slate-500">per person</div>
                        <button
                          onClick={() => {
                            if (departed) {
                              setDepartedBusInfo(bus);
                              setShowDepartedBusModal(true);
                              return;
                            }
                            if (bus.isFull) {
                              return;
                            }
                            handleBusSelect(bus);
                          }}
                          disabled={bus.isFull && !departed}
                          className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-bold text-white transition ${
                            bus.isFull && !departed
                              ? "bg-slate-400 cursor-not-allowed shadow-none"
                              : departed
                              ? "cursor-pointer bg-gradient-to-r from-violet-600 to-indigo-600 shadow-lg shadow-indigo-500/20 hover:from-violet-700 hover:to-indigo-700 hover:scale-[1.01] hover:-translate-y-0.5 animate-pulse font-extrabold"
                              : "cursor-pointer bg-gradient-to-r from-blue-600 to-cyan-500 shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-cyan-600 hover:-translate-y-0.5"
                          }`}
                        >
                          {bus.isFull && !departed
                            ? "Fully Booked"
                            : departed
                            ? "Departed — Book Tomorrow"
                            : bookingStep === 1 && tripType === "round-trip"
                            ? "Select & Continue"
                            : "Select Seats"}
                          {!(bus.isFull && !departed) && <ArrowRight className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
              );
            })}
            </>
          )}

          {/* Premium Pagination Controls */}
          {!loading && totalPages > 1 && (
            <div className="col-span-full mt-12 flex justify-center items-center gap-3">
              <button
                onClick={() => {
                  if (currentPage > 1) {
                    triggerRefresh(() => setCurrentPage(currentPage - 1));
                    window.scrollTo({ top: 400, behavior: "smooth" });
                  }
                }}
                disabled={currentPage === 1}
                className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-100 shadow-sm transition-all ${
                  currentPage === 1
                    ? "bg-slate-50 text-slate-300 cursor-not-allowed"
                    : "bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 cursor-pointer"
                }`}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => {
                    if (currentPage !== page) {
                      triggerRefresh(() => setCurrentPage(page));
                      window.scrollTo({ top: 400, behavior: "smooth" });
                    }
                  }}
                  className={`h-12 w-12 rounded-2xl text-sm font-black transition-all cursor-pointer ${
                    currentPage === page
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                      : "bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 border border-slate-100 shadow-sm"
                  }`}
                >
                  {page}
                </button>
              ))}

              <button
                onClick={() => {
                  if (currentPage < totalPages) {
                    triggerRefresh(() => setCurrentPage(currentPage + 1));
                    window.scrollTo({ top: 400, behavior: "smooth" });
                  }
                }}
                disabled={currentPage === totalPages}
                className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-100 shadow-sm transition-all ${
                  currentPage === totalPages
                    ? "bg-slate-50 text-slate-300 cursor-not-allowed"
                    : "bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 cursor-pointer"
                }`}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {showReturnDateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md overflow-hidden rounded-[32px] border border-blue-100 bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-xl font-black text-slate-900">Return Date Required</h3>
              <button 
                onClick={() => setShowReturnDateModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                ✕
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              You've chosen a <strong>Round Trip</strong> journey! Please select a return date to proceed with your bus search.
            </p>
            
            <div className="mt-6">
              <label className="block text-xs font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">Return Travel Date</label>
              <input 
                type="date" 
                min={date || defaultTravelDate} 
                value={tempReturnDate} 
                onChange={(e) => setTempReturnDate(e.target.value)} 
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500 transition duration-200" 
              />
            </div>

            <div className="mt-8 flex justify-end gap-3">
              <button 
                onClick={() => setShowReturnDateModal(false)} 
                className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  if (!tempReturnDate) {
                    toast.error("Please pick a date");
                    return;
                  }
                  setReturnDate(tempReturnDate);
                  setShowReturnDateModal(false);
                  executeSearch({ from, to, date, returnDate: tempReturnDate, tripType });
                }} 
                className="rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3 text-sm font-bold text-white hover:from-blue-700 hover:to-cyan-600 shadow-lg shadow-blue-500/20 transition"
              >
                Confirm Date & Search
              </button>
            </div>
          </div>
        </div>
      )}

      {showDepartedBusModal && departedBusInfo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md overflow-hidden rounded-[32px] border border-blue-100 bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-xl font-black text-slate-900 font-extrabold">Bus Departed Today</h3>
              <button 
                onClick={() => {
                  setShowDepartedBusModal(false);
                  setDepartedBusInfo(null);
                }}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                ✕
              </button>
            </div>
            
            <div className="mt-4 space-y-3">
              <p className="text-sm leading-relaxed text-slate-600">
                The <strong>{departedBusInfo.name || departedBusInfo.busName || "Selected Bus"}</strong> leaving at <strong>{departedBusInfo.departure}</strong> has already departed for today.
              </p>
              <div className="rounded-2xl bg-blue-50/50 p-4 border border-blue-100 text-xs text-blue-800 font-bold">
                Would you like to search and book this same bus route for tomorrow or pick a future date?
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <button 
                onClick={async () => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  const tomorrowStr = tomorrow.toISOString().split("T")[0];
                  
                  setDate(tomorrowStr);
                  
                  let nextReturnDate = returnDate;
                  if (tripType === "round-trip" && returnDate && returnDate < tomorrowStr) {
                    const newReturn = new Date(tomorrow);
                    newReturn.setDate(newReturn.getDate() + 2);
                    nextReturnDate = newReturn.toISOString().split("T")[0];
                    setReturnDate(nextReturnDate);
                  }
                  
                  setShowDepartedBusModal(false);
                  setAutoSelectBusId(departedBusInfo.busId || departedBusInfo.id);
                  
                  executeSearch({ 
                    from: from || departedBusInfo.from || "", 
                    to: to || departedBusInfo.to || "", 
                    date: tomorrowStr, 
                    returnDate: nextReturnDate, 
                    tripType 
                  });
                  
                  toast.success(`Checking schedules for tomorrow: ${tomorrowStr}`);
                }} 
                className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 py-4 text-sm font-bold text-white hover:from-blue-700 hover:to-cyan-600 shadow-lg shadow-blue-500/20 transition text-center cursor-pointer"
              >
                📅 Book for Tomorrow
              </button>
              
              <button 
                onClick={() => {
                  setShowDepartedBusModal(false);
                  setDepartedBusInfo(null);
                  const dateInput = document.getElementById("travel-date-picker");
                  if (dateInput) {
                    dateInput.focus();
                    dateInput.showPicker?.();
                  }
                }} 
                className="w-full rounded-2xl border border-slate-200 py-4 text-sm font-bold text-slate-700 hover:bg-slate-50 transition text-center cursor-pointer"
              >
                🔍 Select Other Date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
