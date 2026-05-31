import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, Bus, CalendarDays, TrendingUp, Users, Wallet } from "lucide-react";
import { toast } from "react-toastify";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    counts: { buses: 0, routes: 0, bookings: 0, cancelled: 0, users: 0, revenue: 0 },
    recentBookings: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("https://fyp-code-backend.onrender.com/api/admin/stats", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();

        if (data.success) {
          setStats(data.data);
        } else {
          toast.error(data.message || "Failed to load stats");
        }
      } catch (error) {
        toast.error("Error connecting to server");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return <div className="rounded-[32px] bg-white p-10 text-center text-gray-500 shadow-sm">Loading dashboard...</div>;
  }

  const statCards = [
    {
      title: "Total Bookings",
      value: stats.counts.bookings,
      note: `${stats.counts.cancelled} cancelled`,
      icon: CalendarDays,
      theme: "from-blue-600 to-cyan-500"
    },
    {
      title: "Active Buses",
      value: stats.counts.buses,
      note: `Across ${stats.counts.routes} routes`,
      icon: Bus,
      theme: "from-emerald-500 to-teal-500"
    },
    {
      title: "Total Users",
      value: stats.counts.users,
      note: "Passenger and admin accounts",
      icon: Users,
      theme: "from-indigo-500 to-violet-500"
    },
    {
      title: "Revenue (Est)",
      value: `Rs. ${Number(stats.counts.revenue || 0).toLocaleString()}`,
      note: "Paid bookings only",
      icon: Wallet,
      theme: "from-amber-500 to-orange-500"
    }
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-[32px] bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.16),_transparent_24%),linear-gradient(135deg,#1d4ed8_0%,#2563eb_46%,#0f172a_100%)] p-8 text-white shadow-[0_24px_80px_-32px_rgba(37,99,235,0.55)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-100">Control Center</p>
            <h3 className="mt-3 text-4xl font-extrabold">Travel operations at a glance</h3>
            <p className="mt-4 max-w-2xl text-blue-100">
              Monitor booking flow, fleet availability, and passenger activity from one place.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Link to="/admin/bookings" className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-semibold backdrop-blur transition hover:bg-white/15">
              Booking desk
            </Link>
            <Link to="/admin/buses" className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-semibold backdrop-blur transition hover:bg-white/15">
              Fleet control
            </Link>
            <Link to="/admin/routes" className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-semibold backdrop-blur transition hover:bg-white/15">
              Route setup
            </Link>
            <Link to="/admin/packages" className="rounded-2xl bg-white/10 px-5 py-4 text-sm font-semibold backdrop-blur transition hover:bg-white/15">
              Manage packages
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-[28px] border border-blue-100 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-500">{card.title}</p>
                  <h3 className="mt-2 text-3xl font-extrabold text-slate-900">{card.value}</h3>
                </div>
                <div className={`rounded-2xl bg-gradient-to-br ${card.theme} p-3 text-white shadow-lg`}>
                  <Icon className="h-6 w-6" />
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-500">{card.note}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
        <div className="rounded-[28px] border border-blue-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-blue-50 p-3 text-blue-700">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Quick Snapshot</h3>
              <p className="text-sm text-slate-500">Operational highlights</p>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Route coverage</span>
                <span className="font-bold text-slate-900">{stats.counts.routes}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Cancellation pressure</span>
                <span className="font-bold text-slate-900">{stats.counts.cancelled}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Bookings per active bus</span>
                <span className="font-bold text-slate-900">
                  {stats.counts.buses ? (stats.counts.bookings / stats.counts.buses).toFixed(1) : "0.0"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-emerald-700">
              <TrendingUp className="h-4 w-4" />
              Live data now comes from the Mongo booking and route tables.
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-blue-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
            <h3 className="font-semibold text-slate-800">Recent Bookings</h3>
            <Link to="/admin/bookings" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 transition hover:text-blue-800">
              View All
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-6 py-3 font-medium">User</th>
                  <th className="px-6 py-3 font-medium">Route</th>
                  <th className="px-6 py-3 font-medium">Bus</th>
                  <th className="px-6 py-3 font-medium">Passengers</th>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentBookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{booking.user.name}</div>
                      <div className="text-xs text-slate-500">{booking.user.email}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {booking.schedule.route.from} -> {booking.schedule.route.to}
                    </td>
                    <td className="px-6 py-4 text-slate-600">{booking.schedule.bus.busName}</td>
                    <td className="px-6 py-4 text-slate-600">{booking.passengerCount || 0}</td>
                    <td className="px-6 py-4 text-slate-600">{new Date(booking.createdAt).toLocaleDateString()}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${booking.status === "confirmed" ? "bg-green-100 text-green-700" :
                          booking.status === "completed" ? "bg-blue-100 text-blue-700" :
                          booking.status === "cancelled" ? "bg-red-100 text-red-700" :
                          "bg-amber-100 text-amber-700"
                        }`}>
                        {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))}
                {stats.recentBookings.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-6 py-10 text-center text-slate-500">
                      No recent bookings found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
