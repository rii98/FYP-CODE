import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  MapPin,
  Clock3,
  Star,
  Tag,
  Search,
  SlidersHorizontal,
  ArrowRight,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Check,
  HelpCircle
} from "lucide-react";
import { packagesAPI } from "../utils/api";
import { CITY_IMAGE_MAP, PACKAGE_CATEGORIES } from "../data/siteContent";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";

const toDisplayText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    return value.title || value.description || value.name || "";
  }
  return "";
};

const toPackageImage = (pkg) => {
  if (pkg.image) {
    return pkg.image.startsWith("http")
      ? pkg.image
      : `http://localhost:5001${pkg.image}`;
  }
  return CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
};

export default function CustomPlan() {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [styleFilter, setStyleFilter] = useState("All");
  const [budgetFilter, setBudgetFilter] = useState("all");
  const [durationFilter, setDurationFilter] = useState("all");
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const response = await packagesAPI.getAll();
        if (response.success) {
          setPackages(
            response.data.map((pkg) => ({
              ...pkg,
              description: toDisplayText(pkg.description),
              includes: Array.isArray(pkg.includes) ? pkg.includes.map(toDisplayText).filter(Boolean) : [],
              highlights: Array.isArray(pkg.highlights) ? pkg.highlights.map(toDisplayText).filter(Boolean) : [],
              image: toPackageImage(pkg),
            }))
          );
        }
      } catch (error) {
        console.error("Error fetching customizable packages:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPackages();
  }, []);

  const triggerRefresh = (callback) => {
    setIsRefreshing(true);
    callback();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 400);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStyleFilter("All");
    setBudgetFilter("all");
    setDurationFilter("all");
  };

  const filteredPackages = useMemo(() => {
    return packages.filter((pkg) => {
      // Must be CUSTOMIZABLE type
      if (pkg.packageType !== "CUSTOMIZABLE") {
        return false;
      }

      // 1. Text/Destination Search
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesDestination = pkg.location.toLowerCase().includes(query);
        const matchesTitle = pkg.title.toLowerCase().includes(query);
        if (!matchesDestination && !matchesTitle) {
          return false;
        }
      }

      // 2. Style / Category Filter
      if (styleFilter !== "All") {
        const categoryMap = {
          Pilgrimage: ["lumbini", "temple", "monastery", "pilgrimage", "meditation", "janakpur", "shrine"],
          Adventure: ["adventure", "paragliding", "zipline", "trek", "hike", "snow", "kalinchowk", "expedition"],
          Nature: ["lake", "sunrise", "nature", "mountain", "bandipur", "hills", "panoramic", "glacier"],
          Wildlife: ["safari", "wildlife", "jungle", "canoe", "chitwan", "bardia", "tiger", "crocodile"],
          Luxury: ["luxury", "premium", "deluxe", "five-star", "luxe", "resort"],
          Family: ["family", "easy", "comfortable", "kids"],
        };

        const categoryTerms = categoryMap[styleFilter] || [];
        const contentText = [
          pkg.title,
          pkg.description,
          ...(pkg.highlights || []),
          ...(pkg.includes || []),
        ]
          .join(" ")
          .toLowerCase();

        if (!categoryTerms.some((term) => contentText.includes(term))) {
          return false;
        }
      }

      // 3. Budget Filter
      const priceVal = Number(pkg.price || 0);
      if (budgetFilter === "under-15000" && priceVal >= 15000) {
        return false;
      }
      if (budgetFilter === "15000-30000" && (priceVal < 15000 || priceVal > 30000)) {
        return false;
      }
      if (budgetFilter === "over-30000" && priceVal <= 30000) {
        return false;
      }

      // 4. Duration Filter
      const parseDays = (durationStr) => {
        const match = String(durationStr).match(/(\d+)\s*Day/i);
        return match ? parseInt(match[1], 10) : 3;
      };
      const days = parseDays(pkg.duration);
      if (durationFilter === "short" && days > 3) {
        return false;
      }
      if (durationFilter === "long" && days <= 3) {
        return false;
      }

      return true;
    });
  }, [packages, searchQuery, styleFilter, budgetFilter, durationFilter]);

  const handleCustomizeClick = (pkg) => {
    navigate("/package-plan", {
      state: {
        packageData: {
          id: pkg.id,
          title: pkg.title,
          location: pkg.location,
          duration: pkg.duration,
          price: pkg.price,
          rating: pkg.rating,
          reviews: pkg.reviews,
          description: pkg.description,
          includes: pkg.includes,
          highlights: pkg.highlights,
          originalPrice: pkg.originalPrice,
          image: pkg.image,
          itinerary: pkg.itinerary || [],
          hotelDetails: pkg.hotelDetails
        },
        mode: "customize"
      }
    });
  };

  const hasActiveFilters = searchQuery !== "" || styleFilter !== "All" || budgetFilter !== "all" || durationFilter !== "all";

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eff5ff_0%,#f8fbff_42%,#ffffff_100%)]">
      {/* Branded Hero Header */}
      <section className="relative overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.2),_transparent_30%),linear-gradient(135deg,#0f172a_0%,#1e3a8a_48%,#1d4ed8_100%)] py-24 text-white">
        <div className="absolute inset-0">
          <div className="absolute left-10 top-16 h-40 w-40 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="absolute right-0 top-10 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100 backdrop-blur">
              <Compass className="h-4 w-4 text-cyan-300" />
              Tailored Trip Builder
            </div>
            <h1 className="mt-6 text-5xl font-black leading-tight md:text-6xl">
              Customizable Nepal Journeys
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-blue-100">
              Browse our flexible tours below. Click customize to modify hotels, pick activities, adjust transport, and build a package styled exactly around your dates and budget.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Control Center: Search & Filters */}
      <section className="relative z-10 -mt-10 mx-auto max-w-7xl px-6">
        <div className="rounded-[32px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-40px_rgba(37,99,235,0.42)]">
          <div className="flex flex-col gap-6">
            
            {/* Style Category chips */}
            <div className="flex flex-wrap gap-2.5">
              {PACKAGE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  onClick={() => triggerRefresh(() => setStyleFilter(category))}
                  className={`rounded-full px-4.5 py-2 text-xs font-black uppercase tracking-wider transition ${
                    styleFilter === category
                      ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                      : "bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Filter and Search Inputs */}
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 w-full">
              
              {/* Destination/Title Search Bar */}
              <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-4 py-3.5 border border-slate-100/50">
                <Search className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                <input
                  type="text"
                  placeholder="Search destination or title..."
                  value={searchQuery}
                  onChange={(e) => triggerRefresh(() => setSearchQuery(e.target.value))}
                  className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full placeholder:text-slate-400"
                />
              </div>

              {/* Budget Filter */}
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3.5 border border-slate-100/50">
                <SlidersHorizontal className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                <select
                  value={budgetFilter}
                  onChange={(e) => triggerRefresh(() => setBudgetFilter(e.target.value))}
                  className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full cursor-pointer"
                >
                  <option value="all">All Budgets</option>
                  <option value="under-15000">Under Rs. 15,000</option>
                  <option value="15000-30000">Rs. 15,000 - Rs. 30,000</option>
                  <option value="over-30000">Over Rs. 30,000</option>
                </select>
              </div>

              {/* Duration Filter */}
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3.5 border border-slate-100/50">
                <Clock3 className="h-4.5 w-4.5 text-blue-600 shrink-0" />
                <select
                  value={durationFilter}
                  onChange={(e) => triggerRefresh(() => setDurationFilter(e.target.value))}
                  className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full cursor-pointer"
                >
                  <option value="all">All Durations</option>
                  <option value="short">Short tours (≤ 3 Days)</option>
                  <option value="long">Long journeys (&gt; 3 Days)</option>
                </select>
              </div>

              {/* Status Info box */}
              <div className="flex items-center gap-2.5 rounded-2xl bg-blue-50/50 px-4.5 py-3 border border-blue-100/30 text-blue-700 font-bold text-xs shrink-0 justify-center">
                <Sparkles className="h-4 w-4 text-blue-600 animate-pulse" />
                <span>Customization Wizard Enabled</span>
              </div>

            </div>

            {/* Clear Filter Button */}
            {hasActiveFilters && (
              <div className="flex justify-end border-t border-slate-100 pt-4">
                <button
                  onClick={() => triggerRefresh(handleResetFilters)}
                  className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500 hover:text-rose-700 transition"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Clear Search & Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Package listings */}
      <section className="mx-auto max-w-7xl px-6 py-16 pb-28">
        <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Flexible Packages"
            title="Design a trip matching your travel requirements"
            description="Choose a customizable template, tweak details, and let our coordinators refine your plan."
          />
          <div className="rounded-2xl bg-slate-950 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white">
            {filteredPackages.length} customizable options
          </div>
        </div>

        {/* Listings Grid */}
        <div className="relative min-h-[400px]">
          {/* Visual Loader Overlay */}
          {isRefreshing && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-35 flex items-center justify-center rounded-[32px] transition duration-200">
              <div className="flex flex-col items-center gap-3">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
                <p className="text-xs font-bold text-blue-700 tracking-wider uppercase animate-pulse">Filtering packages...</p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="grid gap-8 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-96 animate-pulse rounded-[32px] bg-slate-100" />
              ))}
            </div>
          ) : filteredPackages.length === 0 ? (
            <div className="rounded-[32px] border border-dashed border-blue-200 bg-white px-8 py-20 text-center shadow-sm">
              <Compass className="mx-auto h-12 w-12 text-blue-300" />
              <h3 className="mt-5 text-2xl font-black text-slate-900">No customizable packages found</h3>
              <p className="mt-3 text-slate-500 max-w-md mx-auto">
                No templates matched your current combination of destination query, budget, duration, or travel style. Try broadening your filter selections!
              </p>
              <button
                onClick={() => triggerRefresh(handleResetFilters)}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-blue-700 transition"
              >
                <RefreshCw className="h-4 w-4" />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2">
              {filteredPackages.map((pkg, index) => (
                <Reveal key={pkg.id} delay={index * 0.05}>
                  <div className="flex flex-col h-full overflow-hidden rounded-[34px] border border-blue-100 bg-white shadow-[0_24px_80px_-42px_rgba(37,99,235,0.42)] transition duration-300 hover:shadow-2xl">
                    
                    {/* Image Header with float tags */}
                    <div className="relative h-64 overflow-hidden shrink-0">
                      <img
                        src={pkg.image}
                        alt={pkg.title}
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          const fallbackImage = CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
                          if (event.currentTarget.src !== fallbackImage) {
                            event.currentTarget.src = fallbackImage;
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                      
                      <div className="absolute bottom-5 left-5 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-white/20 px-3.5 py-1 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md border border-white/10">
                          {pkg.location}
                        </span>
                        <span className="rounded-full bg-cyan-500 px-3.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-955 shadow-md">
                          Customizable Style
                        </span>
                      </div>
                    </div>

                    {/* Body */}
                    <div className="flex-1 flex flex-col justify-between p-6 md:p-8">
                      <div>
                        {/* Title and pricing */}
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex-1 min-w-[200px]">
                            <h3 className="text-2xl font-black text-slate-950 leading-snug">{pkg.title}</h3>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Starting price</span>
                            <span className="text-2xl font-black text-blue-700 block mt-1">Rs. {Number(pkg.price).toLocaleString()}</span>
                          </div>
                        </div>

                        {/* Description */}
                        <p className="mt-3.5 text-sm leading-7 text-slate-600 line-clamp-3">
                          {pkg.description || "Select this flexible base plan to start scheduling transport, stays, and activities tailored to your custom specifications."}
                        </p>

                        {/* Specs */}
                        <div className="mt-5.5 flex flex-wrap gap-2 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-3.5 py-2">
                            <Clock3 className="h-3.5 w-3.5 text-blue-600" />
                            {pkg.duration}
                          </div>
                          <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-3.5 py-2">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {pkg.rating} ({pkg.reviews || 0} reviews)
                          </div>
                        </div>

                        {/* Customization capability checklist */}
                        <div className="mt-6 rounded-2xl bg-blue-50/40 p-4.5 border border-blue-100/20">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-blue-800/80 block mb-3.5">
                            ⚙️ CUSTOMIZABLE COMPONENTS:
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                              <CheckCircle2 className={`h-4 w-4 ${pkg.allowHotelUpgrade ? "text-emerald-500" : "text-slate-300"}`} />
                              <span className={pkg.allowHotelUpgrade ? "text-slate-800" : "text-slate-400 line-through"}>Stays Upgrades</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                              <CheckCircle2 className={`h-4 w-4 ${pkg.allowActivitySelection ? "text-emerald-500" : "text-slate-300"}`} />
                              <span className={pkg.allowActivitySelection ? "text-slate-800" : "text-slate-400 line-through"}>Activity Selection</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                              <CheckCircle2 className={`h-4 w-4 ${pkg.allowTransportChange ? "text-emerald-500" : "text-slate-300"}`} />
                              <span className={pkg.allowTransportChange ? "text-slate-800" : "text-slate-400 line-through"}>Transport Swap</span>
                            </div>
                          </div>
                        </div>

                        {/* Highlights list */}
                        {pkg.highlights?.length > 0 && (
                          <div className="mt-5.5 flex flex-wrap gap-1.5">
                            {pkg.highlights.slice(0, 4).map((h) => (
                              <span key={h} className="rounded-full bg-slate-50 border border-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                {h}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Customize button */}
                      <button
                        type="button"
                        onClick={() => handleCustomizeClick(pkg)}
                        className="mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4.5 text-sm font-bold text-white shadow-xl shadow-blue-500/10 hover:shadow-blue-500/20 hover:from-blue-700 hover:to-blue-800 transition hover:-translate-y-0.5"
                      >
                        Customize This Package
                        <ArrowRight className="h-4.5 w-4.5" />
                      </button>
                    </div>

                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
