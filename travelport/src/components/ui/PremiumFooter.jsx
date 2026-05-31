import { Link } from "react-router-dom";
import { MapPin, Mail, Phone, ArrowRight } from "lucide-react";
import logo from "../../assets/logo.png";

export default function PremiumFooter() {
  return (
    <footer className="relative overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.28),_transparent_30%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.16),_transparent_30%)]" />
      <div className="relative mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_0.8fr_0.8fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-3">
              <img src={logo} alt="TravelPort Nepal" className="h-14 w-14 rounded-full bg-white object-contain p-1" />
              <div>
                <div className="text-2xl font-black">TravelPort Nepal</div>
                <div className="text-sm text-slate-400">Premium travel and bus booking experience</div>
              </div>
            </Link>
            <p className="mt-6 max-w-md text-sm leading-7 text-slate-400">
              Book routes, plan custom trips, track buses live, and manage travel with one connected Nepal travel platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {["eSewa Ready", "Cash Booking", "Live Tracking"].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold">Explore</h3>
            <div className="mt-5 flex flex-col gap-3 text-sm text-slate-300">
              <Link to="/" className="hover:text-white">Home</Link>
              <Link to="/routes" className="hover:text-white">Routes</Link>
              <Link to="/packages" className="hover:text-white">Packages</Link>
              <Link to="/buses" className="hover:text-white">Find Bus</Link>
              <Link to="/about" className="hover:text-white">About</Link>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold">Support</h3>
            <div className="mt-5 flex flex-col gap-3 text-sm text-slate-300">
              <Link to="/contact" className="hover:text-white">Contact</Link>
              <Link to="/my-trips" className="hover:text-white">My Trips</Link>
              <Link to="/profile" className="hover:text-white">Profile</Link>
              <span className="text-slate-500">Privacy Policy</span>
              <span className="text-slate-500">Terms of Service</span>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold">Stay Updated</h3>
            <p className="mt-5 text-sm leading-7 text-slate-400">
              Travel updates, seasonal packages, and premium route alerts.
            </p>
            <div className="mt-4 flex rounded-2xl border border-white/10 bg-white/5 p-1">
              <input
                type="email"
                placeholder="Your email"
                className="min-w-0 flex-1 bg-transparent px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 text-sm font-bold">
                Join
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-6 space-y-3 text-sm text-slate-300">
              <div className="flex items-center gap-3"><Mail className="h-4 w-4 text-blue-300" /> info@travelport.com</div>
              <div className="flex items-center gap-3"><Phone className="h-4 w-4 text-blue-300" /> +977 1-1234567</div>
              <div className="flex items-center gap-3"><MapPin className="h-4 w-4 text-blue-300" /> Kathmandu, Nepal</div>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 text-sm text-slate-500">
          Copyright {new Date().getFullYear()} TravelPort Nepal. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
