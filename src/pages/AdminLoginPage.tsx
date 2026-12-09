import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, Shield, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchAdminBootstrapStatus } from '../services/apiClient';
import { SeoHead } from '../components/SeoHead';

export function AdminLoginPage() {
  const { isAdmin, signInAdmin, claimFirstAdmin } = useAuth();
  const navigate = useNavigate();

  const [checkingStatus, setCheckingStatus] = useState(true);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchAdminBootstrapStatus()
      .then((status) => {
        if (active) setBootstrapRequired(status.adminBootstrapRequired);
      })
      .catch(() => {
        if (active) setBootstrapRequired(false);
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInAdmin(email.trim(), password);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Administrator sign-in failed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 10) {
      setError('Administrator password must be at least 10 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await claimFirstAdmin({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to claim administrator access.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Administrator Login | Asif AppHub"
        description="Authorized administrator access for Asif AppHub application management."
        path="/admin/login"
      />

      <section className="max-w-md mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-lg bg-[#0B192C] text-cyan-400 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-cyan-700">Asif AppHub Admin</p>
              <h1 className="text-xl font-display font-bold text-[#0B192C]">
                {bootstrapRequired
                  ? 'First-Run Admin Setup'
                  : 'Administrator Sign In'}
              </h1>
            </div>
          </div>

          {checkingStatus ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-700" />
              <span>Checking administrator setup...</span>
            </div>
          ) : (
            <>
              {bootstrapRequired && (
                <div className="mb-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  No administrator account has been configured yet. Create the initial administrator credentials below. Once claimed, public admin registration locks permanently.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              {bootstrapRequired ? (
                <form onSubmit={handleBootstrap} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-name"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Administrator Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Asif"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-claim-email"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Administrator Email
                    </label>
                    <input
                      id="admin-claim-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-claim-pw"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Password (min 10 characters)
                    </label>
                    <input
                      id="admin-claim-pw"
                      type="password"
                      required
                      minLength={10}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Strong administrator password"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-claim-confirm"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-claim-confirm"
                      type="password"
                      required
                      minLength={10}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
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
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {submitting
                        ? 'Configuring Admin...'
                        : 'Claim Administrator Account'}
                    </span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-email"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Administrator Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-[#0B192C] mb-1.5"
                    >
                      Password
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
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
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{submitting ? 'Verifying...' : 'Sign In to Admin'}</span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
