import { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
    Search,
    MapPin,
    Calendar,
    User,
    Bus,
    LocateFixed,
    PlaneTakeoff,
    Flag,
    AlertTriangle,
    CheckCircle2,
    Users,
    Clock3,
    Wallet,
    RotateCcw,
    Hourglass,
    XCircle,
    Banknote
} from "lucide-react";
import { toast } from "react-toastify";
import { bookingsAPI } from "../../utils/api";

const STAGES = [
    { key: "at_station", label: "At Station", icon: LocateFixed, classes: "border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700" },
    { key: "left_station", label: "Left", icon: PlaneTakeoff, classes: "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700" },
    { key: "arrived", label: "Arrived", icon: Flag, classes: "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700" },
    { key: "delayed", label: "Delayed", icon: AlertTriangle, classes: "border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700" },
    { key: "completed", label: "Complete Trip", icon: CheckCircle2, classes: "border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700" }
];

const formatMoney = (value) => `Rs. ${Number(value || 0).toLocaleString()}`;

export default function AdminBookings() {
    const [bookings, setBookings] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterStatus, setFilterStatus] = useState("all");
    const [searchParams] = useSearchParams();
    const targetBookingId = searchParams.get("bookingId");
    const scrolledToRef = useRef(null);

    // When opened from a notification deep-link, filter to and reveal that exact booking.
    useEffect(() => {
        if (!targetBookingId) return;
        setSearchTerm(targetBookingId);
        setFilterStatus("all");
    }, [targetBookingId]);

    useEffect(() => {
        if (!targetBookingId || loading) return;
        if (scrolledToRef.current === targetBookingId) return;
        const timer = setTimeout(() => {
            const el = document.getElementById(`booking-row-${targetBookingId}`);
            if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "center" });
                scrolledToRef.current = targetBookingId;
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [targetBookingId, loading, bookings]);

    useEffect(() => {
        fetchAll();
    }, []);

    const fetchAll = async () => {
        await Promise.all([fetchBookings(), fetchSummary()]);
    };

    const fetchBookings = async () => {
        try {
            const token = localStorage.getItem("token");
            const res = await fetch("https://fyp-code-backend.onrender.com/api/bookings/admin/all", {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                setBookings(data.data);
            }
        } catch (error) {
            toast.error("Failed to load bookings");
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const res = await bookingsAPI.adminFinancialSummary();
            if (res.success) {
                setSummary(res.data);
            }
        } catch (error) {
            // Non-fatal: cards just won't render
            console.error("Failed to load financial summary", error);
        }
    };

    const handleCancelBooking = async (id) => {
        if (!window.confirm("Cancel this user's booking? This frees up the seats and starts a refund if they paid.")) return;
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/bookings/${id}/admin-cancel`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                toast.success(data.message || "Booking cancelled");
                fetchAll();
            } else {
                toast.error(data.message || "Cancellation failed");
            }
        } catch (error) {
            toast.error("Process failed");
        }
    };

    const handleApproveRefund = async (id) => {
        if (!window.confirm("Approve this refund? The customer will be notified.")) return;
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`https://fyp-code-backend.onrender.com/api/bookings/${id}/approve-refund`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                toast.success("Refund approved successfully");
                fetchAll();
            } else {
                toast.error(data.message || "Approval failed");
            }
        } catch (error) {
            toast.error("Process failed");
        }
    };

    const updateBusStage = async (scheduleId, stage) => {
        if (stage === "completed" && !window.confirm("Mark this trip complete? Seats will be freed for reuse and all passengers notified.")) return;
        try {
            const token = localStorage.getItem("token");
            const res = await fetch("https://fyp-code-backend.onrender.com/api/gps/admin/stage", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ scheduleId, stage })
            });
            const data = await res.json();
            if (data.success) {
                toast.success(data.message);
                fetchAll();
            } else {
                toast.error(data.message || "Stage update failed");
            }
        } catch (error) {
            toast.error("Stage update failed");
        }
    };

    const filteredBookings = useMemo(() => {
        return bookings.filter((booking) => {
            const term = searchTerm.toLowerCase();
            const matchesSearch =
                (booking.user?.name || "").toLowerCase().includes(term) ||
                (booking.contactName || "").toLowerCase().includes(term) ||
                (booking.contactEmail || "").toLowerCase().includes(term) ||
                (booking.user?.email || "").toLowerCase().includes(term) ||
                (booking.schedule?.route?.from || "").toLowerCase().includes(term) ||
                (booking.schedule?.route?.to || "").toLowerCase().includes(term) ||
                booking.id.toString().includes(searchTerm);

            let matchesStatus = true;
            if (filterStatus === "refund") {
                matchesStatus = booking.paymentStatus === "refund pending";
            } else if (filterStatus !== "all") {
                matchesStatus = booking.status === filterStatus;
            }
            return matchesSearch && matchesStatus;
        });
    }, [bookings, searchTerm, filterStatus]);

    // Group ACTIVE schedules so stage controls render once per trip, not per row.
    const scheduleGroups = useMemo(() => {
        const map = new Map();
        filteredBookings.forEach((booking) => {
            const isActive = booking.status === "confirmed" || booking.status === "pending";
            if (!isActive) return;
            const id = booking.scheduleId;
            if (!map.has(id)) {
                map.set(id, {
                    scheduleId: id,
                    busName: booking.schedule?.bus?.busName || "Bus",
                    from: booking.schedule?.route?.from || "",
                    to: booking.schedule?.route?.to || "",
                    date: booking.schedule?.date,
                    passengerCount: booking.schedulePassengerCount || 0,
                    bookingCount: 0
                });
            }
            map.get(id).bookingCount += 1;
        });
        return Array.from(map.values());
    }, [filteredBookings]);

    const summaryCards = summary
        ? [
              {
                  label: "Total Collected",
                  value: formatMoney(summary.totalCollected),
                  hint: `${summary.confirmedCount + summary.completedCount} active bookings`,
                  icon: Wallet,
                  accent: "from-emerald-500 to-teal-500"
              },
              {
                  label: "Total Refunded",
                  value: formatMoney(summary.totalRefunded),
                  hint: `${summary.refundedCount} refunds processed`,
                  icon: RotateCcw,
                  accent: "from-rose-500 to-red-500"
              },
              {
                  label: "Pending Cash",
                  value: formatMoney(summary.pendingPaymentsAmount),
                  hint: `${summary.pendingPayments || 0} pay-on-board • added to revenue on completion`,
                  icon: Banknote,
                  accent: "from-amber-500 to-yellow-500"
              },
              {
                  label: "Pending Refunds",
                  value: formatMoney(summary.pendingRefunds),
                  hint: `${summary.refundPendingCount} awaiting approval`,
                  icon: Hourglass,
                  accent: "from-amber-500 to-orange-500"
              },
              {
                  label: "Failed Payments",
                  value: summary.failedPayments,
                  hint: `${formatMoney(summary.failedPaymentsAmount)} abandoned`,
                  icon: XCircle,
                  accent: "from-slate-500 to-slate-700"
              }
          ]
        : [];

    return (
        <div className="space-y-6">
            {/* Financial summary cards */}
            {summary && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    {summaryCards.map((card) => (
                        <div key={card.label} className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className={`absolute right-0 top-0 h-20 w-20 -translate-y-6 translate-x-6 rounded-full bg-gradient-to-br ${card.accent} opacity-10`} />
                            <div className="flex items-center gap-3">
                                <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${card.accent} text-white`}>
                                    <card.icon className="h-5 w-5" />
                                </div>
                                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{card.label}</p>
                            </div>
                            <div className="mt-3 text-2xl font-black text-gray-900">{card.value}</div>
                            <p className="mt-1 text-xs text-gray-400">{card.hint}</p>
                        </div>
                    ))}
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 shadow-sm sm:col-span-2 xl:col-span-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold uppercase tracking-wider text-blue-700">Net Revenue (Collected − Refunded)</span>
                            <span className="text-2xl font-black text-blue-900">{formatMoney(summary.netRevenue)}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Trip stage controls grouped by schedule */}
            {scheduleGroups.length > 0 && (
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <h3 className="mb-1 text-lg font-bold text-gray-900">Trip Stage Controls</h3>
                    <p className="mb-4 text-sm text-gray-500">Update the live stage once per scheduled trip. Completing a trip frees its seats.</p>
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {scheduleGroups.map((group) => (
                            <div key={group.scheduleId} className="rounded-xl border border-gray-100 bg-gray-50/70 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 font-bold text-gray-800">
                                        <Bus className="h-4 w-4 text-blue-500" />
                                        {group.busName}
                                    </div>
                                    <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700">
                                        {group.bookingCount} booking{group.bookingCount === 1 ? "" : "s"} · {group.passengerCount} pax
                                    </span>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                                    <span className="flex items-center gap-1">
                                        <MapPin className="h-3 w-3" /> {group.from} → {group.to}
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3" /> {group.date ? new Date(group.date).toLocaleDateString() : "N/A"}
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {STAGES.map((stage) => (
                                        <button
                                            key={stage.key}
                                            onClick={() => updateBusStage(group.scheduleId, stage.key)}
                                            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${stage.classes}`}
                                        >
                                            <stage.icon className="h-3.5 w-3.5" />
                                            {stage.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Search + filters */}
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 transform text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by name, email, route or Booking ID..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full rounded-lg border py-2 pl-10 pr-4 focus:border-blue-500 focus:outline-none"
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    {[
                        { key: "all", label: "All", active: "bg-blue-600 text-white" },
                        { key: "confirmed", label: "Confirmed", active: "bg-green-600 text-white" },
                        { key: "completed", label: "Completed", active: "bg-indigo-600 text-white" },
                        { key: "refund", label: "Refund Pending", active: "bg-amber-500 text-white" },
                        { key: "cancelled", label: "Cancelled", active: "bg-red-600 text-white" }
                    ].map((tab) => (
                        <button
                            key={tab.key}
                            onClick={() => setFilterStatus(tab.key)}
                            className={`rounded-lg px-4 py-2 text-sm font-medium ${filterStatus === tab.key ? tab.active : "border bg-white text-gray-700"}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Bookings table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="border-b border-gray-200 bg-gray-50">
                            <tr>
                                <th className="px-6 py-4 font-semibold text-gray-700">Booking Info</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">User Details</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Journey Details</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Amount</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Status</th>
                                <th className="px-6 py-4 text-right font-semibold text-gray-700">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-12 text-center text-gray-500">Loading bookings...</td>
                                </tr>
                            ) : (
                                filteredBookings.map((booking) => (
                                    <tr
                                        key={booking.id}
                                        id={`booking-row-${booking.id}`}
                                        className={`hover:bg-gray-50 ${targetBookingId && String(booking.id) === String(targetBookingId) ? "ring-2 ring-inset ring-blue-400 bg-blue-50/40" : ""}`}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-gray-900">#{booking.id}</div>
                                            <div className="text-xs text-gray-500">{new Date(booking.createdAt).toLocaleString()}</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <div className="mb-1 flex items-center gap-2">
                                                <User className="h-3 w-3 text-gray-400" />
                                                <span className="font-medium text-gray-900">{booking.contactName || booking.user?.name}</span>
                                            </div>
                                            <div className="pl-5 text-gray-500">{booking.contactEmail || booking.user?.email}</div>
                                            <div className="pl-5 text-gray-500">{booking.contactPhone || booking.user?.phone}</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <div className="mb-1 flex items-center gap-2">
                                                <Bus className="h-3 w-3 text-gray-400" />
                                                <span className="text-gray-800">{booking.schedule?.bus?.busName}</span>
                                            </div>
                                            <div className="mb-1 flex items-center gap-2">
                                                <MapPin className="h-3 w-3 text-gray-400" />
                                                <span className="text-gray-600">{booking.schedule?.route?.from} → {booking.schedule?.route?.to}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Calendar className="h-3 w-3 text-gray-400" />
                                                <span className="text-gray-600">{new Date(booking.schedule?.date).toLocaleDateString()}</span>
                                            </div>
                                            <div className="mt-1 flex items-center gap-2">
                                                <Users className="h-3 w-3 text-gray-400" />
                                                <span className="text-gray-600">Seats: {(booking.seatNumbers || []).join(", ") || "-"}</span>
                                            </div>
                                            {booking.tripReport && (
                                                <div className="mt-1 flex items-center gap-2">
                                                    <Clock3 className="h-3 w-3 text-gray-400" />
                                                    <span className="text-gray-600">Reached {new Date(booking.tripReport.actualArrivalTime).toLocaleString()}</span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <div className="font-medium text-gray-900">{formatMoney(booking.totalPrice)}</div>
                                            {booking.paymentStatus === "refund pending" && (
                                                <div className="mt-1 text-xs font-bold text-rose-600">
                                                    Refundable: {formatMoney(booking.refundAmount)} ({booking.refundPercent}%)
                                                </div>
                                            )}
                                            {booking.paymentStatus === "refunded" && (
                                                <div className="mt-1 text-xs font-bold text-emerald-600">
                                                    {Number(booking.refundAmount || 0) > 0
                                                        ? `Refunded: ${formatMoney(booking.refundAmount)}`
                                                        : "Cancelled & Non-Refundable"}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className={`w-fit rounded-full px-2 py-1 text-xs font-medium ${
                                                    booking.status === "confirmed"
                                                        ? "bg-green-100 text-green-700"
                                                        : booking.status === "completed"
                                                        ? "bg-blue-100 text-blue-700"
                                                        : booking.status === "cancelled"
                                                        ? "bg-red-100 text-red-700"
                                                        : "bg-yellow-100 text-yellow-700"
                                                }`}>
                                                    {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                                                </span>
                                                {booking.paymentStatus === "refund pending" && (
                                                    <span className="w-fit rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">Refund Pending</span>
                                                )}
                                                {booking.paymentStatus === "pending" && (
                                                    <span className="w-fit rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">⏳ Payment Pending</span>
                                                )}
                                                {booking.paymentStatus === "failed" && (
                                                    <span className="w-fit rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">Payment Failed</span>
                                                )}
                                                {booking.paymentStatus === "refunded" && (
                                                    <span className="w-fit rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Refunded</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right text-sm">
                                            <div className="flex flex-wrap justify-end gap-2">
                                                {booking.paymentStatus === "refund pending" && (
                                                    <button
                                                        onClick={() => handleApproveRefund(booking.id)}
                                                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                                                    >
                                                        Approve Refund
                                                    </button>
                                                )}
                                                {booking.status !== "cancelled" && booking.status !== "completed" && (
                                                    <button
                                                        onClick={() => handleCancelBooking(booking.id)}
                                                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100"
                                                    >
                                                        Cancel
                                                    </button>
                                                )}
                                                {(booking.status === "cancelled" || booking.status === "completed") &&
                                                    booking.paymentStatus !== "refund pending" && (
                                                        <span className="text-xs text-gray-400">No actions</span>
                                                    )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                            {!loading && filteredBookings.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="px-6 py-8 text-center text-gray-500">No bookings found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
