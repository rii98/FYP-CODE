import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState, useRef } from "react";
import { Bell, Bus, CalendarDays, LayoutDashboard, LogOut, Luggage, Map, ShieldCheck, Tag, Users, Star } from "lucide-react";
import { authAPI, notificationsAPI } from "../utils/api";

const navItems = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, hint: "Overview" },
  { to: "/admin/buses", label: "Buses", icon: Bus, hint: "Fleet control" },
  { to: "/admin/routes", label: "Routes", icon: Map, hint: "Schedule setup" },
  { to: "/admin/bookings", label: "Bookings", icon: CalendarDays, hint: "Live operations" },
  { to: "/admin/package-trips", label: "Package Trips", icon: Luggage, hint: "Approve requests" },
  { to: "/admin/packages", label: "Manage Packages", icon: Tag, hint: "Edit tour deals" },
  { to: "/admin/users", label: "Users", icon: Users, hint: "Passenger list" },
  { to: "/admin/reviews", label: "Reviews", icon: Star, hint: "User feedback" }
];

const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch (_error) {
    return null;
  }
};

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useMemo(() => getUser(), [location.pathname]);
  const activeItem = navItems.find((item) => location.pathname.startsWith(item.to));
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationsRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );

  const fetchNotifications = async () => {
    if (!localStorage.getItem("token")) return;

    try {
      const response = await notificationsAPI.getAll();
      if (response.success) {
        setNotifications(response.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch admin notifications:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  const getNotificationTarget = (notification) => {
    // Prefer the deep-link stored on the notification (most reliable).
    if (notification.link) {
      return notification.link;
    }
    const text = `${notification.title || ""} ${notification.message || ""}`.toLowerCase();
    const bookingMatch = String(notification.message || "").match(/booking\s*(?:id)?\s*#?([a-z0-9-]+)/i);
    const bookingId = bookingMatch?.[1] || "";

    if (text.includes("package")) {
      return bookingId ? `/admin/package-trips?bookingId=${bookingId.toUpperCase()}` : "/admin/package-trips";
    }
    if (text.includes("bus booking") || text.includes("round trip") || text.includes("booking #")) return "/admin/bookings";
    if (text.includes("user registered") || text.includes("passenger account")) return "/admin/users";
    if (text.includes("contact message")) return "/admin/dashboard";

    return "/admin/dashboard";
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      try {
        await notificationsAPI.markAsRead(notification.id);
        setNotifications((prev) => prev.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)));
      } catch (error) {
        console.error("Failed to mark notification read:", error);
      }
    }

    setShowNotifications(false);
    navigate(getNotificationTarget(notification), {
      state: { notification, refreshAt: Date.now() }
    });
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    try {
      const response = await notificationsAPI.markAllAsRead();
      if (response.success) {
        setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      }
    } catch (error) {
      console.error("Failed to mark notifications read:", error);
    }
  };

  const handleLogout = () => {
    authAPI.logout();
    window.location.href = "/admin/login";
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eef4ff_0%,#f8fbff_46%,#ffffff_100%)] text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[280px_1fr]">
        <aside className="border-r border-slate-800 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.24),_transparent_28%),linear-gradient(180deg,#081226_0%,#0b1733_52%,#0a1328_100%)] px-4 py-6 text-white">
          <div className="rounded-[28px] border border-white/10 bg-white/5 p-4 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-lg font-extrabold shadow-lg shadow-blue-950/30">
                T
              </div>
              <div>
                <h1 className="text-3xl font-extrabold leading-none">TravelPort Admin</h1>
                <p className="mt-1 text-sm text-slate-300">Operations and fleet control</p>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-[28px] border border-white/10 bg-white/5 p-3">
            <p className="px-3 pb-3 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Navigation</p>
            <nav className="space-y-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`group flex items-center justify-between rounded-2xl px-4 py-3 transition ${
                      active
                        ? "bg-blue-600 text-white shadow-[0_18px_40px_-18px_rgba(59,130,246,0.8)]"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`rounded-xl p-2 ${active ? "bg-white/15" : "bg-white/5 group-hover:bg-white/10"}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="font-semibold">{item.label}</div>
                        <div className={`text-xs ${active ? "text-blue-100" : "text-slate-500 group-hover:text-slate-300"}`}>{item.hint}</div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 rounded-[28px] border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-sm font-bold">
                {String(user?.name || "A").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.name || "Administrator"}</p>
                <p className="truncate text-xs text-slate-400">{user?.email || "admin@travelport.com"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </aside>

        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-20 border-b border-blue-100 bg-white/80 px-6 py-5 backdrop-blur">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-700">Administration</p>
                <h2 className="mt-2 text-3xl font-extrabold text-slate-900">{activeItem?.label || "Admin"}</h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!showNotifications) fetchNotifications();
                      setShowNotifications((prev) => !prev);
                    }}
                    className="relative rounded-2xl border border-blue-100 bg-white p-3 text-blue-700 shadow-sm transition hover:bg-blue-50"
                    aria-label="Admin notifications"
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 ? (
                      <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white ring-2 ring-white">
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>

                  {showNotifications ? (
                    <div className="absolute right-0 top-14 z-40 w-96 overflow-hidden rounded-[24px] border border-blue-100 bg-white p-4 shadow-[0_24px_70px_-30px_rgba(15,23,42,0.35)]">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <p className="text-sm font-black text-slate-900">Admin Notifications</p>
                          <p className="text-xs text-slate-500">{unreadCount} unread</p>
                        </div>
                        {unreadCount > 0 ? (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-xs font-bold text-blue-700 hover:text-blue-900"
                          >
                            Mark all read
                          </button>
                        ) : null}
                      </div>

                      <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                        {notifications.length > 0 ? (
                          notifications.map((notification) => (
                            <button
                              key={notification.id}
                              type="button"
                              onClick={() => handleNotificationClick(notification)}
                              className={`block w-full rounded-2xl p-3 text-left transition ${
                                notification.isRead
                                  ? "bg-slate-50 text-slate-700 hover:bg-slate-100"
                                  : "border border-blue-100 bg-blue-50 text-blue-950 hover:bg-blue-100"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-black leading-5">{notification.title}</p>
                                {!notification.isRead ? <span className="mt-1 h-2 w-2 rounded-full bg-blue-600" /> : null}
                              </div>
                              <p className="mt-1 text-xs leading-5 text-slate-600">{notification.message}</p>
                              <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {new Date(notification.createdAt).toLocaleString()}
                              </p>
                            </button>
                          ))
                        ) : (
                          <div className="py-8 text-center text-sm font-semibold text-slate-500">
                            No notifications yet.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                  <ShieldCheck className="h-5 w-5 text-blue-700" />
                  Live control for buses, routes, bookings, package trips, and passengers
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-6 py-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
