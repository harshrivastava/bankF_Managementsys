import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Eye,
  Landmark,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import Avatar from '../../components/ui/Avatar';
import StatCard from '../../components/ui/StatCard';
import { ConfirmDialog } from '../../components/ui/Modal';
import { AccountTypeBadge, RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/ui/DataState';
import { TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useResource } from '../../hooks/useResource';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { customersApi } from '../../services';
import { getErrorMessage } from '../../utils/errors';
import {
  accountRef,
  customerRef,
  formatDate,
  formatDateTime,
  formatINR,
  transactionRef,
} from '../../utils/format';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { loading, error, status, data, reload } = useResource(`/customers/${id}`);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const customer = data?.customer;

  async function handleDelete() {
    setDeleting(true);
    try {
      const { data: result } = await customersApi.remove(id);
      toast.success(result.message || 'Customer deleted successfully.');
      setConfirmOpen(false);
      navigate('/customers', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete the customer.'));
      setConfirmOpen(false);
      if (err.response?.status === 404) reload();
    } finally {
      setDeleting(false);
    }
  }

  if (loading && !customer) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/customers" backLabel="Back to customers" title="Customer details" />
        <Card>
          <LoadingBlock label="Loading customer…" />
        </Card>
      </div>
    );
  }

  if (error && !customer) {
    return (
      <div className="space-y-6">
        <PageHeader backTo="/customers" backLabel="Back to customers" title="Customer details" />
        <Card>
          {status === 404 ? (
            <EmptyState
              icon={Users}
              title="Customer not found"
              description="This customer record does not exist or may have been deleted."
              action={
                <Link to="/customers" className={buttonClasses('primary', 'sm')}>
                  Back to customers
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

  const accounts = customer.accounts || [];
  const recentTransactions = customer.recent_transactions || [];
  const stats = customer.stats || { account_count: 0, total_balance: 0, alert_count: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/customers"
        backLabel="Back to customers"
        title={customer.full_name}
        description={`Customer ${customerRef(customer.customer_id)} · ${stats.account_count} linked account${
          stats.account_count === 1 ? '' : 's'
        }`}
        actions={
          <>
            <Link to={`/customers/${customer.customer_id}/edit`} className={buttonClasses('secondary', 'md')}>
              <Pencil size={15} aria-hidden="true" />
              Edit
            </Link>
            {isAdmin && (
              <Button variant="danger-outline" icon={Trash2} onClick={() => setConfirmOpen(true)}>
                Delete
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2" title="Customer profile" subtitle="Contact information on record">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar name={customer.full_name} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-ink">{customer.full_name}</h2>
                <span className="rounded-md border border-line bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                  {customerRef(customer.customer_id)}
                </span>
              </div>
              <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Mail size={16} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">Email address</dt>
                    <dd className="mt-0.5 break-all font-medium text-ink">{customer.email}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone size={16} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">Phone number</dt>
                    <dd className="mt-0.5 font-medium text-ink">{customer.phone}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">Address</dt>
                    <dd className="mt-0.5 font-medium whitespace-pre-line text-ink">
                      {customer.address || <span className="font-normal text-slate-400">Not provided</span>}
                    </dd>
                  </div>
                </div>
              </dl>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-1">
          <StatCard
            label="Linked accounts"
            value={stats.account_count}
            icon={Landmark}
            tone="navy"
            hint={`${accounts.filter((a) => a.account_type === 'Savings').length} Savings · ${
              accounts.filter((a) => a.account_type === 'Current').length
            } Current`}
          />
          <StatCard
            label="Total balance"
            value={formatINR(stats.total_balance)}
            icon={Wallet}
            tone="success"
            hint="Combined across all accounts"
          />
          <StatCard
            label="Linked fraud alerts"
            value={stats.alert_count}
            icon={ShieldAlert}
            tone={stats.alert_count > 0 ? 'danger' : 'default'}
            hint={
              stats.alert_count > 0
                ? 'Review these alerts in Fraud Alerts'
                : 'No high-value transactions flagged'
            }
            to={stats.alert_count > 0 ? '/fraud-alerts' : undefined}
          />
        </div>
      </div>

      <Card
        title="Linked accounts"
        subtitle="Every bank account held by this customer"
        action={
          <Link
            to={`/accounts/new?customerId=${customer.customer_id}`}
            className={buttonClasses('secondary', 'sm')}
          >
            <Plus size={15} aria-hidden="true" />
            Open Account
          </Link>
        }
        bodyClassName=""
        headerClassName="pb-4"
      >
        {accounts.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={Landmark}
              title="No accounts yet"
              description="Open a Savings or Current account for this customer to start recording transactions."
              action={
                <Link
                  to={`/accounts/new?customerId=${customer.customer_id}`}
                  className={buttonClasses('primary', 'sm')}
                >
                  <Plus size={15} aria-hidden="true" />
                  Open Account
                </Link>
              }
            />
          </div>
        ) : (
          <div className="border-t border-line">
            <Table>
              <THead>
                <tr>
                  <TH>Account</TH>
                  <TH>Type</TH>
                  <TH className="text-right">Balance</TH>
                  <TH>Opened</TH>
                  <TH className="text-right">Transactions</TH>
                  <TH className="text-right">Alerts</TH>
                  <TH className="text-right">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {accounts.map((account) => (
                  <tr key={account.account_id} className="transition-colors hover:bg-slate-50/70">
                    <TD>
                      <Link
                        to={`/accounts/${account.account_id}`}
                        className="font-semibold text-accent-dark hover:underline"
                      >
                        {accountRef(account.account_id)}
                      </Link>
                    </TD>
                    <TD>
                      <AccountTypeBadge type={account.account_type} />
                    </TD>
                    <TD className="text-right font-semibold text-ink tabular-nums">
                      {formatINR(account.balance)}
                    </TD>
                    <TD className="text-slate-500">{formatDate(account.opening_date)}</TD>
                    <TD className="text-right text-slate-600 tabular-nums">{account.transaction_count}</TD>
                    <TD className="text-right tabular-nums">
                      {Number(account.alert_count) > 0 ? (
                        <span className="font-semibold text-danger">{account.alert_count}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/accounts/${account.account_id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
                          aria-label={`View account ${accountRef(account.account_id)}`}
                          title="View account"
                        >
                          <Eye size={16} />
                        </Link>
                        <Link
                          to={`/accounts/${account.account_id}/edit`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
                          aria-label={`Edit account ${accountRef(account.account_id)}`}
                          title="Edit account"
                        >
                          <Pencil size={15} />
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

      <Card
        title="Recent transactions"
        subtitle="The latest activity across this customer's accounts"
        action={
          <Link
            to={`/transactions?search=${encodeURIComponent(customer.email)}`}
            className="text-[13px] font-semibold text-accent-dark hover:underline"
          >
            View all
          </Link>
        }
        bodyClassName=""
        headerClassName="pb-4"
      >
        {recentTransactions.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={ArrowLeftRight}
              title="No transactions yet"
              description="Transactions recorded on this customer's accounts will appear here."
            />
          </div>
        ) : (
          <div className="border-t border-line">
            <Table>
              <THead>
                <tr>
                  <TH>Transaction</TH>
                  <TH>Account</TH>
                  <TH>Type</TH>
                  <TH className="text-right">Amount</TH>
                  <TH>Date</TH>
                  <TH>Risk</TH>
                  <TH>Status</TH>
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
                    </TD>
                    <TD>
                      <Link
                        to={`/accounts/${tx.account_id}`}
                        className="text-slate-600 hover:text-accent-dark hover:underline"
                      >
                        {accountRef(tx.account_id)}
                      </Link>
                    </TD>
                    <TD>
                      <TransactionTypeBadge type={tx.transaction_type} />
                    </TD>
                    <TD className="text-right font-semibold text-ink tabular-nums">{formatINR(tx.amount)}</TD>
                    <TD className="text-slate-500">{formatDateTime(tx.transaction_date)}</TD>
                    <TD>
                      <RiskBadge level={tx.fraud_alert ? tx.fraud_alert.risk_level : 'NORMAL'} />
                    </TD>
                    <TD>
                      <TransactionStatusBadge status={tx.status} />
                    </TD>
                  </tr>
                ))}
              </TBody>
            </Table>
          </div>
        )}
      </Card>

      {isAdmin && (
        <ConfirmDialog
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={handleDelete}
          loading={deleting}
          tone="danger"
          title={`Delete ${customer.full_name}?`}
          message="This permanently removes the customer from the bank's records. This action cannot be undone."
          confirmLabel={deleting ? 'Deleting…' : 'Delete customer'}
        >
          {accounts.length > 0 && (
            <Alert tone="warning" className="mt-3">
              This customer has {accounts.length} linked bank account{accounts.length === 1 ? '' : 's'}.
              Customers with accounts cannot be deleted — the request will be rejected to protect
              account and transaction history.
            </Alert>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
