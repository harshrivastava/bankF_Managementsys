import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import { Field, Input, Textarea } from '../../components/ui/Form';
import { ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { useResource } from '../../hooks/useResource';
import { customersApi } from '../../services';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';

const EMPTY_FORM = { first_name: '', last_name: '', email: '', phone: '', address: '' };

export default function CustomerFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const existing = useResource(isEdit ? `/customers/${id}` : null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Fill the form once the customer has loaded for editing.
  const loadedCustomer = existing.data?.customer;
  useEffect(() => {
    if (!isEdit || !loadedCustomer) return;
    setForm({
      first_name: loadedCustomer.first_name || '',
      last_name: loadedCustomer.last_name || '',
      email: loadedCustomer.email || '',
      phone: loadedCustomer.phone || '',
      address: loadedCustomer.address || '',
    });
  }, [isEdit, loadedCustomer?.customer_id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.first_name.trim()) nextErrors.first_name = 'First name is required.';
    if (!form.last_name.trim()) nextErrors.last_name = 'Last name is required.';
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.phone.trim()) nextErrors.phone = 'Phone number is required.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setFormError('');
    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
    };

    try {
      const { data } = isEdit
        ? await customersApi.update(id, payload)
        : await customersApi.create(payload);
      toast.success(isEdit ? 'Customer updated successfully.' : 'Customer created successfully.');
      navigate(`/customers/${data.customer.customer_id}`, { replace: true });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        if (error.response?.data?.message) setFormError(error.response.data.message);
      } else {
        setFormError(getErrorMessage(error, 'Unable to save the customer. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  }

  const cancelTo = isEdit ? `/customers/${id}` : '/customers';

  if (isEdit && existing.loading && !existing.data) {
    return (
      <Card>
        <LoadingBlock label="Loading customer…" />
      </Card>
    );
  }

  if (isEdit && existing.error && !existing.data) {
    return (
      <Card>
        <ErrorState title="Unable to load customer" message={existing.error} onRetry={existing.reload} />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        backTo={cancelTo}
        backLabel={isEdit ? 'Back to customer' : 'Back to customers'}
        title={isEdit ? 'Edit customer' : 'New customer'}
        description={
          isEdit
            ? 'Update the contact details for this customer. Linked accounts and transactions are not affected.'
            : 'Add a customer to the bank. You can open accounts for them once their profile exists.'
        }
      />

      <form onSubmit={handleSubmit} noValidate className="max-w-3xl">
        <Card>
          {formError && (
            <Alert tone="danger" className="mb-5">
              {formError}
            </Alert>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" htmlFor="customer-first-name" error={errors.first_name} required>
              <Input
                id="customer-first-name"
                value={form.first_name}
                error={Boolean(errors.first_name)}
                onChange={(event) => update('first_name', event.target.value)}
                placeholder="e.g. Aarav"
                autoComplete="off"
                autoFocus
              />
            </Field>
            <Field label="Last name" htmlFor="customer-last-name" error={errors.last_name} required>
              <Input
                id="customer-last-name"
                value={form.last_name}
                error={Boolean(errors.last_name)}
                onChange={(event) => update('last_name', event.target.value)}
                placeholder="e.g. Sharma"
                autoComplete="off"
              />
            </Field>
            <Field
              label="Email address"
              htmlFor="customer-email"
              error={errors.email}
              hint="Must be unique across all customers."
              required
            >
              <Input
                id="customer-email"
                type="email"
                value={form.email}
                error={Boolean(errors.email)}
                onChange={(event) => update('email', event.target.value)}
                placeholder="name@example.com"
                autoComplete="off"
              />
            </Field>
            <Field
              label="Phone number"
              htmlFor="customer-phone"
              error={errors.phone}
              hint="7–20 characters; digits, spaces, +, -, ( ) allowed."
              required
            >
              <Input
                id="customer-phone"
                type="tel"
                value={form.phone}
                error={Boolean(errors.phone)}
                onChange={(event) => update('phone', event.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="off"
              />
            </Field>
            <Field
              label="Address"
              htmlFor="customer-address"
              error={errors.address}
              hint="Optional. Maximum 255 characters."
              className="sm:col-span-2"
            >
              <Textarea
                id="customer-address"
                rows={3}
                value={form.address}
                error={Boolean(errors.address)}
                onChange={(event) => update('address', event.target.value)}
                placeholder="Street, city, state, postal code"
              />
            </Field>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Link to={cancelTo} className={buttonClasses('secondary', 'md')}>
              Cancel
            </Link>
            <Button type="submit" icon={Save} loading={saving}>
              {isEdit ? 'Save changes' : 'Create customer'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
