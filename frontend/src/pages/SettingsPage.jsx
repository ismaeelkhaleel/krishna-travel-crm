import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, HardDrive } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFileSize } from '../utils/formatters';

export function SettingsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    api
      .get('/dashboard/storage-usage')
      .then((res) => setUsage(res.data?.usage || null))
      .catch(() => setUsage(null));
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">Manage your account security and review system policies.</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <ShieldCheck className="h-5 w-5 text-blue-700" />
          <span>Account &amp; Retention Policy</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="block text-xs text-slate-500">Signed In As</span>
            <span className="font-semibold text-slate-900">{user?.name} (@{user?.username})</span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Role</span>
            <span className="font-semibold text-blue-700">{user?.role}</span>
          </div>
        </div>
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
          <strong>Automatic Data Deletion Policy:</strong> All booking records and attached ticket
          PDFs are permanently deleted 30 days after the travel date (UTC date-only policy). Master
          travel agency records and staff accounts are preserved.
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <HardDrive className="h-5 w-5 text-blue-700" />
          <span>Local / VPS Disk Storage Monitoring</span>
        </div>
        {usage ? (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <span className="block text-xs text-slate-500">Disk Used</span>
                <span className="font-semibold text-slate-900">{usage.usedPercent}%</span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Free Space</span>
                <span className="font-semibold text-slate-900">
                  {usage.freeGb} GB ({formatFileSize(usage.freeBytes)})
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-500">Total Disk Capacity</span>
                <span className="font-semibold text-slate-900">
                  {formatFileSize(usage.totalBytes)}
                </span>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-medium">Storage Directory:</span>{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">{usage.storageDir}</code>
            </div>
            {usage.warningMessage && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {usage.warningMessage}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Loading disk space status...</p>
        )}
      </div>

      <form
        onSubmit={handlePasswordChange}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <KeyRound className="h-5 w-5 text-blue-700" />
          <span>Change Password</span>
        </div>

        <div className="space-y-3 max-w-md">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              New Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
