import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Bus,
  CalendarDays,
  CheckCircle2,
  Headphones,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Clock3,
} from "lucide-react";
import { routesAPI, packagesAPI } from "../utils/api";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import GlassPanel from "../components/ui/GlassPanel";
import PremiumCTA from "../components/ui/PremiumCTA";
import {
  CITY_IMAGE_MAP,
  TRUST_BADGES,
} from "../data/siteContent";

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



const whyChooseUs = [
  {
    icon: ShieldCheck,
    title: "Verified operators",
    description: "Routes, buses, and package flows are organized around operators you can trust.",
  },
  {
    icon: Bus,
    title: "Search that stays useful",
    description: "Bus discovery, seat booking, round trips, and live tracking stay connected end to end.",
  },
  {
    icon: Headphones,
    title: "Support that feels local",
    description: "Travel help for route issues, package planning, and booking follow-up without generic handoffs.",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const defaultTravelDate = new Date().toISOString().split("T")[0];
  const [popularRoutes, setPopularRoutes] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchFrom, setSearchFrom] = useState("");
  const [searchTo, setSearchTo] = useState("");
  const [searchDate, setSearchDate] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [routesRes, packagesRes] = await Promise.all([
          routesAPI.getPopular(),
          packagesAPI.getAll(),
        ]);

        if (routesRes.success) {
          setPopularRoutes(routesRes.data.slice(0, 6));
        }

        if (packagesRes.success) {
          setPackages(
            packagesRes.data.slice(0, 4).map((pkg) => ({
              ...pkg,
              description: toDisplayText(pkg.description),
              includes: Array.isArray(pkg.includes) ? pkg.includes.map(toDisplayText).filter(Boolean) : [],
              highlights: Array.isArray(pkg.highlights) ? pkg.highlights.map(toDisplayText).filter(Boolean) : [],
              image: toPackageImage(pkg),
            }))
          );
        }
      } catch (error) {
        console.error("Error fetching home data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);



  const handleSearch = () => {
    if (searchFrom && searchTo && searchDate) {
      navigate("/buses", {
        state: { from: searchFrom, to: searchTo, date: searchDate, tripType: "one-way" },
      });
      return;
    }

    navigate("/buses");
  };

  const handlePlanPackage = (pkg) => {
    navigate("/package-plan", {
      state: {
        packageData: {
          id: pkg.id,
          title: pkg.title,
          location: pkg.location,
          duration: pkg.duration,
          price: Number(pkg.price) || 0,
          rating: pkg.rating,
          reviews: pkg.reviews || 0,
          description: pkg.description,
          includes: pkg.includes || [],
          highlights: pkg.highlights || [],
          originalPrice: pkg.originalPrice,
          image: pkg.image,
        },
      },
    });
  };

  return (
    <div className="w-full overflow-hidden">
      <section className="relative min-h-[88vh] overflow-hidden px-6 pb-16 pt-16 text-white">
        <div className="absolute inset-0">
          <video
            className="h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            poster={CITY_IMAGE_MAP.Kathmandu}
          >
            <source src="https://cdn.coverr.co/videos/coverr-a-road-leading-to-the-mountains-1566107607063?download=1080p" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(2,6,23,0.86)_5%,rgba(30,64,175,0.7)_45%,rgba(8,47,73,0.92)_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.12),_transparent_22%),radial-gradient(circle_at_bottom_left,_rgba(34,211,238,0.18),_transparent_22%)]" />
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-12 pt-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-end">
          <div className="max-w-3xl">
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-blue-50 backdrop-blur"
            >
              <Sparkles className="h-4 w-4" />
              Premium Nepal travel, routes, and bus booking
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.1 }}
              className="mt-7 text-5xl font-black tracking-tight md:text-7xl"
            >
              Explore Nepal
              <span className="block bg-gradient-to-r from-white via-cyan-200 to-blue-200 bg-clip-text text-transparent">
                With Style and Comfort
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.2 }}
              className="mt-6 max-w-2xl text-lg leading-8 text-blue-100 md:text-xl"
            >
              TravelPort Nepal combines bus booking, package planning, trip updates, and route discovery into one cinematic booking experience.
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
          >
            <GlassPanel className="p-6 md:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold uppercase tracking-[0.22em] text-blue-100">
                    Search Routes
                  </div>
                  <div className="mt-2 text-2xl font-black">Book your next ride faster</div>
                </div>
                <div className="rounded-2xl bg-white/10 p-3 text-cyan-100">
                  <Ticket className="h-6 w-6" />
                </div>
              </div>

              <div className="mt-6 grid gap-4">
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-blue-50">From</span>
                  <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 text-slate-900 shadow-lg shadow-slate-950/10">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <input
                      value={searchFrom}
                      onChange={(e) => setSearchFrom(e.target.value)}
                      placeholder="Kathmandu"
                      className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-slate-400"
                    />
                  </div>
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-blue-50">To</span>
                  <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 text-slate-900 shadow-lg shadow-slate-950/10">
                    <MapPin className="h-5 w-5 text-blue-600" />
                    <input
                      value={searchTo}
                      onChange={(e) => setSearchTo(e.target.value)}
                      placeholder="Pokhara"
                      className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-slate-400"
                    />
                  </div>
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-blue-50">Date</span>
                  <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 text-slate-900 shadow-lg shadow-slate-950/10">
                    <CalendarDays className="h-5 w-5 text-blue-600" />
                    <input
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      value={searchDate}
                      onChange={(e) => setSearchDate(e.target.value)}
                      className="w-full bg-transparent text-sm font-medium outline-none"
                    />
                  </div>
                </label>
                <button
                  onClick={handleSearch}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 px-6 py-4 text-sm font-bold text-white shadow-[0_24px_48px_-24px_rgba(37,99,235,0.85)] transition hover:-translate-y-0.5"
                >
                  Search Routes
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </GlassPanel>
          </motion.div>
        </div>
      </section>



      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-12 lg:grid-cols-[0.86fr_1.14fr] lg:items-start">
          <SectionHeading
            eyebrow="Featured Routes"
            title="Reliable routes with cleaner booking handoffs"
            description="Popular intercity legs now move directly into the Find Bus experience with your route prefilled."
          />
          <div className="grid gap-5 md:grid-cols-2">
            {popularRoutes.map((route, index) => (
              <Reveal key={route.id} delay={index * 0.05}>
                <Link
                  to="/buses"
                  state={{ from: route.from, to: route.to, date: defaultTravelDate, tripType: "one-way" }}
                  className="group block overflow-hidden rounded-[30px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-40px_rgba(37,99,235,0.45)] transition hover:-translate-y-1"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
                        {route.isPopular ? "Popular" : "Featured"}
                      </div>
                      <h3 className="mt-4 text-2xl font-black text-slate-950">
                        {route.from} to {route.to}
                      </h3>
                      <p className="mt-3 text-sm leading-7 text-slate-600">
                        {route.description || "Comfortable booking with route details, schedule flow, and live bus context."}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-950 p-3 text-white">
                      <Bus className="h-6 w-6" />
                    </div>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Duration</div>
                      <div className="mt-2 font-bold text-slate-900">{route.duration}</div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Distance</div>
                      <div className="mt-2 font-bold text-slate-900">{route.distance}</div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Starting Price</div>
                      <div className="mt-2 font-bold text-slate-900">Rs. {route.basePrice}</div>
                    </div>
                  </div>
                  <div className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-blue-700">
                    Book this route
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <SectionHeading
          eyebrow="Featured Packages"
          title="Curated escapes with cleaner package planning"
          description="Packages now connect into the planner flow instead of dead-end CTAs, so users can move directly into trip setup."
          align="center"
        />
        <div className="mt-12 grid gap-6 lg:grid-cols-4">
          {(loading ? Array.from({ length: 4 }) : packages).map((pkg, index) =>
            loading ? (
              <div key={index} className="h-[420px] animate-pulse rounded-[30px] bg-white shadow-lg" />
            ) : (
              <Reveal key={pkg.id} delay={index * 0.05}>
                <div className="group flex h-full flex-col overflow-hidden rounded-[30px] border border-blue-100 bg-white shadow-[0_24px_70px_-40px_rgba(37,99,235,0.45)] transition hover:-translate-y-2">
                  <div className="relative h-64 overflow-hidden">
                    <img
                      src={pkg.image}
                      alt={pkg.title}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                      onError={(event) => {
                        const fallbackImage = CITY_IMAGE_MAP[pkg.location] || CITY_IMAGE_MAP.Pokhara;
                        if (event.currentTarget.src !== fallbackImage) {
                          event.currentTarget.src = fallbackImage;
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                    <div className="absolute bottom-5 left-5">
                      <div className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-white backdrop-blur">
                        {pkg.location}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="min-h-[96px] text-2xl font-black text-slate-950">{pkg.title}</h3>
                      <div className="flex items-center gap-1 text-amber-400">
                        <Star className="h-4 w-4 fill-current" />
                        <span className="text-sm font-bold text-slate-700">{pkg.rating}</span>
                      </div>
                    </div>
                    <p className="mt-3 min-h-[84px] text-sm leading-7 text-slate-600">{pkg.description}</p>
                    <div className="mt-5 flex items-center justify-between text-sm text-slate-500">
                      <div className="flex items-center gap-2">
                        <Clock3 className="h-4 w-4 text-blue-600" />
                        {pkg.duration}
                      </div>
                      <div className="font-black text-blue-700">Rs. {Number(pkg.price).toLocaleString()}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePlanPackage(pkg)}
                      className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5"
                    >
                      Plan This Trip
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Reveal>
            )
          )}
        </div>
      </section>

      <section className="bg-slate-950 py-20 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
          <SectionHeading
            eyebrow="Why Choose Us"
            title="A travel platform that feels premium without hiding the workflow"
            description="The frontend is now designed to feel cinematic and clean while preserving the real route search, bus booking, package planning, and account flows underneath."
            theme="light"
          />
          <div className="grid gap-5">
            {whyChooseUs.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 0.05}>
                  <div className="rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur">
                    <div className="flex items-start gap-4">
                      <div className="rounded-2xl bg-white/10 p-3 text-cyan-200">
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black">{item.title}</h3>
                        <p className="mt-2 text-sm leading-7 text-slate-300">{item.description}</p>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
            <div className="grid gap-3 sm:grid-cols-2">
              {TRUST_BADGES.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24">
        <PremiumCTA
          eyebrow="Ready To Book"
          title="Find your next route, plan your package, or build a custom trip"
          description="Search buses, compare routes, and move into bookings with cleaner UI, better hierarchy, and connected trip actions."
          primaryLabel="Find Bus"
          primaryTo="/buses"
          secondaryLabel="Start Custom Plan"
          secondaryTo="/custom-plan"
        />
      </section>
    </div>
  );
}

