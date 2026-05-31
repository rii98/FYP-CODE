import { useEffect, useMemo, useState, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ArrowRight, Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/logo.png";
import { authAPI, notificationsAPI } from "../utils/api";
import { toast } from "react-toastify";

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/routes", label: "Routes" },
  { to: "/packages", label: "Packages" },
  { to: "/buses", label: "Find Bus" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Notifications State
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

  const fetchNotifications = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const response = await notificationsAPI.getAll();
      if (response.success) {
        setNotifications(response.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const handleMarkAsRead = async (id) => {
    try {
      const response = await notificationsAPI.markAsRead(id);
      if (response.success) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      }
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const response = await notificationsAPI.markAllAsRead();
      if (response.success) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        toast.success("All notifications marked as read");
      }
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const unreadCount = useMemo(() => {
    return notifications.filter(n => !n.isRead).length;
  }, [notifications]);

  const getNotificationTarget = (notification) => {
    // Prefer the deep-link stored on the notification (most reliable).
    if (notification.link) {
      return notification.link;
    }
    const text = `${notification.title || ""} ${notification.message || ""}`.toLowerCase();
    const bookingMatch = String(notification.message || "").match(/booking\s*(?:id)?\s*#?([a-z0-9-]+)/i);
    const bookingId = bookingMatch?.[1] || "";
    const isPackage = text.includes("package") || text.includes("trip package");

    if (isPackage) {
      return bookingId ? `/my-trips?bookingId=${bookingId.toUpperCase()}` : "/my-trips";
    }

    const isHistory = text.includes("cancel") || text.includes("refund") || text.includes("completed");
    const params = new URLSearchParams({
      tab: "bookings",
      section: isHistory ? "history" : "active"
    });

    if (bookingId) {
      params.set("bookingId", bookingId);
    }

    params.set("type", "bus");

    return `/profile?${params.toString()}`;
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await handleMarkAsRead(notification.id);
    }

    setShowNotifications(false);
    navigate(getNotificationTarget(notification), {
      state: {
        tab: "bookings",
        notification,
        refreshAt: Date.now()
      }
    });
    fetchNotifications();
  };

  useEffect(() => {
    const syncUser = () => {
      const storedUser = localStorage.getItem("user");
      setUser(storedUser ? JSON.parse(storedUser) : null);
    };

    syncUser();
    window.addEventListener("storage", syncUser);
    return () => window.removeEventListener("storage", syncUser);
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const userInitial = useMemo(() => {
    if (!user?.name) return "T";
    return user.name.charAt(0).toUpperCase();
  }, [user]);

  const handleLogout = () => {
    authAPI.logout();
    setUser(null);
    toast.success("Logged out successfully");
    navigate("/");
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive
      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
      : "text-slate-700 hover:bg-blue-50 hover:text-blue-700"
    }`;

  return (
    <header
      className={`sticky top-0 z-50 px-3 pt-3 pb-3 transition-colors duration-300 ${isScrolled
          ? "bg-white/80 backdrop-blur-md shadow-[0_6px_24px_-16px_rgba(15,23,42,0.35)]"
          : "bg-transparent"
        }`}
    >
      <nav
        className={`mx-auto max-w-7xl rounded-[28px] border transition-all duration-300 ${isScrolled
            ? "border-slate-200 bg-white shadow-[0_16px_36px_rgba(0,0,0,0.08)]"
            : "border-white/20 bg-white/95 shadow-[0_10px_35px_-15px_rgba(15,23,42,0.1)]"
          }`}
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img
              src={logo}
              alt="TravelPort Nepal"
              className="h-12 w-12 rounded-full border border-blue-100 bg-white object-contain p-1 shadow-sm"
            />
            <div className="min-w-0">
              <div className="truncate text-xl font-black tracking-tight text-blue-900">
                TravelPort Nepal
              </div>
              <div className="truncate text-xs text-slate-500">
                Home for travellers, get away for dreamers
              </div>
            </div>
          </Link>

          <div className="hidden items-center gap-2 lg:flex">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === "/"} className={navLinkClass}>
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            {user ? (
              <>
                {/* Notifications Bell */}
                <div className="relative" ref={notificationsRef}>
                  <button
                    onClick={() => {
                      if (!showNotifications) fetchNotifications();
                      setShowNotifications(prev => !prev);
                    }}
                    className="relative rounded-full border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50"
                  >
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-[10px] font-black text-white ring-2 ring-white animate-bounce">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {showNotifications && (
                      <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 15 }}
                        className="absolute right-0 mt-3 w-80 overflow-hidden rounded-[24px] border border-blue-100 bg-white shadow-[0_24px_50px_-24px_rgba(37,99,235,0.24)] backdrop-blur-md p-4 text-slate-800 z-50"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <span className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                            🔔 Notifications
                          </span>
                          {unreadCount > 0 && (
                            <button
                              onClick={handleMarkAllAsRead}
                              className="text-[10px] font-black uppercase tracking-wider text-blue-600 hover:text-blue-800 transition"
                            >
                              Mark all read
                            </button>
                          )}
                        </div>

                        <div className="mt-3 max-h-60 overflow-y-auto space-y-2 pr-1">
                          {notifications.length > 0 ? (
                            notifications.map((n) => (
                              <div
                                key={n.id}
                                onClick={() => handleNotificationClick(n)}
                                className={`rounded-xl p-3 text-left transition cursor-pointer ${
                                  n.isRead
                                    ? "bg-slate-50 hover:bg-slate-100/80"
                                    : "bg-blue-50/70 border border-blue-100/50 hover:bg-blue-50"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`text-xs font-black leading-tight ${n.isRead ? "text-slate-700" : "text-blue-900"}`}>
                                    {n.title}
                                  </span>
                                  {!n.isRead && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] font-medium leading-relaxed text-slate-600">
                                  {n.message}
                                </p>
                                <span className="mt-2 block text-[9px] font-bold text-slate-400">
                                  {new Date(n.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                            ))
                          ) : (
                            <div className="py-8 text-center">
                              <span className="text-2xl">🎉</span>
                              <p className="mt-2 text-xs font-bold text-slate-500 uppercase tracking-widest">
                                All caught up!
                              </p>
                              <p className="text-[10px] text-slate-400 mt-1">
                                No new notifications.
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <Link
                  to="/profile"
                  className="flex items-center gap-3 rounded-full border border-slate-200 bg-white/80 px-3 py-2 text-sm font-semibold text-slate-800 transition hover:border-blue-200 hover:bg-blue-50"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                      {userInitial}
                    </div>
                  )}
                  <span className="max-w-[180px] truncate">{user.name}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="rounded-full bg-gradient-to-r from-rose-600 to-red-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-600/20 transition hover:-translate-y-0.5"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-3 text-sm font-semibold text-slate-700 transition hover:text-blue-700"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5"
                >
                  Start Booking
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-slate-200 lg:hidden"
            >
              <div className="space-y-2 px-4 py-4">
                {navLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === "/"}
                    className={({ isActive }) =>
                      `block rounded-2xl px-4 py-3 text-sm font-semibold ${isActive
                        ? "bg-blue-600 text-white"
                        : "bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
                <div className="pt-2">
                  {user ? (
                    <div className="space-y-2">
                      <Link
                        to="/profile"
                        className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800"
                      >
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.name} className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                            {userInitial}
                          </div>
                        )}
                        <span>{user.name}</span>
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="w-full rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-4 py-3 text-sm font-bold text-white"
                      >
                        Logout
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      <Link
                        to="/login"
                        className="rounded-2xl bg-slate-50 px-4 py-3 text-center text-sm font-semibold text-slate-800"
                      >
                        Login
                      </Link>
                      <Link
                        to="/signup"
                        className="rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 text-center text-sm font-bold text-white"
                      >
                        Start Booking
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </nav>
    </header>
  );
}
