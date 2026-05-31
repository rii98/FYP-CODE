import { motion } from "framer-motion";
import {
  Award,
  Bus,
  CheckCircle2,
  Headphones,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import SectionHeading from "../components/ui/SectionHeading";
import Reveal from "../components/ui/Reveal";
import PremiumCTA from "../components/ui/PremiumCTA";
import { CITY_IMAGE_MAP, TESTIMONIALS } from "../data/siteContent";

const stats = [
  { icon: Users, number: "50K+", label: "Happy Travelers" },
  { icon: MapPin, number: "100+", label: "Routes Covered" },
  { icon: Award, number: "15+", label: "Years Experience" },
  { icon: HeartHandshake, number: "98%", label: "Satisfaction Rate" },
];

const timeline = [
  {
    year: "2011",
    title: "Started with a local route focus",
    description: "TravelPort Nepal began by simplifying core city-to-city journeys with dependable booking help.",
  },
  {
    year: "2017",
    title: "Expanded into package planning",
    description: "Pilgrimage, wildlife, and scenic travel packages were added for travelers needing more than transport.",
  },
  {
    year: "2024",
    title: "Connected search, seats, tracking, and profiles",
    description: "The platform evolved into a fuller trip lifecycle with booking updates, tracking links, and account history.",
  },
];

const valueCards = [
  {
    icon: ShieldCheck,
    title: "Safety first",
    description: "Reliable operators, clear trip status, and better confidence around planning and movement.",
  },
  {
    icon: Bus,
    title: "Comfort and clarity",
    description: "Premium buses, route visibility, and a cleaner booking experience that does not bury the essentials.",
  },
  {
    icon: Headphones,
    title: "Support with context",
    description: "Help for route gaps, trip planning, and package questions without losing what the traveler already selected.",
  },
];

export default function About() {
  return (
    <div className="w-full overflow-hidden">
      <section className="relative overflow-hidden px-6 py-24 text-white">
        <div className="absolute inset-0">
          <img src={CITY_IMAGE_MAP.Kathmandu} alt="About TravelPort Nepal" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(2,6,23,0.88)_0%,rgba(30,64,175,0.72)_45%,rgba(8,47,73,0.9)_100%)]" />
        </div>
        <div className="relative mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="max-w-3xl"
          >
            <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100 backdrop-blur">
              About TravelPort Nepal
            </div>
            <h1 className="mt-6 text-5xl font-black tracking-tight md:text-6xl">
              Designed to make travel across Nepal feel more organized and more human
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              We connect route search, bus booking, package planning, tracking, and support so travelers do not need to stitch the journey together themselves.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-6 md:grid-cols-4">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <Reveal key={stat.label} delay={index * 0.05}>
                <div className="rounded-[30px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)] transition hover:-translate-y-1">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
                    <Icon className="h-7 w-7" />
                  </div>
                  <div className="mt-6 text-4xl font-black text-slate-950">{stat.number}</div>
                  <div className="mt-2 text-sm font-semibold text-slate-500">{stat.label}</div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <SectionHeading
          eyebrow="Our Story"
          title="From route support to a connected travel platform"
          description="TravelPort Nepal grew from the practical need to make intercity travel easier and expanded into packages, trip updates, and more premium user flow."
        />
        <div className="space-y-5">
          {timeline.map((item, index) => (
            <Reveal key={item.year} delay={index * 0.06}>
              <div className="rounded-[30px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)]">
                <div className="text-sm font-black uppercase tracking-[0.24em] text-blue-700">{item.year}</div>
                <h3 className="mt-3 text-2xl font-black text-slate-950">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">{item.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-slate-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="Mission And Values"
            title="Built around trust, movement, and service"
            description="TravelPort Nepal is not just a ticketing shell. It aims to keep the search, booking, communication, and support loop intact."
            theme="light"
          />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {valueCards.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 0.05}>
                  <div className="rounded-[30px] border border-white/10 bg-white/5 p-6 backdrop-blur">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-cyan-200">
                      <Icon className="h-7 w-7" />
                    </div>
                    <h3 className="mt-6 text-2xl font-black">{item.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-300">{item.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <Reveal>
            <div className="rounded-[34px] border border-blue-100 bg-white p-8 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)]">
              <div className="text-sm font-black uppercase tracking-[0.24em] text-blue-700">Why travelers trust us</div>
              <div className="mt-6 space-y-4">
                {[
                  "Search, booking, and profile flows stay connected",
                  "Live bus tracking and booking status give more confidence",
                  "Packages and custom plans no longer break into disconnected contact flows",
                  "Support and admin oversight improve the travel lifecycle after booking too",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3 text-sm leading-7 text-slate-700">
                    <CheckCircle2 className="mt-1 h-4 w-4 flex-shrink-0 text-emerald-500" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="rounded-[34px] border border-blue-100 bg-white p-8 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)]">
              <div className="text-sm font-black uppercase tracking-[0.24em] text-blue-700">Team and partnerships</div>
              <p className="mt-6 text-sm leading-8 text-slate-600">
                TravelPort Nepal works as a collaboration layer between travelers, operators, support teams, and admins. As the product grows, this section can expand with partner logos, staff profiles, and route network maps.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-lg font-black text-slate-950">Operator Network</div>
                  <p className="mt-2 text-sm text-slate-600">Verified buses, stations, and route availability.</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-lg font-black text-slate-950">Support Coverage</div>
                  <p className="mt-2 text-sm text-slate-600">Route help, booking questions, and custom package coordination.</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-20">
        <SectionHeading
          eyebrow="Trust Banner"
          title="Customer confidence matters after the booking too"
          description={`"${TESTIMONIALS[0].quote}"`}
          align="center"
        />
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24">
        <PremiumCTA
          eyebrow="Next Journey"
          title="Start your next journey with confidence"
          description="Find a bus, browse routes, or move straight into package planning with the redesigned TravelPort Nepal experience."
          primaryLabel="Find Your Bus"
          primaryTo="/buses"
          secondaryLabel="Contact Us"
          secondaryTo="/contact"
        />
      </section>
    </div>
  );
}
