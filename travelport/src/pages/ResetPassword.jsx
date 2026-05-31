import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import AuthCardLayout from '../components/auth/AuthCardLayout';
import FormField from '../components/auth/FormField';
import PasswordStrength from '../components/auth/PasswordStrength';
import { authAPI } from '../utils/api';
import { getPasswordStrengthScore, validatePassword } from '../utils/validation';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const passwordValidation = validatePassword(password);
  const passwordError = touched.password && !passwordValidation.isValid ? passwordValidation.message : '';
  const confirmError = touched.confirmPassword
    ? !confirmPassword
      ? 'Please confirm your password'
      : confirmPassword !== password
        ? 'Passwords do not match'
        : ''
    : '';

  const passwordScore = getPasswordStrengthScore(password);
  const isValid = useMemo(() => {
    return Boolean(token) && passwordValidation.isValid && confirmPassword === password;
  }, [token, passwordValidation.isValid, confirmPassword, password]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({ password: true, confirmPassword: true });

    if (!isValid) {
      if (!token) {
        toast.error('Invalid or missing reset token.');
      }
      return;
    }

    setLoading(true);

    try {
      await authAPI.resetPassword({ token, password, confirmPassword });
      setSubmitted(true);
      toast.success('Password reset successful. Please sign in.');

      setTimeout(() => {
        navigate('/login');
      }, 1200);
    } catch (error) {
      toast.error(error.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCardLayout
      title="Create a new password"
      subtitle="Choose a strong new password to secure your account and continue your travel planning safely."
      footer={
        <>
          Back to{' '}
          <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-900">
            Login
          </Link>
        </>
      }
    >
      {!token ? (
        <div className="rounded-[28px] border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          This reset link is invalid or incomplete. Please request a new password reset link.
        </div>
      ) : null}

      {submitted ? (
        <div className="mt-4 rounded-[28px] border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5" />
            <div>
              <p className="font-semibold">Password updated successfully</p>
              <p className="mt-1 leading-6">Your account is secured with the new password. Redirecting you to login now.</p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <FormField
              name="password"
              label="New Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter new password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
              error={passwordError}
              helper="Use 8+ chars with upper, lower, number and symbol"
              rightAdornment={
                <button
                  type="button"
                  className="text-slate-500 transition hover:text-slate-700"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            {password ? <PasswordStrength score={passwordScore} /> : null}
          </div>

          <FormField
            name="confirmPassword"
            label="Confirm Password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Confirm new password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, confirmPassword: true }))}
            error={confirmError}
            rightAdornment={
              <button
                type="button"
                className="text-slate-500 transition hover:text-slate-700"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <button
            type="submit"
            disabled={loading || !isValid}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-500 px-5 py-4 text-sm font-bold text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.8)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Resetting password...
              </>
            ) : (
              'Reset Password'
            )}
          </button>
        </form>
      )}
    </AuthCardLayout>
  );
}
