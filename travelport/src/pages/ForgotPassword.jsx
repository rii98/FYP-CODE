import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MailCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import AuthCardLayout from '../components/auth/AuthCardLayout';
import FormField from '../components/auth/FormField';
import { authAPI } from '../utils/api';
import { validateEmail } from '../utils/validation';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const emailError = touched ? validateEmail(email) : '';
  const isValid = useMemo(() => !validateEmail(email), [email]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);

    if (!isValid) {
      return;
    }

    setLoading(true);

    try {
      const response = await authAPI.forgotPassword(email.trim());
      setSubmitted(true);
      toast.success(response.message || 'Reset instructions sent if account exists.');
    } catch (error) {
      toast.error(error.message || 'Unable to process request right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      title="Forgot your password?"
      subtitle="Enter your account email and we will send reset instructions so you can get back to booking quickly."
      footer={
        <>
          Remember your password?{' '}
          <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-900">
            Sign in
          </Link>
        </>
      }
    >
      {submitted ? (
        <div className="rounded-[28px] border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          <div className="flex items-start gap-3">
            <MailCheck className="mt-0.5 h-5 w-5" />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-1 leading-6">If your email exists in our system, a reset link has been sent. Please also check spam or promotions.</p>
            </div>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <FormField
          name="email"
          label="Email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onBlur={() => setTouched(true)}
          error={emailError}
          helper="We will send the reset link to this address"
        />

        <button
          type="submit"
          disabled={loading || !isValid}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-500 px-5 py-4 text-sm font-bold text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.8)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending reset link...
            </>
          ) : (
            'Send Reset Link'
          )}
        </button>
      </form>
    </AuthCardLayout>
  );
}
