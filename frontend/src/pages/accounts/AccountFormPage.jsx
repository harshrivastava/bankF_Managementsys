import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Avatar from '../../components/ui/Avatar';
import { Field, Input, Select } from '../../components/ui/Form';
import AsyncSearchSelect from '../../components/ui/AsyncSearchSelect';
import { ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { useResource } from '../../hooks/useResource';
import { accountsApi, customersApi } from '../../services';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { accountRef, customerRef, formatINR, todayInputValue } from '../../utils/format';

function CustomerIdentity({ customer }) {
  if (!customer) return null;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={customer.full_name} size="xs" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">{customer.full_name}</span>
        <span className="block truncate text-xs text-slate-500">
          {customer.email} · {customerRef(customer.customer_id)}
        </span>
      </span>
    </span>
  );
}

export default function AccountFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const presetCustomerId = searchParams.get('customerId');
  const navigate = useNavigate();
  const toast = useToast();

  const existing = useResource(isEdit ? `/accounts/${id}` : null);
  const [form, setForm] = useState({
    account_type: 'Savings',
    balance: '',
    opening_date: todayInputValue(),
  });
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [presetLoading, setPresetLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const account = existing.data?.account;

  // Pre-select the customer when arriving from a customer profile.
  useEffect(() => {
    if (isEdit || !presetCustomerId) return undefined;
    let cancelled = false;
    setPresetLoading(true);
    customersApi
      .get(presetCustomerId)
      .then(({ data }) => {
        if (!cancelled) setSelectedCustomer(data.customer);
      })
      .catch(() => {
        if (!cancelled) setSelectedCustomer(null);
      })
      .finally(() => {
        if (!cancelled) setPresetLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isEdit, presetCustomerId]);

  // Populate the form when editing.
  useEffect(() => {
    if (!isEdit || !account) return;
    setForm({
      account_type: account.account_type || 'Savings',
      balance: account.balance !== null && account.balance !== undefined ? String(account.balance) : '',
      opening_date: account.opening_date || '',
    });
  }, [isEdit, account?.account_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCustomerOptions = useCallback(async (search) => {
    const { data } = await customersApi.list({ search, page: 1, limit: 8 });
    return data.data;
  }, []);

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
    if (!isEdit && !selectedCustomer) nextErrors.customer_id = 'Select the customer who owns this account.';
    if (!['Savings', 'Current'].includes(form.account_type)) {
      nextErrors.account_type = 'Select an account type.';
    }
    const balanceValue = form.balance.trim();
    if (balanceValue === '') {
      nextErrors.balance = 'Balance is required.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(balanceValue)) {
      nextErrors.balance = 'Enter a valid amount with up to 2 decimal places (0 or more).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      account_type: form.account_type,
      balance: balanceValue,
      ...(form.opening_date ? { opening_date: form.opening_date } : {}),
    };

    setSaving(true);
    setFormError('');
    try {
      const { data } = isEdit
        ? await accountsApi.update(id, payload)
        : await accountsApi.create({ ...payload, customer_id: selectedCustomer.customer_id });
      toast.success(isEdit ? 'Account updated successfully.' : 'Account opened successfully.');
      navigate(`/accounts/${data.account.account_id}`, { replace: true });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        if (error.response?.data?.message) setFormError(error.response.data.message);
      } else {
        setFormError(getErrorMessage(error, 'Unable to save the account. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  }

  const cancelTo = isEdit ? `/accounts/${id}` : '/accounts';

  if (isEdit && existing.loading && !account) {
    return (
      <Card>
        <LoadingBlock label="Loading account…" />
      </Card>
    );
  }

  if (isEdit && existing.error && !account) {
    return (
      <Card>
        <ErrorState title="Unable to load account" message={existing.error} onRetry={existing.reload} />
      </Card>
    );
  }

  const editCustomer = account
    ? { customer_id: account.customer_id, full_name: account.customer_name, email: account.customer_email }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        backTo={cancelTo}
        backLabel={isEdit ? 'Back to account' : 'Back to accounts'}
        title={isEdit ? `Edit account ${accountRef(account?.account_id)}` : 'Open a new account'}
        description={
          isEdit
            ? 'Update the account type, balance or opening date. The account holder cannot be changed.'
            : 'Link a new Savings or Current account to an existing customer.'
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
            <div className="sm:col-span-2">
              <Field
                label="Account holder"
                htmlFor="account-customer"
                error={errors.customer_id}
                hint={isEdit ? undefined : 'Search existing customers by name, email or phone.'}
                required={!isEdit}
              >
                {isEdit ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-slate-50/70 px-3 py-2.5">
                    <CustomerIdentity customer={editCustomer} />
                    <Link
                      to={`/customers/${account.customer_id}`}
                      className="text-xs font-semibold text-accent-dark hover:underline"
                    >
                      View profile
                    </Link>
                  </div>
                ) : (
                  <div id="account-customer">
                    {presetLoading ? (
                      <div className="flex h-10 items-center gap-2 rounded-lg border border-line bg-slate-50 px-3 text-sm text-slate-500">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-accent" />
                        Loading customer…
                      </div>
                    ) : (
                      <AsyncSearchSelect
                        value={selectedCustomer}
                        onChange={(customer) => {
                          setSelectedCustomer(customer);
                          setFormError('');
                          if (errors.customer_id) {
                            setErrors((current) => {
                              const next = { ...current };
                              delete next.customer_id;
                              return next;
                            });
                          }
                        }}
                        loadOptions={loadCustomerOptions}
                        getKey={(customer) => customer.customer_id}
                        renderOption={(customer) => <CustomerIdentity customer={customer} />}
                        renderSelected={(customer) => (
                          <span className="block">
                            <CustomerIdentity customer={customer} />
                            {customer.phone && (
                              <span className="mt-1 block pl-9 text-xs text-slate-500">{customer.phone}</span>
                            )}
                          </span>
                        )}
                        placeholder="Search customer by name, email or phone…"
                        emptyText="No customers match your search."
                        error={Boolean(errors.customer_id)}
                      />
                    )}
                    {!presetLoading && !selectedCustomer && (
                      <p className="mt-1.5 text-xs text-slate-500">
                        No customer selected yet. You can also{' '}
                        <Link to="/customers/new" className="font-semibold text-accent-dark hover:underline">
                          create a new customer
                        </Link>{' '}
                        first.
                      </p>
                    )}
                  </div>
                )}
              </Field>
            </div>

            <Field label="Account type" htmlFor="account-type" error={errors.account_type} required>
              <Select
                id="account-type"
                value={form.account_type}
                error={Boolean(errors.account_type)}
                onChange={(event) => update('account_type', event.target.value)}
              >
                <option value="Savings">Savings</option>
                <option value="Current">Current</option>
              </Select>
            </Field>

            <Field
              label={isEdit ? 'Balance' : 'Opening balance'}
              htmlFor="account-balance"
              error={errors.balance}
              hint="Amount in INR, up to 2 decimal places. Zero is allowed."
              required
            >
              <Input
                id="account-balance"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.balance}
                error={Boolean(errors.balance)}
                onChange={(event) => update('balance', event.target.value)}
                placeholder="0.00"
              />
            </Field>

            <Field
              label="Opening date"
              htmlFor="account-opening-date"
              error={errors.opening_date}
              hint={isEdit ? undefined : 'Leave as today unless the account was opened on an earlier date.'}
              className="sm:col-span-2 sm:max-w-xs"
            >
              <Input
                id="account-opening-date"
                type="date"
                value={form.opening_date}
                error={Boolean(errors.opening_date)}
                onChange={(event) => update('opening_date', event.target.value)}
              />
            </Field>
          </div>

          <Alert tone="info" className="mt-6">
            The balance stored here is the official balance shown for the account. Recording
            transactions does <span className="font-semibold">not</span> change it automatically —
            edit the account balance when funds are posted or withdrawn.
          </Alert>

          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Link to={cancelTo} className={buttonClasses('secondary', 'md')}>
              Cancel
            </Link>
            <Button type="submit" icon={Save} loading={saving} disabled={presetLoading}>
              {isEdit ? 'Save changes' : 'Open account'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
