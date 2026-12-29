import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Save } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import { Field, Input, Select } from '../../components/ui/Form';
import AsyncSearchSelect from '../../components/ui/AsyncSearchSelect';
import { accountsApi, transactionsApi } from '../../services';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { accountRef, formatINR, nowInputValue } from '../../utils/format';

function AccountOption({ account }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">
          {accountRef(account.account_id)} · {account.customer_name}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {account.account_type} account · {account.customer_email}
        </span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-slate-600 tabular-nums">
        {formatINR(account.balance, { decimals: false })}
      </span>
    </span>
  );
}

export default function TransactionFormPage() {
  const [searchParams] = useSearchParams();
  const presetAccountId = searchParams.get('accountId');
  const navigate = useNavigate();
  const toast = useToast();

  const [selectedAccount, setSelectedAccount] = useState(null);
  const [presetLoading, setPresetLoading] = useState(false);
  const [form, setForm] = useState({
    amount: '',
    transaction_type: 'Deposit',
    status: 'Completed',
    transaction_date: nowInputValue(),
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Pre-select the account when arriving from an account page.
  useEffect(() => {
    if (!presetAccountId) return undefined;
    let cancelled = false;
    setPresetLoading(true);
    accountsApi
      .get(presetAccountId)
      .then(({ data }) => {
        if (!cancelled) setSelectedAccount(data.account);
      })
      .catch(() => {
        if (!cancelled) setSelectedAccount(null);
      })
      .finally(() => {
        if (!cancelled) setPresetLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [presetAccountId]);

  const loadAccountOptions = useCallback(async (search) => {
    const { data } = await accountsApi.list({ search, page: 1, limit: 8 });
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

  const amountNumber = Number(form.amount);
  const willTriggerAlert = Number.isFinite(amountNumber) && amountNumber > 50000;

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!selectedAccount) nextErrors.account_id = 'Select the account for this transaction.';
    const amountValue = form.amount.trim();
    if (amountValue === '') {
      nextErrors.amount = 'Amount is required.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(amountValue) || Number(amountValue) <= 0) {
      nextErrors.amount = 'Enter an amount greater than 0 with up to 2 decimal places.';
    }
    if (!['Deposit', 'Withdrawal', 'Transfer', 'Payment'].includes(form.transaction_type)) {
      nextErrors.transaction_type = 'Select a transaction type.';
    }
    if (!['Completed', 'Pending', 'Failed'].includes(form.status)) {
      nextErrors.status = 'Select a status.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      account_id: selectedAccount.account_id,
      amount: amountValue,
      transaction_type: form.transaction_type,
      status: form.status,
      ...(form.transaction_date ? { transaction_date: form.transaction_date } : {}),
    };

    setSaving(true);
    setFormError('');
    try {
      const { data } = await transactionsApi.create(payload);
      window.dispatchEvent(new Event('notifications:refresh'));
      if (data.alert_generated) {
        toast.warning(data.message);
      } else {
        toast.success(data.message);
      }
      navigate(`/transactions/${data.transaction.transaction_id}`, {
        replace: true,
        state: { justCreated: true },
      });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        if (error.response?.data?.message) setFormError(error.response.data.message);
      } else {
        setFormError(getErrorMessage(error, 'Unable to record the transaction. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/transactions"
        backLabel="Back to transactions"
        title="Record transaction"
        description="Enter a deposit, withdrawal, transfer or payment. Fraud alerts are raised automatically by the database when required."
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
                label="Account"
                htmlFor="transaction-account"
                error={errors.account_id}
                hint="Search by account number, customer name or email."
                required
              >
                <div id="transaction-account">
                  {presetLoading ? (
                    <div className="flex h-10 items-center gap-2 rounded-lg border border-line bg-slate-50 px-3 text-sm text-slate-500">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-accent" />
                      Loading account…
                    </div>
                  ) : (
                    <AsyncSearchSelect
                      value={selectedAccount}
                      onChange={(account) => {
                        setSelectedAccount(account);
                        setFormError('');
                        if (errors.account_id) {
                          setErrors((current) => {
                            const next = { ...current };
                            delete next.account_id;
                            return next;
                          });
                        }
                      }}
                      loadOptions={loadAccountOptions}
                      getKey={(account) => account.account_id}
                      renderOption={(account) => <AccountOption account={account} />}
                      renderSelected={(account) => (
                        <span className="block">
                          <AccountOption account={account} />
                          <span className="mt-1.5 block text-xs text-slate-500">
                            Current balance on record:{' '}
                            <span className="font-semibold text-slate-700">
                              {formatINR(account.balance)}
                            </span>
                          </span>
                        </span>
                      )}
                      placeholder="Search account by number, customer or email…"
                      emptyText="No accounts match your search."
                      error={Boolean(errors.account_id)}
                    />
                  )}
                  {!presetLoading && !selectedAccount && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      No account selected yet. Accounts are opened from the{' '}
                      <Link to="/accounts/new" className="font-semibold text-accent-dark hover:underline">
                        Accounts
                      </Link>{' '}
                      page.
                    </p>
                  )}
                </div>
              </Field>
            </div>

            <Field
              label="Amount (INR)"
              htmlFor="transaction-amount"
              error={errors.amount}
              hint="Greater than 0, up to 2 decimal places."
              required
            >
              <Input
                id="transaction-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={form.amount}
                error={Boolean(errors.amount)}
                onChange={(event) => update('amount', event.target.value)}
                placeholder="e.g. 2500.00"
                autoFocus
              />
            </Field>

            <Field
              label="Transaction type"
              htmlFor="transaction-type"
              error={errors.transaction_type}
              required
            >
              <Select
                id="transaction-type"
                value={form.transaction_type}
                error={Boolean(errors.transaction_type)}
                onChange={(event) => update('transaction_type', event.target.value)}
              >
                <option value="Deposit">Deposit</option>
                <option value="Withdrawal">Withdrawal</option>
                <option value="Transfer">Transfer</option>
                <option value="Payment">Payment</option>
              </Select>
            </Field>

            <Field
              label="Status"
              htmlFor="transaction-status"
              error={errors.status}
              hint="Defaults to Completed, which is used in almost all recordings."
              required
            >
              <Select
                id="transaction-status"
                value={form.status}
                error={Boolean(errors.status)}
                onChange={(event) => update('status', event.target.value)}
              >
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </Select>
            </Field>

            <Field
              label="Transaction date &amp; time"
              htmlFor="transaction-date"
              error={errors.transaction_date}
              hint="Defaults to now. Leave unchanged unless back-dating the entry."
            >
              <Input
                id="transaction-date"
                type="datetime-local"
                value={form.transaction_date}
                error={Boolean(errors.transaction_date)}
                onChange={(event) => update('transaction_date', event.target.value)}
              />
            </Field>
          </div>

          {/* Live preview of the database rule so the operator knows what will happen. */}
          <div
            className={`mt-6 flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${
              willTriggerAlert
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-line bg-slate-50 text-slate-600'
            }`}
          >
            {willTriggerAlert ? (
              <svg
                viewBox="0 0 24 24"
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-warning-dark"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-500"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1 1 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            )}
            <div className="min-w-0">
              {form.amount.trim() === '' ? (
                <p>
                  Amounts above <span className="font-semibold">₹50,000</span> automatically generate
                  a HIGH-risk fraud alert in MySQL. Exactly ₹50,000 or less does not.
                </p>
              ) : willTriggerAlert ? (
                <p>
                  <span className="font-semibold">A HIGH-risk fraud alert will be generated.</span>{' '}
                  {formatINR(amountNumber)} is greater than ₹50,000, so the database trigger{' '}
                  <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                    trg_high_value_alert
                  </code>{' '}
                  will create a Pending alert as part of this insert.
                </p>
              ) : (
                <p>
                  <span className="font-semibold">No fraud alert will be generated.</span>{' '}
                  {formatINR(amountNumber)} does not exceed ₹50,000, so the database classifies it as
                  NORMAL risk.
                </p>
              )}
            </div>
          </div>

          <Alert tone="info" className="mt-3">
            Recording a transaction does <span className="font-semibold">not</span> change the
            account balance. Update the balance from the account page when funds are actually
            posted.
          </Alert>

          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Link to="/transactions" className={buttonClasses('secondary', 'md')}>
              Cancel
            </Link>
            <Button type="submit" icon={Save} loading={saving} disabled={presetLoading}>
              Record transaction
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
