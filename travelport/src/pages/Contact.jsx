import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
  Youtube,
} from "lucide-react";
import PremiumCTA from "../components/ui/PremiumCTA";
import Reveal from "../components/ui/Reveal";
import SectionHeading from "../components/ui/SectionHeading";
import { CITY_IMAGE_MAP } from "../data/siteContent";

const contactInfo = [
  {
    icon: Phone,
    title: "Phone",
    content: "+977 1-1234567",
    subContent: "+977 980-1234567",
  },
  {
    icon: Mail,
    title: "Email",
    content: "info@travelport.com",
    subContent: "support@travelport.com",
  },
  {
    icon: MapPin,
    title: "Address",
    content: "Kathmandu, Nepal",
    subContent: "New Road, Kathmandu 44600",
  },
  {
    icon: Clock,
    title: "Office Hours",
    content: "Sunday - Friday",
    subContent: "7:00 AM - 8:00 PM",
  },
];

const responsePromises = [
  "Route guidance with your selected origin and destination in mind",
  "Package support for fixed itineraries and custom plans",
  "Booking help for seats, payments, tracking, and profile history",
];

const socialLinks = [
  { label: "Facebook", href: "https://www.facebook.com", icon: Facebook },
  { label: "Instagram", href: "https://www.instagram.com", icon: Instagram },
  { label: "YouTube", href: "https://www.youtube.com", icon: Youtube },
];

