import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  CalendarDays,
  Eye,
  Landmark,
  Mail,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  UserRound,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import { AccountTypeBadge, RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useResource } from '../../hooks/useResource';
import {
  accountRef,
  customerRef,
  formatDate,
  formatDateTime,
  formatINR,
  transactionRef,
} from '../../utils/format';

export default function AccountDetailPage() {
  const { id } = useParams();
  const { loading, error, status, data, reload } = useResource(`/accounts/${id}`);
  const account = data?.account;

  if (loading && !account) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/accounts" backLabel="Back to accounts" title="Account details" />
        <Card>
          <LoadingBlock label="Loading account…" />
        </Card>
      </div>
    );
  }

  if (error && !account) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/accounts" backLabel="Back to accounts" title="Account details" />
        <Card>
          {status === 404 ? (
            <EmptyState
              icon={Landmark}
              title="Account not found"
              description="This bank account does not exist."
              action={
                <Link to="/accounts" className={buttonClasses('primary', 'sm')}>
                  Back to accounts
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

  const transactions = account.transactions || [];
  const alertCount = Number(account.alert_count) || 0;
  const latest = transactions[0];

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/accounts"
        backLabel="Back to accounts"
        title={`Account ${accountRef(account.account_id)}`}
        description={
          <>
            {account.customer_name} · {account.account_type} account · opened{' '}
            {formatDate(account.opening_date)}
          </>
        }
        actions={
          <>
            <Link to={`/accounts/${account.account_id}/edit`} className={buttonClasses('secondary', 'md')}>
              <Pencil size={15} aria-hidden="true" />
              Edit Account
            </Link>
            <Link
              to={`/transactions/new?accountId=${account.account_id}`}
              className={buttonClasses('primary', 'md')}
            >
              <Plus size={16} aria-hidden="true" />
              Record Transaction
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Current balance"
          value={formatINR(account.balance)}
          icon={Wallet}
          tone="success"
          hint="As recorded on the account"
        />
        <StatCard
          label="Account type"
          value={account.account_type}
          icon={Landmark}
          tone="navy"
          hint={`Opened ${formatDate(account.opening_date)}`}
        />
        <StatCard
          label="Transactions"
          value={account.transaction_count}
          icon={ArrowLeftRight}
          tone="accent"
          hint={latest ? `Latest ${formatDateTime(latest.transaction_date)}` : 'No activity yet'}
        />
        <StatCard
          label="Linked alerts"
          value={alertCount}
          icon={ShieldAlert}
          tone={alertCount > 0 ? 'danger' : 'default'}
          hint={
            alertCount > 0
              ? 'High-value transactions flagged'
              : 'No high-value transactions on this account'
          }
          to={alertCount > 0 ? '/fraud-alerts' : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          className="min-w-0 xl:col-span-2"
          title="Transaction history"
          subtitle="Newest first · retrieved through the MySQL stored procedure account_history()"
          bodyClassName=""
          headerClassName="pb-4"
        >
          {transactions.length === 0 ? (
            <div className="border-t border-line">
              <EmptyState
                icon={ArrowLeftRight}
                title="No transactions on this account"
                description="Record a deposit, withdrawal, transfer or payment to see it appear here."
                action={
                  <Link
                    to={`/transactions/new?accountId=${account.account_id}`}
                    className={buttonClasses('primary', 'sm')}
                  >
                    <Plus size={15} aria-hidden="true" />
                    Record Transaction
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="border-t border-line">
              <Table>
                <THead>
                  <tr>
                    <TH>Transaction</TH>
                    <TH>Type</TH>
                    <TH className="text-right">Amount</TH>
                    <TH>Date</TH>
                    <TH>Status</TH>
                    <TH>Risk / Alert</TH>
                    <TH className="text-right">Actions</TH>
                  </tr>
                </THead>
                <TBody>
                  {transactions.map((tx) => (
                    <tr key={tx.transaction_id} className="transition-colors hover:bg-slate-50/70">
                      <TD>
                        <Link
                          to={`/transactions/${tx.transaction_id}`}
                          className="font-semibold text-accent-dark hover:underline"
                        >
                          {transactionRef(tx.transaction_id)}
                        </Link>
                      </TD>
                      <TD>
                        <TransactionTypeBadge type={tx.transaction_type} />
                      </TD>
                      <TD className="text-right font-semibold text-ink tabular-nums">
                        {formatINR(tx.amount)}
                      </TD>
                      <TD className="text-slate-500">{formatDateTime(tx.transaction_date)}</TD>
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
                              title={`${tx.fraud_alert.alert_status} · ${tx.fraud_alert.fraud_type}`}
                            >
                              Alert
                            </Link>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Not flagged</span>
                        )}
                      </TD>
                      <TD>
                        <div className="flex items-center justify-end">
                          <Link
                            to={`/transactions/${tx.transaction_id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
                            aria-label={`View transaction ${transactionRef(tx.transaction_id)}`}
                            title="View transaction"
                          >
                            <Eye size={16} />
                          </Link>
                        </div>
                      </TD>
                    </tr>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Account details">
            <dl className="space-y-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Account number</dt>
                <dd className="font-mono text-[13px] font-semibold text-ink">
                  {accountRef(account.account_id)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Account type</dt>
                <dd>
                  <AccountTypeBadge type={account.account_type} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Balance</dt>
                <dd className="font-semibold text-ink tabular-nums">{formatINR(account.balance)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <CalendarDays size={14} aria-hidden="true" />
                  Opening date
                </dt>
                <dd className="font-medium text-ink">{formatDate(account.opening_date)}</dd>
              </div>
            </dl>
            <div className="mt-4 rounded-lg border border-line bg-slate-50/70 px-3.5 py-3 text-xs leading-relaxed text-slate-500">
              Recording a transaction does not change this balance automatically. Update the balance
              from <Link to={`/accounts/${account.account_id}/edit`} className="font-semibold text-accent-dark hover:underline">Edit Account</Link> when funds are posted.
            </div>
          </Card>

          <Card title="Account holder">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                <UserRound size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Link
                  to={`/customers/${account.customer_id}`}
                  className="font-semibold text-ink hover:text-accent-dark hover:underline"
                >
                  {account.customer_name}
                </Link>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {customerRef(account.customer_id)}
                </p>
              </div>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Email</dt>
                  <dd className="break-all text-slate-600">{account.customer_email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="sr-only">Phone</dt>
                  <dd className="text-slate-600">{account.customer_phone}</dd>
                </div>
              </div>
            </dl>
            <Link
              to={`/customers/${account.customer_id}`}
              className={buttonClasses('secondary', 'sm', 'mt-4 w-full')}
            >
              View customer profile
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
