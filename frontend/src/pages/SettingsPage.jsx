import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import Alert from '../components/ui/Alert';
import Avatar from '../components/ui/Avatar';
import { RoleBadge } from '../components/ui/Badge';
import { Field, Input, PasswordInput } from '../components/ui/Form';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { formatDate } from '../utils/format';

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export default function SettingsPage() {
  const { user, updateUser, updateToken, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // ---- Profile form ----
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [profileErrors, setProfileErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // ---- Password form ----
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // ---- Sign out ----
  const [signingOut, setSigningOut] = useState(false);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      setProfileErrors({ full_name: 'Full name must be between 2 and 100 characters.' });
      return;
    }
    setSavingProfile(true);
    setProfileError('');
    setProfileErrors({});
    try {
      const { data } = await authApi.updateProfile({ full_name: trimmed });
      updateUser(data.user);
      setFullName(data.user.full_name);
      toast.success(data.message || 'Profile updated successfully.');
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setProfileErrors(fieldErrors);
      } else {
        setProfileError(getErrorMessage(error, 'Unable to update your profile.'));
      }
    } finally {
      setSavingProfile(false);
    }
  }

  function updatePassword(field, value) {
    setPasswordForm((current) => ({ ...current, [field]: value }));
    setPasswordError('');
    if (passwordErrors[field]) {
      setPasswordErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!passwordForm.current_password) {
      nextErrors.current_password = 'Enter your current password.';
    }
    if (!PASSWORD_PATTERN.test(passwordForm.new_password)) {
      nextErrors.new_password =
        'New password must be 8–72 characters and include at least one letter and one number.';
    } else if (passwordForm.new_password === passwordForm.current_password) {
      nextErrors.new_password = 'New password must be different from the current password.';
    }
    if (passwordForm.confirm_password !== passwordForm.new_password) {
      nextErrors.confirm_password = 'Passwords do not match.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setPasswordErrors(nextErrors);
      return;
    }

    setSavingPassword(true);
    setPasswordError('');
    setPasswordErrors({});
    try {
      const { data } = await authApi.changePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      // The server rotates the session: store the fresh token so this tab stays signed in.
      updateToken(data.token);
      updateUser(data.user);
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
      toast.success('Password changed. Your other sessions have been signed out.');
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setPasswordErrors(fieldErrors);
        if (error.response?.data?.message && !fieldErrors.current_password) {
          setPasswordError(error.response.data.message);
        } else if (fieldErrors.current_password) {
          setPasswordError(fieldErrors.current_password);
        }
      } else {
        setPasswordError(getErrorMessage(error, 'Unable to change your password.'));
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  const profileDirty = fullName.trim() !== (user?.full_name || '');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your profile, password and current session."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card title="Profile" subtitle="Your name as it appears across the console">
            <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-line pb-5">
              <Avatar name={user?.full_name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-ink">{user?.full_name}</p>
                <p className="truncate text-sm text-slate-500">{user?.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <RoleBadge role={user?.role} />
                  <span className="text-xs text-slate-400">
                    Member since {formatDate(user?.created_at)}
                  </span>
                </div>
              </div>
            </div>

            {profileError && (
              <Alert tone="danger" className="mb-4">
                {profileError}
              </Alert>
            )}

            <form onSubmit={handleProfileSubmit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="settings-full-name" error={profileErrors.full_name} required>
                  <Input
                    id="settings-full-name"
                    value={fullName}
                    error={Boolean(profileErrors.full_name)}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (profileErrors.full_name) setProfileErrors({});
                      if (profileError) setProfileError('');
                    }}
                    autoComplete="name"
                    maxLength={100}
                  />
                </Field>
                <Field
                  label="Email address"
                  htmlFor="settings-email"
                  hint="Your sign-in email cannot be changed here."
                >
                  <Input id="settings-email" value={user?.email || ''} disabled readOnly />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" icon={Save} loading={savingProfile} disabled={!profileDirty || fullName.trim().length < 2}>
                  Save profile
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Change password" subtitle="Choose a strong password that you do not use elsewhere">
            {passwordError && (
              <Alert tone="danger" className="mb-4">
                {passwordError}
              </Alert>
            )}

            <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4">
              <Field
                label="Current password"
                htmlFor="settings-current-password"
                error={passwordErrors.current_password}
                required
              >
                <PasswordInput
                  id="settings-current-password"
                  value={passwordForm.current_password}
                  error={Boolean(passwordErrors.current_password)}
                  onChange={(event) => updatePassword('current_password', event.target.value)}
                  autoComplete="current-password"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="New password"
                  htmlFor="settings-new-password"
                  error={passwordErrors.new_password}
                  hint="8–72 characters with at least one letter and one number."
                  required
                >
                  <PasswordInput
                    id="settings-new-password"
                    value={passwordForm.new_password}
                    error={Boolean(passwordErrors.new_password)}
                    onChange={(event) => updatePassword('new_password', event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
                <Field
                  label="Confirm new password"
                  htmlFor="settings-confirm-password"
                  error={passwordErrors.confirm_password}
                  required
                >
                  <PasswordInput
                    id="settings-confirm-password"
                    value={passwordForm.confirm_password}
                    error={Boolean(passwordErrors.confirm_password)}
                    onChange={(event) => updatePassword('confirm_password', event.target.value)}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
              <Alert tone="info" icon={KeyRound}>
                Changing your password signs out every other session. You will stay signed in on this
                device with a fresh session token.
              </Alert>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  icon={KeyRound}
                  loading={savingPassword}
                  disabled={
                    !passwordForm.current_password ||
                    !passwordForm.new_password ||
                    !passwordForm.confirm_password
                  }
                >
                  Update password
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Session">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">
                <ShieldCheck size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0 text-sm leading-relaxed text-slate-600">
                <p className="font-semibold text-ink">You are signed in</p>
                <p className="mt-0.5 text-[13px]">
                  Session tokens expire automatically. For extra security your token is revoked on
                  logout, password change or deactivation, and role changes by an administrator take
                  effect immediately.
                </p>
              </div>
            </div>
            <Button
              variant="danger-outline"
              icon={LogOut}
              className="mt-5 w-full"
              loading={signingOut}
              onClick={handleSignOut}
            >
              Sign out
            </Button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-400">
              Signing out ends every active session for your account.
            </p>
          </Card>

          <Card title="Access level">
            <p className="text-sm leading-relaxed text-slate-600">
              {user?.role === 'ADMIN' ? (
                <>
                  You are an <span className="font-semibold text-ink">Administrator</span>. You can
                  manage customers, accounts, transactions and fraud alerts, manage user roles and
                  statuses, and delete customers who have no accounts.
                </>
              ) : (
                <>
                  You are a <span className="font-semibold text-ink">Staff</span> member. You can
                  manage customers, accounts, transactions and fraud alerts. User Management and
                  deleting customers are restricted to administrators.
                </>
              )}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
