import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  IconEye,
  IconEyeOff,
  IconGoogle,
  IconCheckCircle,
  IconMusic,
} from '../components/Icons';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function Auth() {
  const { login, register, loginWithGoogle, importYoutubePlaylists } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleStatus, setGoogleStatus] = useState('');

  const passwordsMatch =
    mode === 'login' || !confirmPassword || password === confirmPassword;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), username.trim(), password);
      }
      navigate('/');
    } catch (err) {
      setError(
        err?.response?.data?.error || 'Something went wrong. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  const googleLogin = useGoogleLogin({
    scope:
      'openid email profile https://www.googleapis.com/auth/youtube.readonly',
    onSuccess: async (tokenResponse) => {
      const accessToken = tokenResponse?.access_token;
      if (!accessToken) {
        setError('Google did not return an access token.');
        return;
      }

      setError('');
      setGoogleBusy(true);
      setGoogleStatus('Signing in with Google...');

      try {
        await loginWithGoogle(accessToken, tokenResponse.expires_in);

        // Only auto-import playlists on first connect (when user has no playlists yet).
        let existingCount = 0;
        try {
          const { data } = await api.get('/playlists');
          existingCount = Array.isArray(data?.data) ? data.data.length : 0;
        } catch (_) {}

        if (existingCount === 0) {
          setGoogleStatus('Importing your YouTube Music playlists...');
          try {
            const summary = await importYoutubePlaylists(accessToken);
            if (summary?.totalTracks > 0) {
              setGoogleStatus(
                `Imported ${summary.totalTracks} tracks from ${summary.playlists?.length || 0} playlist(s)`
              );
            } else {
              setGoogleStatus('Signed in with Google!');
            }
          } catch (_) {
            setGoogleStatus('Signed in with Google!');
          }
        } else {
          setGoogleStatus('Signed in with Google!');
        }

        setTimeout(() => navigate('/'), 800);
      } catch (err) {
        setError(
          err?.response?.data?.error ||
            'Google sign-in failed. Please try again.'
        );
        setGoogleStatus('');
        setGoogleBusy(false);
      }
    },
    onError: () => {
      setError('Google sign-in was cancelled or failed.');
      setGoogleBusy(false);
      setGoogleStatus('');
    },
  });

  function switchMode(next) {
    setMode(next);
    setError('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirm(false);
  }

  return (
    <section className="auth-page">
      <div className="auth-brand">
        <div className="auth-brand-icon">
          <IconMusic size={22} />
        </div>
        <div>
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="muted">
            {mode === 'login'
              ? 'Log in to like songs, build playlists and follow friends.'
              : 'Join Reverie and sync your YouTube Music playlists.'}
          </p>
        </div>
      </div>

      <div className="auth-tabs">
        <button
          type="button"
          className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
          onClick={() => switchMode('login')}
        >
          Log in
        </button>
        <button
          type="button"
          className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
          onClick={() => switchMode('register')}
        >
          Register
        </button>
      </div>

      {GOOGLE_CLIENT_ID ? (
        <>
          <button
            type="button"
            className="google-btn"
            onClick={() => googleLogin()}
            disabled={googleBusy || busy}
          >
            {googleBusy ? (
              <span className="spinner dark-spinner" />
            ) : (
              <IconGoogle size={18} />
            )}
            <span>
              {googleBusy
                ? googleStatus || 'Connecting...'
                : 'Continue with Google'}
            </span>
          </button>

          <p className="google-hint">
            Signs you in with Google. You can import YouTube playlists anytime
            from your Profile.
          </p>

          <div className="auth-divider">
            <span>or use email</span>
          </div>
        </>
      ) : (
        <div className="google-config-note">
          Google Sign-In not configured yet (set{' '}
          <code>VITE_GOOGLE_CLIENT_ID</code>).
        </div>
      )}

      <form onSubmit={onSubmit} className="auth-form">
        {mode === 'register' && (
          <div className="auth-field">
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              placeholder="e.g. musiclover123"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              minLength={3}
              maxLength={30}
            />
          </div>
        )}

        <div className="auth-field">
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <div className="password-wrap">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              required
              minLength={6}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              title={showPassword ? 'Hide password' : 'Show password'}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <IconEyeOff size={18} />
              ) : (
                <IconEye size={18} />
              )}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div className="auth-field">
            <label htmlFor="auth-confirm">Confirm Password</label>
            <div className="password-wrap">
              <input
                id="auth-confirm"
                type={showConfirm ? 'text' : 'password'}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={6}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowConfirm((v) => !v)}
                title={showConfirm ? 'Hide password' : 'Show password'}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? (
                  <IconEyeOff size={18} />
                ) : (
                  <IconEye size={18} />
                )}
              </button>
            </div>

            {!passwordsMatch && (
              <p className="field-error">Passwords do not match.</p>
            )}
            {confirmPassword && passwordsMatch && (
              <p className="field-ok">
                <IconCheckCircle size={14} />
                <span>Passwords match</span>
              </p>
            )}
          </div>
        )}

        {error && <p className="error auth-error">{error}</p>}

        <button
          type="submit"
          disabled={busy || googleBusy || !passwordsMatch}
        >
          {busy
            ? 'Please wait...'
            : mode === 'login'
            ? 'Log in'
            : 'Create account'}
        </button>
      </form>

      <button
        className="link-btn"
        onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
      >
        {mode === 'login'
          ? 'Need an account? Register'
          : 'Already have an account? Log in'}
      </button>
    </section>
  );
}