import { useEffect, useRef, useState } from 'react';

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

const ensureGoogleScript = () => {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google script'));
    document.head.appendChild(script);
  });
};

export default function GoogleAuthButton({ onSuccess, onError, disabled = false, text = 'Continue with Google' }) {
  const clientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;
  const [ready, setReady] = useState(false);
  const initializedRef = useRef(false);
  const buttonContainerRef = useRef(null);
  const [buttonWidth, setButtonWidth] = useState(360);

  useEffect(() => {
    const updateWidth = () => {
      if (!buttonContainerRef.current) return;
      const width = Math.floor(buttonContainerRef.current.getBoundingClientRect().width);
      if (width > 0) {
        setButtonWidth(width);
      }
    };

    updateWidth();

    let observer;
    if (window.ResizeObserver && buttonContainerRef.current) {
      observer = new ResizeObserver(updateWidth);
      observer.observe(buttonContainerRef.current);
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
      if (observer) observer.disconnect();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initGoogle = async () => {
      if (!clientId || initializedRef.current) {
        return;
      }

      try {
        await ensureGoogleScript();
        if (cancelled || !window.google?.accounts?.id) {
          return;
        }

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            if (credential) {
              onSuccess?.(credential);
            } else {
              onError?.('Google sign-in was cancelled.');
            }
          }
        });

        initializedRef.current = true;
        setReady(true);
      } catch (_error) {
        onError?.('Google sign-in is unavailable right now.');
      }
    };

    initGoogle();

    return () => {
      cancelled = true;
    };
  }, [clientId, onSuccess, onError]);

  useEffect(() => {
    if (!ready || !buttonContainerRef.current || !window.google?.accounts?.id) {
      return;
    }

    buttonContainerRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(buttonContainerRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      width: String(Math.max(280, buttonWidth))
    });
  }, [ready, buttonWidth]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-500 opacity-70 cursor-not-allowed"
      >
        Google sign-in not configured
      </button>
    );
  }

  return (
    <div className="w-full">
      {!ready && (
        <button
          type="button"
          disabled
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-500 opacity-70 cursor-not-allowed"
        >
          Loading Google...
        </button>
      )}

      <div
        ref={buttonContainerRef}
        className={`w-full overflow-hidden rounded-2xl ${disabled ? 'pointer-events-none opacity-60' : ''}`}
        aria-label={text}
      />
    </div>
  );
}
