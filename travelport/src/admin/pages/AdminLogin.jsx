import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { authAPI } from "../../utils/api";

export default function AdminLogin() {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        if (String(user.role || '').toUpperCase() === 'ADMIN') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      } catch (e) {
        // ignore
      }
    }
  }, [navigate]);

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setFormData((prev) => ({
      ...prev,
      [event.target.name]: event.target.value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await authAPI.login(formData.email, formData.password);

      if (response.success) {
        if (String(response.data.user.role || "").toLowerCase() !== "admin") {
          toast.error("Access denied. Admin privileges required.");
          setLoading(false);
          return;
        }

        localStorage.setItem("user", JSON.stringify(response.data.user));
        localStorage.setItem("token", response.data.token);
        toast.success("Welcome back, Admin!");
        navigate("/admin/dashboard");
      }
    } catch (error) {
      toast.error(error.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.22),_transparent_24%),radial-gradient(circle_at_bottom_right,_rgba(56,189,248,0.18),_transparent_20%),linear-gradient(135deg,#081226_0%,#09162e_45%,#0b1733_100%)] px-6 py-10 text-white">
      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="hidden lg:block">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-blue-100 backdrop-blur">
              <Sparkles className="h-4 w-4" />
              TravelPort Nepal Operations
            </div>
            <h1 className="mt-6 text-6xl font-extrabold leading-tight">
              Admin control built for live transport decisions
            </h1>
            <p className="mt-6 text-lg leading-8 text-slate-300">
              Manage routes, fleets, bookings, and trip progression from one controlled dashboard without switching tools.
            </p>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md rounded-[32px] border border-white/10 bg-white/95 p-8 text-slate-900 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.65)] backdrop-blur">
          <div className="mb-8 flex flex-col items-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-[28px] bg-blue-100">
              <ShieldCheck className="h-11 w-11 text-blue-600" />
            </div>
            <h2 className="text-4xl font-extrabold text-slate-900">Admin Login</h2>
            <p className="mt-2 text-gray-500">Secure access for administrators</p>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4">
            <input
              type="email"
              name="email"
              placeholder="Admin Email"
              autoComplete="off"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 outline-none transition focus:border-blue-500"
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              required
              className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3.5 outline-none transition focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 py-3.5 font-bold text-white shadow-lg transition hover:from-blue-700 hover:to-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? "Authenticating..." : "Login to Dashboard"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            <Link to="/" className="font-semibold text-blue-700 transition hover:text-blue-800">
              Back to Customer Site
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
