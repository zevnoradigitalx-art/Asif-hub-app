import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { confirmPasswordReset } from '../services/apiClient';
import { firebaseSendPasswordReset } from '../services/firebaseAuth';
import { SeoHead } from '../components/SeoHead';

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from || '/user/dashboard';

  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      const user = await signIn(email.trim(), password);
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await firebaseSendPasswordReset(resetEmail.trim());
      setNotice(
        'Password reset email sent via Firebase Authentication. Please check your inbox (and spam folder) for the reset link.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await confirmPasswordReset({
        token: resetToken.trim(),
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setNotice(res.message);
      setMode('login');
      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="User Login | Asif AppHub"
        description="Sign in to your Asif AppHub account to manage favourite Android apps and view download history."
        path="/login"
      />

      <section className="max-w-md mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          <div className="mb-6">
            <p className="text-xs font-semibold text-cyan-700">Asif AppHub Account</p>
            <h1 className="mt-1 text-2xl font-display font-bold text-[#0B192C]">
              {mode === 'login'
                ? 'Sign In'
                : mode === 'forgot'
                  ? 'Reset Password'
                  : 'Complete Password Reset'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Access your saved favourite apps and download history.'
                : mode === 'forgot'
                  ? 'Request a password reset or enter an issued reset token.'
                  : 'Enter your one-time reset token and choose a new password.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 space-y-2 break-words"
            >
              <p>{error}</p>
              {error.toLowerCase().includes('admin') && (
                <Link
                  to="/admin/login"
                  className="inline-block font-semibold text-[#0B192C] underline"
                >
                  Open Admin Login &rarr;
                </Link>
              )}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-4 p-3 rounded-lg bg-cyan-50 border border-cyan-200 text-xs sm:text-sm text-cyan-900"
            >
              {notice}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#0B192C]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setMode('forgot');
                    }}
                    className="text-xs font-medium text-cyan-700 hover:text-cyan-800 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer disabled:opacity-70"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  Account Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer disabled:opacity-70"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Submitting...' : 'Request Reset'}</span>
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-medium text-slate-600 hover:text-[#0B192C] cursor-pointer"
                >
                  &larr; Back to login
                </button>
                <button
                  type="button"
                  onClick={() => setMode('reset')}
                  className="font-semibold text-cyan-700 hover:text-cyan-800 cursor-pointer"
                >
                  Have a reset token?
                </button>
              </div>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-token"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  One-Time Reset Token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>
              <div>
                <label
                  htmlFor="new-pw"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  New Password (min 8 characters)
                </label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-new-pw"
                  className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer disabled:opacity-70"
              >
                {submitting ? 'Updating Password...' : 'Update Password'}
              </button>

              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs font-medium text-slate-600 hover:text-[#0B192C] cursor-pointer"
              >
                &larr; Back to login
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-200 space-y-2 text-center text-xs text-slate-600">
            <p>
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-cyan-700 hover:text-cyan-800"
              >
                Create a free account
              </Link>
            </p>
            <p>
              Site administrator?{' '}
              <Link
                to="/admin/login"
                className="font-semibold text-[#0B192C] hover:text-cyan-700"
              >
                Sign in at Admin Login &rarr;
              </Link>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
