import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Field, Input, PasswordInput } from '../../components/ui/Form';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';

export default function LoginPage() {
  const { login, notice, clearNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const registered = Boolean(location.state?.registered);
  const redirectTo = location.state?.from?.pathname || '/';

  async function handleSubmit(event) {
    event.preventDefault();
    clearOnEdit();
    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Email is required.';
    if (!password) nextErrors.password = 'Password is required.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(getErrorMessage(error, 'Unable to sign in. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function clearOnEdit() {
    if (formError) setFormError('');
    if (objectHasKeys(errors)) setErrors({});
  }

  function objectHasKeys(value) {
    return Boolean(value) && Object.keys(value).length > 0;
  }

  return (
    <AuthShell>
      <div className="mb-7">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">
          Secure access
        </p>
        <h2 className="mt-2 text-[26px] leading-9 font-semibold tracking-tight text-ink">
          Sign in to your account
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Enter your credentials to open the fraud detection console.
        </p>
      </div>

      {registered && (
        <Alert tone="success" className="mb-4">
          Your staff account was created. Sign in with your email and password.
        </Alert>
      )}
      {!registered && notice && (
        <Alert tone="warning" className="mb-4">
          {notice}
        </Alert>
      )}
      {formError && (
        <Alert tone="danger" className="mb-4">
          {formError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Email address" htmlFor="login-email" error={errors.email} required>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@aegisbank.local"
            value={email}
            error={Boolean(errors.email)}
            onChange={(event) => {
              setEmail(event.target.value);
              clearOnEdit();
            }}
            autoFocus
          />
        </Field>

        <Field label="Password" htmlFor="login-password" error={errors.password} required>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            error={Boolean(errors.password)}
            onChange={(event) => {
              setPassword(event.target.value);
              clearOnEdit();
            }}
          />
        </Field>

        <Button type="submit" size="lg" loading={submitting} icon={LogIn} className="mt-2 w-full">
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-slate-500">
        New to the console?{' '}
        <Link
          to="/register"
          className="font-semibold text-accent-dark underline-offset-2 hover:underline"
        >
          Create a staff account
        </Link>
      </p>

      <div className="mt-6 rounded-xl border border-line bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-500">
        Staff accounts are created through self-registration. Administrator access is granted by an
        existing administrator from User Management. Sessions expire automatically and signing out
        ends all active sessions for your account.
      </div>
    </AuthShell>
  );
}
