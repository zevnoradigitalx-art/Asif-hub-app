import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { updateUserProfile } from '../services/apiClient';
import {
  firebaseUpdateAccountCredentials,
  hasActiveFirebaseSession,
} from '../services/firebaseAuth';
import { SeoHead } from '../components/SeoHead';
import { UserPanelNav } from './UserDashboardPage';

export function UserProfilePage() {
  const { user, token, setUserDirectly } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSuccess('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (newPassword && newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      let updated;
      if (hasActiveFirebaseSession()) {
        await firebaseUpdateAccountCredentials({
          name: name.trim(),
          currentPassword: newPassword ? currentPassword : undefined,
          newPassword: newPassword || undefined,
        });
        updated = await updateUserProfile(token, {
          name: name.trim(),
        });
      } else {
        updated = await updateUserProfile(token, {
          name: name.trim(),
          currentPassword: newPassword ? currentPassword : undefined,
          newPassword: newPassword || undefined,
        });
      }
      setUserDirectly(updated);
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Profile Settings | Asif AppHub"
        description="Update your Asif AppHub account name or password."
        path="/user/profile"
      />

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-5">
          <div>
            <p className="text-xs font-semibold text-cyan-700">User Account</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold text-[#0B192C]">
              Profile Settings
            </h1>
          </div>
          <UserPanelNav />
        </div>
      </section>

      <section className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
            >
              {error}
            </div>
          )}
          {success && (
            <div
              role="status"
              className="p-3 rounded-lg bg-cyan-50 border border-cyan-200 text-xs sm:text-sm text-cyan-900"
            >
              {success}
            </div>
          )}

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-semibold text-[#0B192C] mb-1.5"
            >
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-[#0B192C] mb-1.5"
            >
              Display Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h2 className="text-sm font-display font-bold text-[#0B192C]">
              Change Password (Optional)
            </h2>

            <div>
              <label
                htmlFor="profile-current-pw"
                className="block text-xs font-semibold text-[#0B192C] mb-1.5"
              >
                Current Password
              </label>
              <input
                id="profile-current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required only when changing password"
                className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-new-pw"
                className="block text-xs font-semibold text-[#0B192C] mb-1.5"
              >
                New Password (min 8 characters)
              </label>
              <input
                id="profile-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Leave blank to keep existing password"
                className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-[#0B192C] focus:outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132a47] rounded-lg transition-colors cursor-pointer disabled:opacity-70"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </section>
    </>
  );
}
