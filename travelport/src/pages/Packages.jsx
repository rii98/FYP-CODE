import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Autoplay } from "swiper/modules";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  MapPin,
  SlidersHorizontal,
  Star,
  Tag,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { packagesAPI } from "../utils/api";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import PremiumCTA from "../components/ui/PremiumCTA";
import {
  CITY_IMAGE_MAP,
  PACKAGE_CATEGORIES,
  DESTINATIONS,
} from "../data/siteContent";
import "swiper/css";
import "swiper/css/pagination";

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

export default function Packages() {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("rating");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState({
    destination: "All",
    budget: "all",
    duration: "all",
  });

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
        console.error("Error fetching packages:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPackages();
  }, []);

  // Visual Refresh Handler
  const triggerRefresh = (callback) => {
    setIsRefreshing(true);
    callback();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 500); // 500ms smooth glassmorphic transition
  };

  const handleCategoryChange = (category) => {
    triggerRefresh(() => {
      setActiveCategory(category);
      setCurrentPage(1);
    });
  };

  const handleSearchQueryChange = (query) => {
    triggerRefresh(() => {
      setSearchQuery(query);
      setCurrentPage(1);
    });
  };

  const handleFilterChange = (filterKey, value) => {
    triggerRefresh(() => {
      setFilters((prev) => ({ ...prev, [filterKey]: value }));
      setCurrentPage(1);
    });
  };

  const handleSortChange = (value) => {
    triggerRefresh(() => {
      setSortBy(value);
      setCurrentPage(1);
    });
  };

  const handleResetPackages = () => {
    setSearchQuery("");
    setActiveCategory("All");
    setSortBy("rating");
    setFilters({
      destination: "All",
      budget: "all",
      duration: "all",
    });
    setCurrentPage(1);
  };

  const parseDays = (durationStr) => {
    const match = String(durationStr).match(/(\d+)\s*Day/i);
    return match ? parseInt(match[1], 10) : 3;
  };

  const filteredPackages = useMemo(() => {
    let result = packages.filter((pkg) => {
      // 1. Text Search Input Filter
      if (searchQuery.trim() !== "") {
        const queryText = [
          pkg.title,
          pkg.location,
          pkg.description,
          ...(pkg.highlights || []),
          ...(pkg.includes || []),
        ]
          .join(" ")
          .toLowerCase();

        if (!queryText.includes(searchQuery.toLowerCase())) {
          return false;
        }
      }

      // 2. Category Filter
      const categoryText = [
        pkg.title,
        pkg.description,
        ...(pkg.highlights || []),
        ...(pkg.includes || []),
      ]
        .join(" ")
        .toLowerCase();

      if (activeCategory !== "All") {
        const categoryMap = {
          Pilgrimage: ["lumbini", "temple", "monastery", "pilgrimage", "meditation", "janakpur", "shrine"],
          Adventure: ["adventure", "paragliding", "zipline", "trek", "hike", "snow", "kalinchowk", "expedition"],
          Nature: ["lake", "sunrise", "nature", "mountain", "bandipur", "hills", "panoramic", "glacier"],
          Wildlife: ["safari", "wildlife", "jungle", "canoe", "chitwan", "bardia", "tiger", "crocodile"],
          Luxury: ["luxury", "premium", "deluxe", "five-star", "luxe", "resort"],
          Family: ["family", "easy", "comfortable", "kids"],
        };

        const categoryTerms = categoryMap[activeCategory] || [];
        if (!categoryTerms.some((term) => categoryText.includes(term))) {
          return false;
        }
      }

      // 3. Destination Select Filter
      if (filters.destination !== "All" && pkg.location !== filters.destination) {
        return false;
      }

      // 4. Budget Select Filter
      const priceVal = Number(pkg.price || 0);
      if (filters.budget === "under-10000" && priceVal >= 10000) {
        return false;
      }

      if (filters.budget === "10000-20000" && (priceVal < 10000 || priceVal > 20000)) {
        return false;
      }

      // 5. Duration Select Filter
      const days = parseDays(pkg.duration);
      if (filters.duration === "short" && days > 3) {
        return false;
      }

      if (filters.duration === "long" && days <= 3) {
        return false;
      }

      return true;
    });

    // 6. Sorting logic
    if (sortBy === "price-asc") {
      result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === "price-desc") {
      result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else if (sortBy === "rating") {
      result.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (sortBy === "reviews") {
      result.sort((a, b) => Number(b.reviews || 0) - Number(a.reviews || 0));
    }

    return result;
  }, [packages, filters, activeCategory, searchQuery, sortBy]);

  const ITEMS_PER_PAGE = 4;
  const totalPages = Math.ceil(filteredPackages.length / ITEMS_PER_PAGE);

  const paginatedPackages = useMemo(() => {
    return filteredPackages.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  }, [filteredPackages, currentPage]);

  const seasonalPackages = useMemo(() => filteredPackages.slice(0, 4), [filteredPackages]);

  const handlePlanTrip = (pkg, mode = "direct") => {
    navigate("/package-plan", {
      state: {
        packageData: {
          id: pkg.id,
          title: pkg.title,
          location: pkg.location,
          duration: pkg.duration,
          price: pkg.price,
          advanceAmount: pkg.advanceAmount,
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
        mode: mode
      },
    });
  };

  return (
    <div className="w-full overflow-hidden">
      <section className="relative overflow-hidden px-6 py-24 text-white">
        <div className="absolute inset-0">
          <img src={CITY_IMAGE_MAP.Bandipur} alt="Travel packages" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(2,6,23,0.88)_0%,rgba(30,64,175,0.72)_45%,rgba(8,47,73,0.9)_100%)]" />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-3xl"
          >
            <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100 backdrop-blur">
              Premium Packages
            </div>
            <h1 className="mt-6 text-5xl font-black tracking-tight md:text-6xl">
              Curated Nepal journeys with stronger booking flow
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              Discover pilgrimage, wildlife, and scenic escapes that now connect directly into the package planning and booking experience.
            </p>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { label: "Trip styles", value: "6+" },
              { label: "Top rated", value: "4.8" },
              { label: "Flexible planning", value: "Yes" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[28px] border border-white/15 bg-white/10 p-5 backdrop-blur"
              >
                <div className="text-3xl font-black">{item.value}</div>
                <div className="mt-2 text-sm text-blue-100">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Branded Search and Filter Control Center */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-[32px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)]">
          <div className="flex flex-col gap-6">
            
            {/* Category tabs */}
            <div className="flex flex-wrap gap-3">
              {PACKAGE_CATEGORIES.map((category) => (
                <button
                  key={category}
                  onClick={() => handleCategoryChange(category)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                    activeCategory === category
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                      : "bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Filter, Search, and Sort Grid */}
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-5 w-full">
              
              {/* Text Search Input */}
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 border border-slate-100/50">
                <Search className="h-4 w-4 text-blue-600 shrink-0" />
                <input
                  type="text"
                  placeholder="Search packages..."
                  value={searchQuery}
                  onChange={(e) => handleSearchQueryChange(e.target.value)}
                  className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full"
                />
              </div>

              {/* Destination Filter */}
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                <SlidersHorizontal className="h-4 w-4 text-blue-600 shrink-0" />
                <select
                  value={filters.destination}
                  onChange={(e) => handleFilterChange("destination", e.target.value)}
                  className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full cursor-pointer"
                >
                  <option value="All">All destinations</option>
                  {DESTINATIONS.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Budget Filter */}
              <select
                value={filters.budget}
                onChange={(e) => handleFilterChange("budget", e.target.value)}
                className="rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">All budgets</option>
                <option value="under-10000">Under Rs. 10,000</option>
                <option value="10000-20000">Rs. 10,000 - 20,000</option>
              </select>

              {/* Duration Filter */}
              <select
                value={filters.duration}
                onChange={(e) => handleFilterChange("duration", e.target.value)}
                className="rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">All durations</option>
                <option value="short">Short stays (≤ 3 Days)</option>
                <option value="long">Long escapes (&gt; 3 Days)</option>
              </select>

              {/* Sort By Filter */}
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value)}
                className="rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 outline-none cursor-pointer border border-blue-50 focus:border-blue-500"
              >
                <option value="rating">Sort: High Rating</option>
                <option value="price-asc">Sort: Price Low to High</option>
                <option value="price-desc">Sort: Price High to Low</option>
                <option value="reviews">Sort: Most Reviewed</option>
              </select>

            </div>

            {(filters.destination !== "All" || filters.budget !== "all" || filters.duration !== "all" || searchQuery !== "" || activeCategory !== "All") && (
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
                <button
                  onClick={() => triggerRefresh(handleResetPackages)}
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

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <SectionHeading
          eyebrow="Package Marketplace"
          title="Packages presented like a travel marketplace, not a plain list"
          description="Cleaner filtering, stronger visuals, and a direct path into planning and payment flow."
        />

        {/* Package Listings Grid */}
        <div className="mt-12 grid gap-8 lg:grid-cols-2 relative min-h-[400px]">
          
          {/* Branded Refresh Loading Overlay */}
          {isRefreshing && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center rounded-[32px] transition duration-200">
              <div className="flex flex-col items-center gap-4">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-600 border-t-transparent shadow-md"></div>
                <p className="text-sm font-black text-blue-700 tracking-widest uppercase animate-pulse">Refreshing results...</p>
              </div>
            </div>
          )}

          {(loading ? Array.from({ length: 4 }) : paginatedPackages).map((pkg, index) =>
            loading ? (
              <div key={index} className="h-[520px] animate-pulse rounded-[32px] bg-white shadow-lg" />
            ) : (
              <Reveal key={pkg.id} delay={index * 0.04} className="h-full">
                {(() => {
                  const fallbackImage = CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
                  const slideImages = [pkg.image, fallbackImage].filter((image, imageIndex, array) => array.indexOf(image) === imageIndex);

                  return (
                    <div className="flex flex-col h-full overflow-hidden rounded-[34px] border border-blue-100 bg-white shadow-[0_24px_80px_-42px_rgba(37,99,235,0.42)]">
                      <Swiper
                        modules={[Pagination, Autoplay]}
                        pagination={{ clickable: true }}
                        autoplay={{ delay: 3400, disableOnInteraction: false }}
                        className="premium-swiper h-80 shrink-0"
                      >
                        {slideImages.map((image, imageIndex) => (
                          <SwiperSlide key={`${pkg.id}-${imageIndex}`}>
                            <img
                              src={image}
                              alt={pkg.title}
                              className="h-full w-full object-cover"
                              onError={(event) => {
                                if (event.currentTarget.src !== fallbackImage) {
                                  event.currentTarget.src = fallbackImage;
                                }
                              }}
                            />
                          </SwiperSlide>
                        ))}
                      </Swiper>

                      <div className="flex-1 flex flex-col justify-between p-6 md:p-7">
                        <div>
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex-1 min-w-[240px]">
                              <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
                                <MapPin className="h-3.5 w-3.5" />
                                {pkg.location}
                              </div>
                              <h3 className="mt-4 text-3xl font-black text-slate-950">{pkg.title}</h3>
                              <p className="mt-3 text-sm leading-7 text-slate-600 line-clamp-3">{pkg.description}</p>
                            </div>
                            <div className="rounded-[26px] bg-slate-950 px-5 py-4 text-white shrink-0 text-center">
                              <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Starting price</div>
                              <div className="mt-2 text-3xl font-black">Rs. {Number(pkg.price).toLocaleString()}</div>
                              <div className="text-sm text-slate-400 line-through">
                                Rs. {Number(pkg.originalPrice || pkg.price * 1.18).toLocaleString()}
                              </div>
                            </div>
                          </div>

                          <div className="mt-6 flex flex-wrap gap-3 text-sm text-slate-600">
                            <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                              <Clock3 className="h-4 w-4 text-blue-600" />
                              {pkg.duration}
                            </div>
                            <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                              <Tag className="h-4 w-4 text-blue-600" />
                              {pkg.packageType} STYLE
                            </div>
                            <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                              {pkg.rating} ({pkg.reviews || 0} reviews)
                            </div>
                          </div>

                          <div className="mt-6 grid gap-3 md:grid-cols-2">
                            {(pkg.includes || []).slice(0, 4).map((item) => (
                              <div key={item} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                {item}
                              </div>
                            ))}
                          </div>

                          <div className="mt-6 flex flex-wrap gap-2">
                            {(pkg.highlights || []).slice(0, 5).map((highlight) => (
                              <span
                                key={highlight}
                                className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-blue-700"
                              >
                                {highlight}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="mt-8 flex flex-col gap-3 sm:flex-row shrink-0">
                          <Link
                            to={`/packages/${pkg.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 text-sm font-bold text-white shadow-xl shadow-blue-200 transition hover:-translate-y-0.5 hover:from-blue-700 hover:to-blue-800"
                          >
                            View Details
                            <ArrowRight className="h-4 w-4" />
                          </Link>
                          {pkg.packageType === "CUSTOMIZABLE" && (
                            <button
                              type="button"
                              onClick={() => handlePlanTrip(pkg, "customize")}
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-6 py-4 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                            >
                              Customize Trip
                              <SlidersHorizontal className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </Reveal>
            )
          )}
          
          {/* No results placeholder */}
          {!loading && filteredPackages.length === 0 && (
            <div className="col-span-full rounded-[32px] border border-blue-100 bg-white px-8 py-20 text-center shadow-md">
              <div className="text-3xl font-black text-slate-950">No packages found</div>
              <p className="mt-4 text-slate-500">We couldn't find any tour packages matching your search criteria. Try adjusting or clearing your filters!</p>
              <button
                onClick={() => triggerRefresh(handleResetPackages)}
                className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition"
              >
                <RefreshCw className="h-4 w-4" />
                Reset All Filters
              </button>
            </div>
          )}

          {/* Premium Pagination Controls */}
          {!loading && totalPages > 1 && (
            <div className="col-span-full mt-12 flex justify-center items-center gap-3">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  if (currentPage > 1) {
                    triggerRefresh(() => setCurrentPage(currentPage - 1));
                    window.scrollTo({ top: 350, behavior: "smooth" });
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
              </motion.button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <motion.button
                  key={page}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (currentPage !== page) {
                      triggerRefresh(() => setCurrentPage(page));
                      window.scrollTo({ top: 350, behavior: "smooth" });
                    }
                  }}
                  className={`h-12 w-12 rounded-2xl text-sm font-black transition-all cursor-pointer ${
                    currentPage === page
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/30"
                      : "bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 border border-slate-100 shadow-sm"
                  }`}
                >
                  {page}
                </motion.button>
              ))}

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  if (currentPage < totalPages) {
                    triggerRefresh(() => setCurrentPage(currentPage + 1));
                    window.scrollTo({ top: 350, behavior: "smooth" });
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
              </motion.button>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <SectionHeading
          eyebrow="Popular This Season"
          title="Seasonal package picks"
          description="A lighter slider for faster discovery before users commit to a full package comparison."
          align="center"
        />
        <div className="mt-12">
          <Swiper
            modules={[Pagination, Autoplay]}
            pagination={{ clickable: true }}
            autoplay={{ delay: 3600, disableOnInteraction: false }}
            spaceBetween={24}
            breakpoints={{
              0: { slidesPerView: 1.08 },
              768: { slidesPerView: 2.1 },
              1200: { slidesPerView: 3.1 },
            }}
            className="premium-swiper !pb-12"
          >
            {seasonalPackages.map((pkg) => (
              <SwiperSlide key={pkg.id}>
                <div className="overflow-hidden rounded-[30px] border border-blue-100 bg-white shadow-[0_24px_80px_-42px_rgba(37,99,235,0.42)]">
                  <img
                    src={pkg.image}
                    alt={pkg.title}
                    className="h-64 w-full object-cover"
                    onError={(event) => {
                      const fallbackImage = CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
                      if (event.currentTarget.src !== fallbackImage) {
                        event.currentTarget.src = fallbackImage;
                      }
                    }}
                  />
                  <div className="p-6">
                    <div className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">{pkg.location}</div>
                    <h3 className="mt-3 text-2xl font-black text-slate-950">{pkg.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">{pkg.duration}</p>
                  </div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24">
        <PremiumCTA
          eyebrow="Custom Planning"
          title="Need a package shaped around your exact dates and budget?"
          description="Switch into the custom itinerary builder and keep the same branded planning flow instead of starting over somewhere else."
          primaryLabel="Start Custom Plan"
          primaryTo="/custom-plan"
          secondaryLabel="Talk To Planner"
          secondaryTo="/contact"
        />
      </section>
    </div>
  );
}
