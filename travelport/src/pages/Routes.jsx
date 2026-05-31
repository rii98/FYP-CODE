import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock3,
  Filter,
  MapPin,
  Star,
  Ticket,
  Users,
} from "lucide-react";
import { routesAPI } from "../utils/api";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import PremiumCTA from "../components/ui/PremiumCTA";
import { CITY_IMAGE_MAP } from "../data/siteContent";

const routeFilters = ["All", "Popular", "Tourist routes", "Night buses", "Luxury buses"];
const sortOptions = [
  { value: "popularity", label: "Popularity" },
  { value: "price", label: "Price low to high" },
  { value: "duration", label: "Duration" },
  { value: "earliest", label: "Earliest departure" },
];

export default function Routes() {
  const defaultTravelDate = new Date().toISOString().split("T")[0];
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChip, setActiveChip] = useState("All");
  const [sortBy, setSortBy] = useState("popularity");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  useEffect(() => {
    const fetchRoutes = async () => {
      try {
        const response = await routesAPI.getAll();
        if (response.success) {
          setRoutes(response.data);
        }
      } catch (error) {
        console.error("Error fetching routes:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutes();
  }, []);

  const filteredRoutes = useMemo(() => {
    let next = [...routes];

    if (activeChip === "Popular") {
      next = next.filter((route) => route.isPopular);
    }

    if (sortBy === "price") {
      next.sort((a, b) => Number(a.basePrice) - Number(b.basePrice));
    } else if (sortBy === "duration") {
      next.sort((a, b) => String(a.duration).localeCompare(String(b.duration)));
    } else if (sortBy === "earliest") {
      next.sort((a, b) =>
        String(a.departureTime || "06:00").localeCompare(String(b.departureTime || "06:00"))
      );
    } else {
      next.sort((a, b) => Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular)));
    }

    return next;
  }, [routes, activeChip, sortBy]);

  const topRecommended = useMemo(() => filteredRoutes.slice(0, 3), [filteredRoutes]);

  const totalPages = Math.max(1, Math.ceil(filteredRoutes.length / pageSize));

  // Keep the current page in range and reset to the first page whenever the
  // filter or sort changes so users never land on an empty page.
  useEffect(() => {
    setPage(1);
  }, [activeChip, sortBy]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginatedRoutes = useMemo(
    () => filteredRoutes.slice((page - 1) * pageSize, page * pageSize),
    [filteredRoutes, page]
  );

  const goToPage = (next) => {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setPage(clamped);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="w-full overflow-hidden">
      <section className="relative overflow-hidden px-6 py-24 text-white">
        <div className="absolute inset-0">
          <img
            src={CITY_IMAGE_MAP.Mustang}
            alt="Routes across Nepal"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(2,6,23,0.86)_0%,rgba(30,64,175,0.72)_45%,rgba(8,47,73,0.88)_100%)]" />
        </div>
        <div className="relative mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-3xl"
          >
            <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100 backdrop-blur">
              Route Network
            </div>
            <h1 className="mt-6 text-5xl font-black tracking-tight md:text-6xl">
              Premium route discovery across Nepal
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              Compare route value, duration, and travel style before moving into live bus search with one click.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="flex flex-col gap-5 rounded-[32px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-40px_rgba(37,99,235,0.42)] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-3">
            {routeFilters.map((chip) => (
              <button
                key={chip}
                onClick={() => setActiveChip(chip)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  activeChip === chip
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                    : "bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3">
            <Filter className="h-4 w-4 text-blue-600" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent text-sm font-semibold text-slate-700 outline-none"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Available Routes"
            title="Routes that feel curated instead of dumped into a list"
            description="Each card shows the route, trip context, and booking handoff without losing the current route logic."
          />
          <div className="rounded-2xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white">
            {filteredRoutes.length > 0
              ? `Showing ${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, filteredRoutes.length)} of ${filteredRoutes.length} routes`
              : "Showing 0 routes"}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-72 animate-pulse rounded-[32px] bg-white shadow-lg" />
            ))}
          </div>
        ) : filteredRoutes.length === 0 ? (
          <div className="rounded-[32px] border border-dashed border-blue-200 bg-white px-8 py-20 text-center">
            <div className="text-3xl font-black text-slate-900">No routes matched this filter</div>
            <p className="mt-4 text-slate-500">
              Try switching to a broader chip or sort option to explore more travel combinations.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {paginatedRoutes.map((route, index) => {
              const routeImage =
                CITY_IMAGE_MAP[route.to] ||
                CITY_IMAGE_MAP[route.from] ||
                CITY_IMAGE_MAP.Pokhara;

              return (
                <Reveal key={route.id} delay={index * 0.04}>
                  <div className="overflow-hidden rounded-[34px] border border-blue-100 bg-white shadow-[0_24px_80px_-42px_rgba(37,99,235,0.42)]">
                    <div className="relative h-52 overflow-hidden">
                      <img
                        src={routeImage}
                        alt={`${route.from} to ${route.to}`}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                      <div className="absolute bottom-5 left-5 flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-white backdrop-blur">
                          {route.isPopular ? "Popular" : "Recommended"}
                        </span>
                        <span className="rounded-full bg-slate-950/60 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 backdrop-blur">
                          Rs. {route.basePrice}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 md:p-7">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-2xl font-black text-slate-950">
                          {route.from} to {route.to}
                        </h3>
                      </div>
                      <p className="mt-3 text-sm leading-7 text-slate-600">
                        {route.description || "Direct route with organized boarding and cleaner booking handoff."}
                      </p>

                      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl bg-slate-50 px-4 py-4">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                            <Clock3 className="h-4 w-4 text-blue-600" />
                            Duration
                          </div>
                          <div className="mt-2 font-bold text-slate-900">{route.duration}</div>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-4">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                            <MapPin className="h-4 w-4 text-blue-600" />
                            Distance
                          </div>
                          <div className="mt-2 font-bold text-slate-900">{route.distance}</div>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-4">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                            <Ticket className="h-4 w-4 text-blue-600" />
                            Bus Type
                          </div>
                          <div className="mt-2 font-bold text-slate-900">AC / Tourist</div>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-4">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                            <Users className="h-4 w-4 text-blue-600" />
                            Rating
                          </div>
                          <div className="mt-2 flex items-center gap-2 font-bold text-slate-900">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            4.8
                          </div>
                        </div>
                      </div>

                      <div className="mt-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-wrap gap-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                          <span className="rounded-full bg-green-50 px-3 py-2 text-green-700">Best value</span>
                          <span className="rounded-full bg-blue-50 px-3 py-2 text-blue-700">Flexible booking</span>
                        </div>
                        <Link
                          to="/buses"
                          state={{ from: route.from, to: route.to, date: defaultTravelDate, tripType: "one-way" }}
                          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5"
                        >
                          Book Now
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        )}

        {!loading && filteredRoutes.length > 0 && totalPages > 1 && (
          <div className="mt-12 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-sm font-semibold text-slate-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNumber = idx + 1;
                return (
                  <button
                    key={pageNumber}
                    onClick={() => goToPage(pageNumber)}
                    className={`h-10 w-10 rounded-full text-sm font-bold transition ${
                      pageNumber === page
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                    }`}
                  >
                    {pageNumber}
                  </button>
                );
              })}
              <button
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <SectionHeading
          eyebrow="Top Picks"
          title="Recommended routes to start with"
          description="A smaller shortlist for users who want a faster decision than browsing the full route catalog."
        />
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {topRecommended.map((route, index) => (
            <Reveal key={route.id} delay={index * 0.06}>
              <Link
                to="/buses"
                state={{ from: route.from, to: route.to, date: defaultTravelDate, tripType: "one-way" }}
                className="block rounded-[30px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)] transition hover:-translate-y-1"
              >
                <div className="text-sm font-bold uppercase tracking-[0.18em] text-blue-700">Recommended</div>
                <h3 className="mt-4 text-2xl font-black text-slate-950">
                  {route.from} to {route.to}
                </h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">{route.duration}</p>
                <div className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-blue-700">
                  Open buses
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24">
        <PremiumCTA
          eyebrow="Need Help"
          title="Cannot find the route you want?"
          description="Open the contact flow with route help context and let the TravelPort team guide the best available option."
          primaryLabel="Contact Us"
          primaryTo="/contact"
          secondaryLabel="Explore Packages"
          secondaryTo="/packages"
        />
      </section>
    </div>
  );
}