export default function Contact() {
  const location = useLocation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!location.state) {
      return;
    }

    setFormData((prev) => ({
      ...prev,
      subject: location.state.subject || prev.subject,
      message: location.state.message || prev.message,
    }));
  }, [location.state]);

  const planningContext = location.state?.packageTitle
    ? {
        title: location.state.packageTitle,
        subtitle: `${location.state.location || "Nepal"} - ${
          location.state.duration || "Flexible duration"
        }`,
        budget: location.state.budget,
      }
    : null;

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);

    try {
      const { contactAPI } = await import("../utils/api");
      const response = await contactAPI.submit(formData);

      if (response.success) {
        setSuccess(true);
        setFormData({
          name: "",
          email: "",
          phone: "",
          subject: "",
          message: "",
        });
        setTimeout(() => setSuccess(false), 5000);
      }
    } catch (error) {
      alert(error.message || "Failed to send message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full overflow-hidden">
      <section className="relative overflow-hidden px-6 py-24 text-white">
        <div className="absolute inset-0">
          <img
            src={CITY_IMAGE_MAP.Kathmandu}
            alt="TravelPort Nepal contact support"
            className="h-full w-full object-cover"
          />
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
              Contact Support
            </div>
            <h1 className="mt-6 text-5xl font-black tracking-tight md:text-6xl">
              Talk to the team behind your next Nepal journey
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-blue-100">
              Send route questions, package requests, booking issues, or custom trip ideas through one connected support flow.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        {planningContext ? (
          <Reveal className="mb-10 rounded-[34px] border border-blue-100 bg-[linear-gradient(135deg,#1d4ed8_0%,#0891b2_100%)] p-6 text-white shadow-[0_24px_70px_-38px_rgba(37,99,235,0.55)] md:p-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.22em] text-blue-100">
                  <Sparkles className="h-4 w-4" />
                  Trip Planner Ready
                </div>
                <h2 className="mt-4 text-3xl font-black tracking-tight">{planningContext.title}</h2>
                <p className="mt-2 text-sm font-semibold text-blue-100">{planningContext.subtitle}</p>
                {planningContext.budget ? (
                  <p className="mt-3 text-sm font-bold">
                    Starting budget: Rs. {Number(planningContext.budget).toLocaleString()}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => navigate("/packages")}
                className="inline-flex items-center justify-center gap-2 self-start rounded-2xl bg-white px-6 py-4 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:bg-blue-50"
              >
                View Other Packages
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>
        ) : null}

        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.85fr]">
          <Reveal>
            <div className="rounded-[34px] border border-blue-100 bg-white p-7 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)] md:p-9">
              <SectionHeading
                eyebrow="Message Us"
                title="Send us the details"
                description="The form stays connected to package and route context when you arrive from another TravelPort page."
              />

              {success ? (
                <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
                  Thank you for your message. We will get back to you soon.
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-bold text-slate-700">Name</span>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      placeholder="Your name"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-bold text-slate-700">Email</span>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      placeholder="your@email.com"
                    />
                  </label>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-bold text-slate-700">Phone</span>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      placeholder="+977 980-1234567"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-bold text-slate-700">Subject</span>
                    <input
                      type="text"
                      name="subject"
                      value={formData.subject}
                      onChange={handleChange}
                      required
                      className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                      placeholder="What's this about?"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-sm font-bold text-slate-700">Message</span>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows="6"
                    className="mt-2 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-semibold leading-7 text-slate-800 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    placeholder="Tell us more..."
                  />
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send className="h-5 w-5" />
                  {loading ? "Sending..." : "Send Message"}
                </button>
              </form>
            </div>
          </Reveal>

          <div className="space-y-6">
            {contactInfo.map((info, index) => {
              const Icon = info.icon;
              return (
                <Reveal key={info.title} delay={index * 0.05}>
                  <div className="rounded-[30px] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)] transition hover:-translate-y-1">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-black text-slate-950">{info.title}</h3>
                        <p className="mt-2 text-sm font-semibold text-slate-700">{info.content}</p>
                        <p className="mt-1 text-sm text-slate-500">{info.subContent}</p>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}

            <Reveal delay={0.18}>
              <div className="rounded-[30px] bg-slate-950 p-6 text-white shadow-[0_24px_70px_-42px_rgba(15,23,42,0.7)]">
                <div className="text-sm font-black uppercase tracking-[0.22em] text-cyan-100">
                  Follow Along
                </div>
                <div className="mt-5 flex gap-3">
                  {socialLinks.map((link) => {
                    const Icon = link.icon;
                    return (
                      <a
                        key={link.label}
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={link.label}
                        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white transition hover:bg-white/15"
                      >
                        <Icon className="h-5 w-5" />
                      </a>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-slate-950 py-20 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="What To Expect"
            title="Support that keeps the whole trip in view"
            description="Use the same contact flow whether you are browsing buses, comparing packages, or checking what happened after booking."
            theme="light"
          />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {responsePromises.map((promise, index) => (
              <Reveal key={promise} delay={index * 0.05}>
                <div className="rounded-[30px] border border-white/10 bg-white/5 p-6 backdrop-blur">
                  <div className="text-sm font-black uppercase tracking-[0.22em] text-cyan-100">
                    0{index + 1}
                  </div>
                  <p className="mt-5 text-lg font-bold leading-8 text-white">{promise}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Find Us"
            title="Visit the TravelPort Nepal office"
            description="Our Kathmandu office is placed close to central travel services for faster route and booking coordination."
          />
          <a
            href="https://www.google.com/maps/search/?api=1&query=New+Road+Kathmandu+Nepal"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-950 px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-0.5"
          >
            Open in Google Maps
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <Reveal>
          <div className="overflow-hidden rounded-[34px] border border-blue-100 bg-white shadow-[0_24px_70px_-42px_rgba(37,99,235,0.42)]">
            <iframe
              title="TravelPort Office Map"
              src="https://www.openstreetmap.org/export/embed.html?bbox=85.309%2C27.709%2C85.339%2C27.729&layer=mapnik&marker=27.7172%2C85.3240"
              className="h-96 w-full md:h-[28rem]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="flex flex-col gap-3 border-t border-blue-100 bg-slate-50 px-6 py-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3 text-sm font-bold text-slate-700">
                <MapPin className="h-5 w-5 text-blue-600" />
                New Road, Kathmandu, Nepal
              </div>
              <div className="text-sm font-semibold text-slate-500">Kathmandu 44600</div>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24">
        <PremiumCTA
          eyebrow="Ready To Move"
          title="Prefer to start with live bus options?"
          description="Jump into Find Bus and come back to contact support only when you need route help, package planning, or booking assistance."
          primaryLabel="Find Bus"
          primaryTo="/buses"
          secondaryLabel="Browse Routes"
          secondaryTo="/routes"
        />
      </section>
    </div>
  );
}
