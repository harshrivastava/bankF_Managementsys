import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Landmark,
  Mail,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import { AlertStatusBadge, RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { useResource } from '../../hooks/useResource';
import {
  accountRef,
  alertRef,
  customerRef,
  formatDateTime,
  formatINR,
  transactionRef,
} from '../../utils/format';

function DetailRow({ label, children }) {
  return (
    <div>
      <dt className="detail-label">{label}</dt>
      <dd className="detail-value">{children}</dd>
    </div>
  );
}

export default function TransactionDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { loading, error, status, data, reload } = useResource(`/transactions/${id}`);
  const transaction = data?.transaction;
  const justCreated = Boolean(location.state?.justCreated);

  if (loading && !transaction) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/transactions" backLabel="Back to transactions" title="Transaction details" />
        <Card>
          <LoadingBlock label="Loading transaction…" />
        </Card>
      </div>
    );
  }

  if (error && !transaction) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/transactions" backLabel="Back to transactions" title="Transaction details" />
        <Card>
          {status === 404 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="Transaction not found"
              description="This transaction record does not exist."
              action={
                <Link to="/transactions" className={buttonClasses('primary', 'sm')}>
                  Back to transactions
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

  const alert = transaction.fraud_alert;
  const riskLevel = alert ? alert.risk_level : 'NORMAL';

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/transactions"
        backLabel="Back to transactions"
        title={`Transaction ${transactionRef(transaction.transaction_id)}`}
        description={`Recorded on ${formatDateTime(transaction.transaction_date)}`}
        actions={
          <>
            <Link to={`/accounts/${transaction.account_id}`} className={buttonClasses('secondary', 'md')}>
              <Landmark size={15} aria-hidden="true" />
              View Account
            </Link>
            {alert && (
              <Link
                to={`/fraud-alerts/${alert.alert_id}`}
                className={buttonClasses('danger', 'md')}
              >
                <ShieldAlert size={16} aria-hidden="true" />
                Investigate Alert
              </Link>
            )}
          </>
        }
      />

      {justCreated && (
        <Alert
          tone={alert ? 'warning' : 'success'}
          title={
            alert
              ? 'Transaction recorded — fraud alert generated automatically'
              : 'Transaction recorded — no fraud alert generated'
          }
          icon={alert ? ShieldAlert : CheckCircle2}
        >
          {alert ? (
            <>
              Because the amount is greater than ₹50,000, the MySQL trigger{' '}
              <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
                trg_high_value_alert
              </code>{' '}
              created alert <span className="font-semibold">{alertRef(alert.alert_id)}</span> with
              status <span className="font-semibold">{alert.alert_status}</span> and risk level{' '}
              <span className="font-semibold">HIGH</span>.{' '}
              <Link
                to={`/fraud-alerts/${alert.alert_id}`}
                className="font-semibold underline underline-offset-2"
              >
                Review the alert
              </Link>
              .
            </>
          ) : (
            <>
              The amount does not exceed ₹50,000, so the database classified this transaction as
              NORMAL risk. No entry was added to fraud alerts.
            </>
          )}
        </Alert>
      )}

      {!justCreated && alert && (
        <Alert
          tone="warning"
          title={`Flagged by the database — alert ${alertRef(alert.alert_id)}`}
          icon={ShieldAlert}
          action={
            <Link
              to={`/fraud-alerts/${alert.alert_id}`}
              className={buttonClasses('primary', 'sm')}
            >
              Investigate
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          This transaction exceeded ₹50,000 and was flagged as HIGH risk. The fraud alert is
          currently <span className="font-semibold">{alert.alert_status}</span>.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                    alert ? 'bg-red-50 text-danger' : 'bg-blue-50 text-accent-dark'
                  }`}
                >
                  <ArrowLeftRight size={22} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                    Transaction amount
                  </p>
                  <p className="mt-0.5 text-[28px] leading-9 font-semibold tracking-tight text-ink tabular-nums">
                    {formatINR(transaction.amount)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge level={riskLevel} />
                <TransactionStatusBadge status={transaction.status} />
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <DetailRow label="Transaction ID">
                <span className="font-mono text-[13px]">{transactionRef(transaction.transaction_id)}</span>
                <span className="ml-1.5 text-xs font-normal text-slate-400">
                  (#{transaction.transaction_id})
                </span>
              </DetailRow>
              <DetailRow label="Transaction type">
                <TransactionTypeBadge type={transaction.transaction_type} />
              </DetailRow>
              <DetailRow label="Transaction date & time">
                {formatDateTime(transaction.transaction_date)}
              </DetailRow>
              <DetailRow label="Account">
                <Link
                  to={`/accounts/${transaction.account_id}`}
                  className="font-semibold text-accent-dark hover:underline"
                >
                  {accountRef(transaction.account_id)}
                </Link>
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  {transaction.account_type}
                </span>
              </DetailRow>
              <DetailRow label="Customer">
                <Link
                  to={`/customers/${transaction.customer_id}`}
                  className="font-semibold text-accent-dark hover:underline"
                >
                  {transaction.customer_name}
                </Link>
              </DetailRow>
              <DetailRow label="Risk classification">
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge level={riskLevel} />
                  <span className="text-xs font-normal text-slate-500">
                    {riskLevel === 'HIGH' ? 'amount > ₹50,000' : 'amount ≤ ₹50,000'}
                  </span>
                </div>
              </DetailRow>
              <DetailRow label="Fraud alert">
                {alert ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/fraud-alerts/${alert.alert_id}`}
                      className="font-semibold text-accent-dark hover:underline"
                    >
                      {alertRef(alert.alert_id)}
                    </Link>
                    <AlertStatusBadge status={alert.alert_status} />
                  </div>
                ) : (
                  <span className="font-normal text-slate-500">No alert generated</span>
                )}
              </DetailRow>
              {alert && (
                <DetailRow label="Alert type">
                  <span className="font-normal">{alert.fraud_type}</span>
                </DetailRow>
              )}
              <DetailRow label="Alert status">
                {alert ? (
                  <AlertStatusBadge status={alert.alert_status} />
                ) : (
                  <span className="font-normal text-slate-500">—</span>
                )}
              </DetailRow>
            </dl>
          </Card>

          <Card title="How this transaction was classified">
            <ol className="space-y-4 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  1
                </span>
                <p className="leading-relaxed">
                  The transaction was inserted as a row in{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-700">
                    TRANSACTIONS
                  </code>
                  . Account balances are not modified by this insert.
                </p>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  2
                </span>
                <p className="leading-relaxed">
                  The function{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-700">
                    classify_risk(amount)
                  </code>{' '}
                  returns <span className="font-semibold text-ink">HIGH</span> only when the amount is
                  strictly greater than ₹50,000; exactly ₹50,000 returns NORMAL.
                </p>
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  3
                </span>
                <p className="leading-relaxed">
                  For HIGH-risk transactions, the AFTER INSERT trigger{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[12px] text-slate-700">
                    trg_high_value_alert
                  </code>{' '}
                  inserts one fraud alert with type “High-Value Transaction”, risk HIGH and status
                  Pending — entirely inside MySQL. The application only reads the alert back.
                </p>
              </li>
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Customer">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <UserRound size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  to={`/customers/${transaction.customer_id}`}
                  className="font-semibold text-ink hover:text-accent-dark hover:underline"
                >
                  {transaction.customer_name}
                </Link>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {customerRef(transaction.customer_id)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-2.5 text-sm">
              <Mail size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="break-all text-slate-600">{transaction.customer_email}</span>
            </div>
            <Link
              to={`/customers/${transaction.customer_id}`}
              className={buttonClasses('secondary', 'sm', 'mt-4 w-full')}
            >
              View customer profile
            </Link>
          </Card>

          <Card title="Account">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <Landmark size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  to={`/accounts/${transaction.account_id}`}
                  className="font-mono text-sm font-semibold text-ink hover:text-accent-dark hover:underline"
                >
                  {accountRef(transaction.account_id)}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">{transaction.account_type} account</p>
              </div>
            </div>
            <p className="mt-4 rounded-lg border border-line bg-slate-50/70 px-3.5 py-3 text-xs leading-relaxed text-slate-500">
              This transaction did not change the account balance. Use the account page to update the
              balance when funds are posted.
            </p>
            <Link
              to={`/accounts/${transaction.account_id}`}
              className={buttonClasses('secondary', 'sm', 'mt-4 w-full')}
            >
              View account &amp; history
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
