import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Field, Input, PasswordInput } from '../../components/ui/Form';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFormError('');
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    const name = form.full_name.trim();
    if (name.length < 2) nextErrors.full_name = 'Full name must be at least 2 characters.';
    if (name.length > 100) nextErrors.full_name = 'Full name must be at most 100 characters.';
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    if (form.password.length < 8) nextErrors.password = 'Password must be at least 8 characters.';
    else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      nextErrors.password = 'Password must include at least one letter and one number.';
    }
    if (form.confirm !== form.password) nextErrors.confirm = 'Passwords do not match.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const data = await register({
        full_name: name,
        email: form.email.trim(),
        password: form.password,
      });
      toast.success('Staff account created. You can sign in now.');
      navigate('/login', { replace: true, state: { registered: true, email: data.user.email } });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        // Duplicate email returns 409 with an `errors` entry for email.
        if (!fieldErrors.email && !fieldErrors.password && !fieldErrors.full_name) {
          setFormError(getErrorMessage(error));
        }
      } else {
        setFormError(getErrorMessage(error, 'Unable to create your account. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <div className="mb-7">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">
          Staff registration
        </p>
        <h2 className="mt-2 text-[26px] leading-9 font-semibold tracking-tight text-ink">
          Create your account
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          New accounts receive staff access. An administrator can promote you later.
        </p>
      </div>

      {formError && (
        <Alert tone="danger" className="mb-4">
          {formError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Full name" htmlFor="register-name" error={errors.full_name} required>
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Ananya Sharma"
            value={form.full_name}
            error={Boolean(errors.full_name)}
            onChange={(event) => update('full_name', event.target.value)}
            autoFocus
          />
        </Field>

        <Field label="Work email" htmlFor="register-email" error={errors.email} required>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            placeholder="name@aegisbank.local"
            value={form.email}
            error={Boolean(errors.email)}
            onChange={(event) => update('email', event.target.value)}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="register-password"
          error={errors.password}
          hint="8–72 characters, including at least one letter and one number."
          required
        >
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="Create a password"
            value={form.password}
            error={Boolean(errors.password)}
            onChange={(event) => update('password', event.target.value)}
          />
        </Field>

        <Field label="Confirm password" htmlFor="register-confirm" error={errors.confirm} required>
          <PasswordInput
            id="register-confirm"
            autoComplete="new-password"
            placeholder="Repeat your password"
            value={form.confirm}
            error={Boolean(errors.confirm)}
            onChange={(event) => update('confirm', event.target.value)}
          />
        </Field>

        <Button type="submit" size="lg" loading={submitting} icon={UserPlus} className="mt-2 w-full">
          {submitting ? 'Creating account…' : 'Create staff account'}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-accent-dark underline-offset-2 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
