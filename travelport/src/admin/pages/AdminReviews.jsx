import { useState, useEffect } from "react";
import { Search, Mail, Calendar, Trash2, Check, X, Star, MessageSquare, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import { reviewsAPI } from "../../utils/api";

export default function AdminReviews() {
  const [activeTab, setActiveTab] = useState("bus"); // "bus" or "package"
  const [statusFilter, setStatusFilter] = useState("all"); // "all", "pending", "approved", "rejected"
  const [searchTerm, setSearchTerm] = useState("");
  const [busReviews, setBusReviews] = useState([]);
  const [packageReviews, setPackageReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null); // ID of review undergoing action

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const response = await reviewsAPI.adminGetAll();
      if (response.success) {
        setBusReviews(response.data?.busReviews || []);
        setPackageReviews(response.data?.packageReviews || []);
      } else {
        toast.error(response.message || "Failed to load reviews");
      }
    } catch (error) {
      console.error("Error loading reviews:", error);
      toast.error(error.message || "An error occurred while loading reviews");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (type, reviewId, newStatus) => {
    setActionLoading(reviewId);
    try {
      const response = await reviewsAPI.adminUpdateStatus(type, reviewId, newStatus);
      if (response.success) {
        toast.success(response.message || `Review ${newStatus} successfully`);
        
        // Update local state
        if (type === "bus") {
          setBusReviews(prev =>
            prev.map(r => (r.id === reviewId ? { ...r, status: newStatus } : r))
          );
        } else {
          setPackageReviews(prev =>
            prev.map(r => (r.id === reviewId ? { ...r, status: newStatus } : r))
          );
        }
      } else {
        toast.error(response.message || "Failed to update review status");
      }
    } catch (error) {
      console.error("Error updating review status:", error);
      toast.error(error.message || "An error occurred while updating review status");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteReview = async (type, reviewId) => {
    if (!window.confirm("Are you sure you want to permanently delete this review? This action cannot be undone.")) {
      return;
    }

    setActionLoading(reviewId);
    try {
      const response = await reviewsAPI.adminDelete(type, reviewId);
      if (response.success) {
        toast.success(response.message || "Review deleted successfully");
        
        // Update local state
        if (type === "bus") {
          setBusReviews(prev => prev.filter(r => r.id !== reviewId));
        } else {
          setPackageReviews(prev => prev.filter(r => r.id !== reviewId));
        }
      } else {
        toast.error(response.message || "Failed to delete review");
      }
    } catch (error) {
      console.error("Error deleting review:", error);
      toast.error(error.message || "An error occurred while deleting review");
    } finally {
      setActionLoading(null);
    }
  };

  // Filters & Search logic
  const getFilteredReviews = () => {
    const currentReviews = activeTab === "bus" ? busReviews : packageReviews;
    
    return currentReviews.filter((r) => {
      // 1. Status Filter
      if (statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }

      // 2. Search Term
      const searchLower = searchTerm.toLowerCase();
      const userName = r.user?.name?.toLowerCase() || "";
      const userEmail = r.user?.email?.toLowerCase() || "";
      const reviewText = r.reviewText?.toLowerCase() || "";
      
      let targetName = "";
      if (activeTab === "bus" && r.bus) {
        targetName = `${r.bus.busName} ${r.bus.operator}`.toLowerCase();
      } else if (activeTab === "package" && r.package) {
        targetName = r.package.title.toLowerCase();
      }

      return (
        userName.includes(searchLower) ||
        userEmail.includes(searchLower) ||
        reviewText.includes(searchLower) ||
        targetName.includes(searchLower)
      );
    });
  };

  const filtered = getFilteredReviews();

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "approved":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "rejected":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "pending":
      default:
        return "bg-amber-50 text-amber-700 border-amber-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Search */}
        <div className="relative w-full max-w-md">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={
              activeTab === "bus"
                ? "Search by traveler, email, comments, or bus name..."
                : "Search by traveler, email, comments, or package..."
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-12 pr-4 text-sm font-medium shadow-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Tab & Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Filters */}
          <div className="flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
            {[
              { id: "all", label: "All Reviews" },
              { id: "pending", label: "Pending" },
              { id: "approved", label: "Approved" },
              { id: "rejected", label: "Rejected" },
            ].map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                  statusFilter === filter.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={fetchReviews}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            title="Refresh list"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("bus")}
          className={`border-b-2 px-6 py-3.5 text-sm font-extrabold transition-all duration-300 ${
            activeTab === "bus"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Bus Reviews ({busReviews.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("package")}
          className={`border-b-2 px-6 py-3.5 text-sm font-extrabold transition-all duration-300 ${
            activeTab === "package"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Package Reviews ({packageReviews.length})
        </button>
      </div>

      {/* Reviews Content */}
      {loading ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
          <p className="text-sm font-bold text-slate-500">Fetching reviews database...</p>
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((review) => {
            const isPending = review.status === "pending";
            const isApproved = review.status === "approved";
            const isRejected = review.status === "rejected";
            const targetTitle = activeTab === "bus"
              ? (review.bus ? `${review.bus.busName} (${review.bus.operator})` : `Bus #${review.busId}`)
              : (review.package ? review.package.title : "Custom AI Plan / Package");

            return (
              <div
                key={review.id}
                className="group relative flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md hover:border-slate-300"
              >
                <div>
                  {/* Top Bar: Review Rating & Status */}
                  <div className="flex items-center justify-between">
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= review.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-200"
                          }`}
                        />
                      ))}
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${getStatusBadgeClass(
                        review.status
                      )}`}
                    >
                      {review.status}
                    </span>
                  </div>

                  {/* Target Title (Bus/Package) */}
                  <h4 className="mt-4 font-black text-slate-900 line-clamp-1">
                    {targetTitle}
                  </h4>

                  {/* Feedback Message */}
                  <div className="mt-3 relative rounded-2xl bg-slate-50 p-4 border border-slate-100">
                    <MessageSquare className="absolute -top-2.5 left-4 h-5 w-5 fill-slate-50 text-slate-200" />
                    <p className="text-sm italic leading-relaxed text-slate-600 line-clamp-4">
                      "{review.reviewText}"
                    </p>
                  </div>
                </div>

                {/* Footer Info & Moderation Action Panel */}
                <div className="mt-6 space-y-4 pt-4 border-t border-slate-100">
                  {/* Reviewer Details */}
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-sm font-black text-blue-600">
                      {String(review.user?.name || "U").charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {review.user?.name || "Anonymous Traveler"}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Mail className="h-3 w-3" />
                        <span className="truncate">{review.user?.email || "N/A"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Submission date & booking detail */}
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(review.createdAt).toLocaleDateString()}
                    </span>
                    <span className="font-semibold text-slate-500">
                      Booking: #{review.bookingId?.substring(0, 8)}...
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-2">
                    {/* Approve Action */}
                    {!isApproved && (
                      <button
                        type="button"
                        disabled={actionLoading === review.id}
                        onClick={() => handleUpdateStatus(activeTab, review.id, "approved")}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    )}

                    {/* Reject Action */}
                    {!isRejected && (
                      <button
                        type="button"
                        disabled={actionLoading === review.id}
                        onClick={() => handleUpdateStatus(activeTab, review.id, "rejected")}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-bold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}

                    {/* Delete Action */}
                    <button
                      type="button"
                      disabled={actionLoading === review.id}
                      onClick={() => handleDeleteReview(activeTab, review.id)}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      title="Permanently Delete Review"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex h-64 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
          <MessageSquare className="h-12 w-12 text-slate-300" />
          <h3 className="mt-4 text-base font-extrabold text-slate-900">No reviews found</h3>
          <p className="mt-2 text-sm text-slate-500 max-w-sm">
            There are no reviews matching your status filter or search queries in this category.
          </p>
        </div>
      )}
    </div>
  );
}
