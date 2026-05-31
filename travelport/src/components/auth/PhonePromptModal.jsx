import { useState } from "react";
import { Phone, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import { authAPI } from "../../utils/api";
import { validatePhone } from "../../utils/validation";

export default function PhonePromptModal({ open, onComplete }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) {
    return null;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const phoneError = validatePhone(phone, true);
    if (phoneError) {
      setError(phoneError);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await authAPI.updatePhone(phone.trim());
      if (response.success) {
        toast.success("Phone number saved to your profile.");
        onComplete?.(response.data);
      } else {
        toast.error(response.message || "Could not save phone number.");
      }
    } catch (err) {
      toast.error(err.message || "Could not save phone number.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[28px] border border-blue-100 bg-white p-6 shadow-2xl">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Profile required</p>
          <h2 className="mt-2 text-2xl font-black text-slate-950">Add your phone number</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            A phone number is required for bookings, trip updates, and the &quot;Same as profile&quot; contact option.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                if (error) setError("");
              }}
              placeholder="98XXXXXXXX"
              className="w-full rounded-2xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              autoFocus
            />
          </div>
          {error ? <p className="text-xs font-medium text-red-600">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save phone number
          </button>
        </form>
      </div>
    </div>
  );
}
