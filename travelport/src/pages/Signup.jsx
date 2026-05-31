import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import FormField from '../components/auth/FormField';
import PasswordStrength from '../components/auth/PasswordStrength';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import AuthScene from '../components/auth/AuthScene';
import { authAPI, ApiError, setUserSession } from '../utils/api';
import PhonePromptModal from '../components/auth/PhonePromptModal';
import {
  getPasswordStrengthScore,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone
} from '../utils/validation';

const SIGNUP_HERO_IMAGE =
  'https://images.unsplash.com/photo-1632276536839-84cad7fd03b0?q=80&w=764&auto=format&fit=crop';

const initialForm = {
  name: '',
  email: '',
  phone: '',
  role: 'passenger',
  password: '',
  confirmPassword: '',
  acceptTerms: false
};

export default function Signup() {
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

  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailAvailability, setEmailAvailability] = useState(null);

  const passwordScore = getPasswordStrengthScore(formData.password);

  const validateField = (name, value, allValues = formData) => {
    if (name === 'name') return validateName(value);
    if (name === 'email') return validateEmail(value);
    if (name === 'phone') return validatePhone(value, true);

    if (name === 'password') {
      const result = validatePassword(value);
      return result.isValid ? '' : result.message;
    }

    if (name === 'confirmPassword') {
      if (!value) return 'Please confirm your password';
      if (value !== allValues.password) return 'Passwords do not match';
      return '';
    }

    if (name === 'acceptTerms' && !allValues.acceptTerms) {
      return 'Please accept terms and conditions';
    }

    return '';
  };

  const isFormValid = useMemo(() => {
    const keys = ['name', 'email', 'phone', 'password', 'confirmPassword'];
    const hasErrors = keys.some((key) => Boolean(validateField(key, formData[key], formData)));
    return !hasErrors && formData.acceptTerms && emailAvailability !== false;
  }, [formData, emailAvailability]);

  useEffect(() => {
    const email = formData.email.trim();

    if (!email || validateEmail(email)) {
      setEmailAvailability(null);
      setCheckingEmail(false);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingEmail(true);
      try {
        const response = await authAPI.checkEmailAvailability(email);
        setEmailAvailability(!response.data.exists);

        if (response.data.exists) {
          setErrors((prev) => ({ ...prev, email: 'Email is already registered. Please login or use Google.' }));
        } else if (touched.email) {
          setErrors((prev) => ({ ...prev, email: '' }));
        }
      } catch (_error) {
        setEmailAvailability(null);
      } finally {
        setCheckingEmail(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [formData.email, touched.email]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    const nextValue = type === 'checkbox' ? checked : value;

    setFormData((prev) => {
      const nextState = { ...prev, [name]: nextValue };

      if (touched[name]) {
        setErrors((prevErrors) => ({
          ...prevErrors,
          [name]: validateField(name, nextValue, nextState)
        }));
      }

      if (name === 'password' && touched.confirmPassword) {
        setErrors((prevErrors) => ({
          ...prevErrors,
          confirmPassword: validateField('confirmPassword', nextState.confirmPassword, nextState)
        }));
      }

      return nextState;
    });
  };

  const handleBlur = (event) => {
    const { name, value, type, checked } = event.target;
    const targetValue = type === 'checkbox' ? checked : value;

    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, targetValue) }));
  };

  const applyApiErrors = (error) => {
    if (error instanceof ApiError && error.fieldErrors) {
      setErrors((prev) => ({ ...prev, ...error.fieldErrors }));
      setTouched((prev) => ({ ...prev, ...Object.keys(error.fieldErrors).reduce((acc, key) => ({ ...acc, [key]: true }), {}) }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextTouched = {
      name: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
      acceptTerms: true
    };

    const nextErrors = {
      name: validateField('name', formData.name),
      email: validateField('email', formData.email),
      phone: validateField('phone', formData.phone),
      password: validateField('password', formData.password),
      confirmPassword: validateField('confirmPassword', formData.confirmPassword),
      acceptTerms: validateField('acceptTerms', formData.acceptTerms)
    };

    if (emailAvailability === false) {
      nextErrors.email = 'Email is already registered. Please login or use Google.';
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setLoading(true);

    try {
      await authAPI.register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        role: 'passenger',
        password: formData.password
      });

      toast.success('Registration successful. Welcome to TravelPort!');
      navigate('/');
    } catch (error) {
      applyApiErrors(error);
      toast.error(error.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (idToken) => {
    setGoogleLoading(true);

    try {
      const response = await authAPI.loginWithGoogle(idToken);
      if (response.data?.user?.needsPhone && String(response.data?.user?.role || '').toUpperCase() !== 'ADMIN') {
        setShowPhonePrompt(true);
        toast.success(response.data?.isNewUser ? 'Account created with Google.' : 'Signed in with Google.');
        return;
      }
      if (String(response.data?.user?.role || '').toUpperCase() === 'ADMIN') {
        navigate('/admin/dashboard');
      } else {
        navigate('/');
      }
      toast.success(response.data?.isNewUser ? 'Account created with Google.' : 'Signed in with Google.');
    } catch (error) {
      const debugMessage =
        process.env.NODE_ENV !== 'production' && error?.raw?.debug
          ? ` (${error.raw.debug})`
          : '';
      toast.error(`${error.message || 'Google authentication failed.'}${debugMessage}`);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <>
    <PhonePromptModal
      open={showPhonePrompt}
      onComplete={(user) => {
        if (user) {
          setUserSession(user, localStorage.getItem('token'));
        }
        setShowPhonePrompt(false);
        navigate('/');
      }}
    />
    <AuthScene
      title="Create your traveler account"
      subtitle="Join TravelPort Nepal to manage bookings, custom packages, trip approvals, and live travel updates."
      heroImage={SIGNUP_HERO_IMAGE}
      heroEyebrow="New traveler onboarding"
      heroTitle="Build one account for every route, seat, and itinerary"
      heroCopy="Sign up once and keep bus booking, package negotiation, tracking, and profile history tied to the same journey."
      heroQuote="The platform finally feels premium from the first screen, not only after booking."
      heroAuthor="TravelPort Community"
      heroRole="Trusted by travelers across Nepal"
      heroStats={[
        { label: 'Packages', value: 'Flexible' },
        { label: 'Sign up', value: 'Fast' },
        { label: 'Profiles', value: 'Unified' }
      ]}
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-900">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            name="name"
            label="Full Name"
            placeholder="Your full name"
            autoComplete="off"
            value={formData.name}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.name}
          />

          <FormField
            name="phone"
            label="Phone Number"
            placeholder="+977..."
            autoComplete="off"
            value={formData.phone}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.phone}
            helper="Required for bookings and trip updates"
          />
        </div>

        <FormField
          name="email"
          label="Email"
          type="email"
          placeholder="sarah@gmail.com"
          autoComplete="off"
          value={formData.email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.email}
          helper={checkingEmail ? 'Checking availability...' : emailAvailability === true ? 'Email is available' : ''}
        />

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <FormField
              name="password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Create a strong password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.password}
              helper="8+ chars with upper, lower, number and symbol"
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
            {formData.password ? <PasswordStrength score={passwordScore} /> : null}
          </div>

          <FormField
            name="confirmPassword"
            label="Confirm Password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.confirmPassword}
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
        </div>

        <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
          <input
            type="checkbox"
            name="acceptTerms"
            checked={formData.acceptTerms}
            onChange={handleChange}
            onBlur={handleBlur}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
          />
          <span>
            I agree to the <span className="font-semibold text-blue-700">Terms & Conditions</span> and <span className="font-semibold text-blue-700">Privacy Policy</span>.
          </span>
        </label>
        {errors.acceptTerms ? <p className="-mt-2 text-xs font-medium text-red-600">{errors.acceptTerms}</p> : null}

        <button
          type="submit"
          disabled={loading || googleLoading || checkingEmail || !isFormValid}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-500 px-5 py-4 text-sm font-bold text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.8)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            'Create Account'
          )}
        </button>
      </form>

      <div className="mt-8 space-y-6">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-slate-200" />
          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Or continue</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <GoogleAuthButton
          disabled={loading || googleLoading}
          onSuccess={handleGoogleSuccess}
          onError={(message) => toast.error(message)}
          text="Sign up with Google"
        />
      </div>
    </AuthScene>
    </>
  );
}
