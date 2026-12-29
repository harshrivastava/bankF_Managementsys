import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Avatar from '../../components/ui/Avatar';
import { AlertStatusBadge, RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../context/ToastContext';
import { alertsApi } from '../../services';
import { getErrorMessage } from '../../utils/errors';
import {
  accountRef,
  alertRef,
  customerRef,
  formatDate,
  formatDateTime,
  formatINR,
  transactionRef,
} from '../../utils/format';

const STATUS_OPTIONS = [
  { value: 'Pending', description: 'Newly generated alert awaiting first review.' },
  { value: 'Under Review', description: 'An investigator is currently examining this activity.' },
  { value: 'Resolved', description: 'Reviewed and the appropriate action has been taken.' },
  { value: 'False Positive', description: 'Reviewed and determined not to be suspicious.' },
];

function DetailRow({ label, children }) {
  return (
    <div>
      <dt className="detail-label">{label}</dt>
      <dd className="detail-value">{children}</dd>
    </div>
  );
}

export default function AlertDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { loading, error, status, data, reload, setData } = useResource(`/fraud-alerts/${id}`);
  const alert = data?.alert;

  const [selectedStatus, setSelectedStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Keep the radio group in sync with the server state when the alert loads/changes.
  useEffect(() => {
    if (alert) {
      setSelectedStatus(alert.alert_status);
      setSaveError('');
    }
  }, [alert?.alert_id, alert?.alert_status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleStatusSave() {
    if (!alert || selectedStatus === alert.alert_status) return;
    setSaving(true);
    setSaveError('');
    try {
      const { data: result } = await alertsApi.updateStatus(alert.alert_id, selectedStatus);
      setData({ alert: result.alert });
      toast.success(result.message || `Alert status updated to "${result.alert.alert_status}".`);
      window.dispatchEvent(new Event('notifications:refresh'));
    } catch (err) {
      const message = getErrorMessage(err, 'Unable to update the alert status.');
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading && !alert) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/fraud-alerts" backLabel="Back to fraud alerts" title="Alert investigation" />
        <Card>
          <LoadingBlock label="Loading alert…" />
        </Card>
      </div>
    );
  }

  if (error && !alert) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/fraud-alerts" backLabel="Back to fraud alerts" title="Alert investigation" />
        <Card>
          {status === 404 ? (
            <EmptyState
              icon={ShieldAlert}
              title="Fraud alert not found"
              description="This alert does not exist."
              action={
                <Link to="/fraud-alerts" className={buttonClasses('primary', 'sm')}>
                  Back to fraud alerts
                </Link>
              }
            />
          ) : (
            <ErrorState message={error} onRetry={reload} />
          )}
        </Card>
      </div>
    );
  }

  const { transaction, account, customer } = alert;
  const recentTransactions = alert.recent_customer_transactions || [];
  const changed = selectedStatus !== alert.alert_status;

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/fraud-alerts"
        backLabel="Back to fraud alerts"
        title={`Alert ${alertRef(alert.alert_id)}`}
        description={`${alert.fraud_type} · Transaction ${transactionRef(alert.transaction_id)}`}
        actions={
          <>
            <RiskBadge level={alert.risk_level} />
            <AlertStatusBadge status={alert.alert_status} />
          </>
        }
      />

      <Alert
        tone="warning"
        icon={ShieldAlert}
        title="A fraud alert is an indicator for review, not confirmation of fraud."
      >
        This alert was generated automatically inside MySQL by the trigger{' '}
        <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
          trg_high_value_alert
        </code>{' '}
        because the transaction amount exceeded ₹50,000. Determine whether the activity is
        legitimate and record your conclusion below.
      </Alert>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-danger">
                  <ShieldAlert size={22} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                    Flagged transaction amount
                  </p>
                  <p className="mt-0.5 text-[28px] leading-9 font-semibold tracking-tight text-ink tabular-nums">
                    {formatINR(transaction.amount)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TransactionTypeBadge type={transaction.transaction_type} />
                <TransactionStatusBadge status={transaction.status} />
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Alert ID">
                <span className="font-mono text-[13px]">{alertRef(alert.alert_id)}</span>
                <span className="ml-1.5 text-xs font-normal text-slate-400">(#{alert.alert_id})</span>
              </DetailRow>
              <DetailRow label="Transaction ID">
                <Link
                  to={`/transactions/${transaction.transaction_id}`}
                  className="font-mono text-[13px] font-semibold text-accent-dark hover:underline"
                >
                  {transactionRef(transaction.transaction_id)}
                </Link>
                <span className="ml-1.5 text-xs font-normal text-slate-400">
                  (#{transaction.transaction_id})
                </span>
              </DetailRow>
              <DetailRow label="Fraud type">{alert.fraud_type}</DetailRow>
              <DetailRow label="Risk level">
                <RiskBadge level={alert.risk_level} />
              </DetailRow>
              <DetailRow label="Alert status">
                <AlertStatusBadge status={alert.alert_status} />
              </DetailRow>
              <DetailRow label="Transaction amount">
                <span className="text-base font-semibold tabular-nums">{formatINR(transaction.amount)}</span>
              </DetailRow>
              <DetailRow label="Transaction type">
                <TransactionTypeBadge type={transaction.transaction_type} />
              </DetailRow>
              <DetailRow label="Transaction date & time">
                {formatDateTime(transaction.transaction_date)}
              </DetailRow>
              <DetailRow label="Transaction status">
                <TransactionStatusBadge status={transaction.status} />
              </DetailRow>
              <DetailRow label="Customer name">
                <Link
                  to={`/customers/${customer.customer_id}`}
                  className="font-semibold text-accent-dark hover:underline"
                >
                  {customer.full_name}
                </Link>
              </DetailRow>
              <DetailRow label="Customer email">
                <span className="break-all font-normal">{customer.email}</span>
              </DetailRow>
              <DetailRow label="Customer phone">
                <span className="font-normal">{customer.phone}</span>
              </DetailRow>
              <DetailRow label="Account number">
                <Link
                  to={`/accounts/${account.account_id}`}
                  className="font-mono text-[13px] font-semibold text-accent-dark hover:underline"
                >
                  {accountRef(account.account_id)}
                </Link>
              </DetailRow>
              <DetailRow label="Account type">{account.account_type}</DetailRow>
              <DetailRow label="Account balance">
                <span className="tabular-nums">{formatINR(account.balance)}</span>
              </DetailRow>
            </dl>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
              <Link
                to={`/transactions/${transaction.transaction_id}`}
                className={buttonClasses('secondary', 'sm')}
              >
                <ArrowLeftRight size={15} aria-hidden="true" />
                View full transaction
              </Link>
              <Link to={`/accounts/${account.account_id}`} className={buttonClasses('secondary', 'sm')}>
                <Landmark size={15} aria-hidden="true" />
                Open account
              </Link>
            </div>
          </Card>

          <Card
            title="Customer activity context"
            subtitle="Other recent transactions by this customer, excluding the flagged transaction"
            action={
              <Link
                to={`/transactions?search=${encodeURIComponent(customer.email)}`}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-dark hover:underline"
              >
                All transactions
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            }
            bodyClassName=""
            headerClassName="pb-4"
          >
            {recentTransactions.length === 0 ? (
              <div className="border-t border-line">
                <EmptyState
                  icon={ArrowLeftRight}
                  title="No other transactions"
                  description="This is the customer's only recorded transaction so far."
                />
              </div>
            ) : (
              <div className="border-t border-line">
                <Table>
                  <THead>
                    <tr>
                      <TH>Transaction</TH>
                      <TH className="text-right">Amount</TH>
                      <TH>Status</TH>
                      <TH>Risk / Alert</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {recentTransactions.map((tx) => (
                      <tr key={tx.transaction_id} className="transition-colors hover:bg-slate-50/70">
                        <TD>
                          <Link
                            to={`/transactions/${tx.transaction_id}`}
                            className="font-semibold text-accent-dark hover:underline"
                          >
                            {transactionRef(tx.transaction_id)}
                          </Link>
                          <p className="mt-0.5 text-xs whitespace-nowrap text-slate-500">
                            {formatDateTime(tx.transaction_date)} · {tx.transaction_type}
                          </p>
                        </TD>
                        <TD className="text-right font-semibold text-ink tabular-nums">
                          {formatINR(tx.amount)}
                        </TD>
                        <TD>
                          <TransactionStatusBadge status={tx.status} />
                        </TD>
                        <TD>
                          {tx.fraud_alert ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <RiskBadge level={tx.fraud_alert.risk_level} />
                              <Link
                                to={`/fraud-alerts/${tx.fraud_alert.alert_id}`}
                                className="text-xs font-semibold text-accent-dark hover:underline"
                              >
                                {alertRef(tx.fraud_alert.alert_id)}
                              </Link>
                            </div>
                          ) : (
                            <RiskBadge level="NORMAL" />
                          )}
                        </TD>
                      </tr>
                    ))}
                  </TBody>
                </Table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Update alert status" subtitle="Record the outcome of your review">
            {saveError && (
              <Alert tone="danger" className="mb-4">
                {saveError}
              </Alert>
            )}

            <fieldset disabled={saving}>
              <legend className="sr-only">Alert status</legend>
              <div className="space-y-2.5">
                {STATUS_OPTIONS.map((option) => {
                  const checked = selectedStatus === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-accent/30 ${
                        checked
                          ? 'border-accent bg-blue-50/60 ring-1 ring-accent/30'
                          : 'border-line hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="alert-status"
                        value={option.value}
                        checked={checked}
                        onChange={(event) => setSelectedStatus(event.target.value)}
                        className="sr-only"
                      />
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          checked ? 'border-accent bg-accent text-white' : 'border-slate-300 bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {checked && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">{option.value}</span>
                          {option.value === alert.alert_status && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                              Current
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {changed && (
              <p className="mt-3.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
                <Clock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Saving will change the status from{' '}
                  <span className="font-semibold text-ink">{alert.alert_status}</span> to{' '}
                  <span className="font-semibold text-ink">{selectedStatus}</span>.
                </span>
              </p>
            )}

            <Button
              className="mt-4 w-full"
              icon={Save}
              loading={saving}
              disabled={!changed}
              onClick={handleStatusSave}
            >
              {saving ? 'Saving…' : changed ? 'Save status' : 'Status saved'}
            </Button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-400">
              The change is written to FRAUD_ALERTS and is visible to all staff immediately.
            </p>
          </Card>

          <Card
            title="Customer"
            action={
              <Link
                to={`/customers/${customer.customer_id}`}
                className="text-xs font-semibold text-accent-dark hover:underline"
              >
                View profile
              </Link>
            }
          >
            <div className="flex items-start gap-3">
              <Avatar name={customer.full_name} size="md" />
              <div className="min-w-0">
                <Link
                  to={`/customers/${customer.customer_id}`}
                  className="font-semibold text-ink hover:text-accent-dark hover:underline"
                >
                  {customer.full_name}
                </Link>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {customerRef(customer.customer_id)}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Email</dt>
                  <dd className="break-all text-slate-600">{customer.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Phone</dt>
                  <dd className="text-slate-600">{customer.phone}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Address</dt>
                  <dd className="text-slate-600">{customer.address || 'Not provided'}</dd>
                </div>
              </div>
            </dl>
          </Card>

          <Card
            title="Account"
            action={
              <Link
                to={`/accounts/${account.account_id}`}
                className="text-xs font-semibold text-accent-dark hover:underline"
              >
                View account
              </Link>
            }
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <UserRound size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  to={`/accounts/${account.account_id}`}
                  className="font-mono text-sm font-semibold text-ink hover:text-accent-dark hover:underline"
                >
                  {accountRef(account.account_id)}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">{account.account_type} account</p>
              </div>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Balance</dt>
                <dd className="font-semibold text-ink tabular-nums">{formatINR(account.balance)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Opened</dt>
                <dd className="font-medium text-ink">{formatDate(account.opening_date)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
