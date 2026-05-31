import { useMemo } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowRight, CheckCircle2, Headphones, MapPin, Ticket } from "lucide-react";

export default function PackageBookingSuccess() {
  const location = useLocation();
  const booking = location.state?.booking;

  const formattedDate = useMemo(() => {
    if (!booking?.travelDate) {
      return "";
    }

    return new Date(booking.travelDate).toLocaleDateString();
  }, [booking]);

  if (!booking) {
    return <Navigate to="/packages" replace />;
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eef5ff_0%,#ffffff_100%)] py-20">
      <div className="mx-auto max-w-5xl px-6">
        <div className="rounded-[36px] border border-blue-100 bg-white shadow-[0_28px_90px_-36px_rgba(37,99,235,0.35)]">
          <div className="rounded-t-[36px] bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.18),_transparent_26%),linear-gradient(135deg,#1d4ed8_0%,#2563eb_58%,#1e40af_100%)] px-8 py-12 text-white">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h1 className="mt-6 text-4xl font-extrabold md:text-5xl">Your trip booking request has been successfully submitted.</h1>
            <p className="mt-4 max-w-2xl text-lg text-blue-100">
              Our travel team will review it shortly. They may confirm it directly or send you a negotiated offer to accept inside My Trips.
            </p>
          </div>

          <div className="grid gap-8 px-8 py-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-6">
              <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-6">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-700">Booking ID</p>
                <p className="mt-3 text-3xl font-extrabold text-slate-900">{booking.bookingId}</p>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-6">
                <h2 className="text-2xl font-extrabold text-slate-900">Trip Details</h2>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Destination</p><p className="mt-2 font-bold text-slate-900">{booking.destination}</p></div>
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Package</p><p className="mt-2 font-bold text-slate-900">{booking.packageTitle}</p></div>
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Travel Date</p><p className="mt-2 font-bold text-slate-900">{formattedDate}</p></div>
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Travelers</p><p className="mt-2 font-bold text-slate-900">{booking.travelerCount}</p></div>
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Payment</p><p className="mt-2 font-bold text-slate-900">{booking.paymentMethod === "ESEWA" ? "eSewa Pay" : "Book with Cash"}</p></div>
                  <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Status</p><p className="mt-2 font-bold capitalize text-slate-900">{booking.status}</p></div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-[28px] border border-slate-200 bg-slate-950 p-6 text-white">
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-300">Next Actions</p>
                <div className="mt-5 space-y-4">
                  <Link to="/my-trips" className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-4 text-sm font-bold text-white transition hover:bg-blue-700">
                    Track My Trip
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/" className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 px-5 py-4 text-sm font-bold text-white transition hover:bg-white/10">
                    Return Home
                  </Link>
                </div>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-6">
                <h3 className="text-2xl font-extrabold text-slate-900">Support</h3>
                <div className="mt-5 space-y-4 text-sm text-slate-700">
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4"><Ticket className="h-5 w-5 text-blue-600" />Keep your booking ID ready for all follow-ups.</div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4"><MapPin className="h-5 w-5 text-blue-600" />Pickup, itinerary, and price can be adjusted by the travel team before final acceptance.</div>
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4"><Headphones className="h-5 w-5 text-blue-600" />Contact support if you need date or traveler changes.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
