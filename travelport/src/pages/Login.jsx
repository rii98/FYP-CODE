import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import FormField from '../components/auth/FormField';
import AuthScene from '../components/auth/AuthScene';
import { authAPI, ApiError, setUserSession } from '../utils/api';
import PhonePromptModal from '../components/auth/PhonePromptModal';

const BUS_HERO_IMAGE =
  'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1400&q=80';

const REMEMBERED_IDENTIFIER_KEY = 'travelport.rememberedIdentifier';

const initialForm = {
  identifier: '',
  password: ''
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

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

  const rememberedIdentifier = localStorage.getItem(REMEMBERED_IDENTIFIER_KEY) || '';
  const [formData, setFormData] = useState({ ...initialForm, identifier: rememberedIdentifier });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedIdentifier));
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [pendingRedirectUser, setPendingRedirectUser] = useState(null);

  useEffect(() => {
    if (rememberMe) {
      localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, formData.identifier.trim());
      return;
    }

    localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
  }, [rememberMe, formData.identifier]);

  const validateField = (name, value) => {
    const trimmedValue = String(value || '').trim();

    if (name === 'identifier' && !trimmedValue) {
      return 'Email or username is required';
    }

    if (name === 'password' && !trimmedValue) {
      return 'Password is required';
    }

    return '';
  };

  const isFormValid = useMemo(() => {
    return !validateField('identifier', formData.identifier) && !validateField('password', formData.password);
  }, [formData]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
    }
  };

  const handleBlur = (event) => {
    const { name, value } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const finishLogin = (user) => {
    if (user?.needsPhone && user?.role !== 'admin') {
      setPendingRedirectUser(user);
      setShowPhonePrompt(true);
      return;
    }
    redirectAfterLogin(user);
  };

  const redirectAfterLogin = (user) => {
    if (String(user?.role || '').toUpperCase() === 'ADMIN') {
      navigate('/admin/dashboard');
      return;
    }

    if (location.state?.from) {
      if (typeof location.state.from === 'string') {
        navigate(location.state.from || '/');
        return;
      }

      navigate(location.state.from.pathname || '/', {
        state: location.state.from.state
      });
      return;
    }

    navigate('/');
  };

  const applyApiErrors = (error) => {
    if (error instanceof ApiError && error.fieldErrors) {
      setErrors((prev) => ({ ...prev, ...error.fieldErrors }));
      setTouched((prev) => ({ ...prev, ...Object.keys(error.fieldErrors).reduce((acc, key) => ({ ...acc, [key]: true }), {}) }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {
      identifier: validateField('identifier', formData.identifier),
      password: validateField('password', formData.password)
    };

    setErrors(nextErrors);
    setTouched({ identifier: true, password: true });

    if (nextErrors.identifier || nextErrors.password) {
      return;
    }

    setLoading(true);

    try {
      const response = await authAPI.login(formData.identifier.trim(), formData.password);
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, formData.identifier.trim());
      } else {
        localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
      }
      toast.success('Login successful. Welcome back!');
      finishLogin(response.data.user);
    } catch (error) {
      applyApiErrors(error);
      toast.error(error.message || 'Unable to login right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (idToken) => {
    setGoogleLoading(true);
    try {
      const response = await authAPI.loginWithGoogle(idToken);
      if (rememberMe && formData.identifier.trim()) {
        localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, formData.identifier.trim());
      }
      toast.success(response.data?.isNewUser ? 'Account created with Google.' : 'Signed in with Google.');
      finishLogin(response.data.user);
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
        const nextUser = user || pendingRedirectUser;
        if (nextUser) {
          setUserSession(nextUser, localStorage.getItem('token'));
        }
        setShowPhonePrompt(false);
        redirectAfterLogin(nextUser);
      }}
    />
    <AuthScene
      title="Welcome back to TravelPort"
      subtitle="Sign in to book buses, track trips, and manage custom travel plans from one place."
      heroImage={BUS_HERO_IMAGE}
      heroEyebrow="Traveler access"
      heroTitle="Your next route starts the moment you sign in"
      heroCopy="From live seat booking to package approvals and trip updates, your account keeps the whole travel flow connected."
      heroQuote="Everything my team needs is finally in one place, and it still feels easy to use."
      heroAuthor="Sarah"
      heroRole="Director of Travel Operations"
      heroStats={[
        { label: 'Seat booking', value: 'Live' },
        { label: 'Package flow', value: 'Managed' },
        { label: 'Trips', value: 'Tracked' }
      ]}
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="font-semibold text-blue-700 hover:text-blue-900">
            Sign up
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField
          name="identifier"
          label="Email or Username"
          type="text"
          placeholder="travelport@gmail.com"
          autoComplete="off"
          value={formData.identifier}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.identifier}
          helper="Use your email or username"
        />

        <FormField
          name="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter your password"
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          onBlur={handleBlur}
          error={errors.password}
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

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">Remember sign in details</p>
            <p className="text-xs text-slate-500">Pre-fill your identifier next time on this device.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={rememberMe}
            aria-label="Remember sign in details"
            onClick={() => setRememberMe((prev) => !prev)}
            className={`relative h-7 w-12 rounded-full transition ${rememberMe ? 'bg-blue-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${rememberMe ? 'left-[25px]' : 'left-0.5'}`} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <span className="text-xs uppercase tracking-[0.18em] text-slate-400">Secure traveler login</span>
          <Link to="/forgot-password" className="text-sm font-semibold text-blue-700 hover:text-blue-900">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading || !isFormValid}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-500 px-5 py-4 text-sm font-bold text-white shadow-[0_18px_40px_-18px_rgba(37,99,235,0.8)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            'Log in'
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
        />
      </div>
    </AuthScene>
    </>
  );
}
