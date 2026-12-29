import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeftRight,
  ArrowRight,
  Clock,
  Landmark,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import Alert from '../components/ui/Alert';
import Button, { buttonClasses } from '../components/ui/Button';
import { AlertStatusBadge, RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../components/ui/Badge';
import { EmptyState, ErrorState } from '../components/ui/DataState';
import { TD, TH, TBody, THead, Table } from '../components/ui/Table';
import { dashboardApi } from '../services';
import { getErrorMessage } from '../utils/errors';
import {
  alertRef,
  formatCompactINR,
  formatDate,
  formatDateTime,
  formatINR,
  formatNumber,
  formatShortDate,
  transactionRef,
} from '../utils/format';

const ALERT_COLORS = {
  Pending: '#F59E0B',
  'Under Review': '#3B82F6',
  Resolved: '#16A34A',
  'False Positive': '#94A3B8',
};

const TYPE_COLORS = {
  Deposit: '#16A34A',
  Withdrawal: '#DC2626',
  Transfer: '#3B82F6',
  Payment: '#7C3AED',
};

function share(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function ActivityTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 shadow-pop">
      <p className="text-xs font-semibold text-ink">{formatDate(point.date)}</p>
      <p className="mt-1 text-xs text-slate-600">
        {formatNumber(point.count)} transaction{point.count === 1 ? '' : 's'}
      </p>
      <p className="text-xs text-slate-500">{formatINR(point.amount)} total value</p>
    </div>
  );
}

function DonutTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 shadow-pop">
      <p className="text-xs font-semibold text-ink">{item.status}</p>
      <p className="mt-0.5 text-xs text-slate-600">
        {formatNumber(item.count)} alert{item.count === 1 ? '' : 's'}
      </p>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="flex h-[270px] animate-pulse items-end gap-3 px-2 pb-2" aria-hidden="true">
      {[35, 55, 30, 70, 45, 85, 60, 40, 75, 50, 65, 30, 80, 58].map((height, index) => (
        <div key={index} className="flex-1 rounded-t bg-slate-100" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [state, setState] = useState({ loading: true, error: '', stats: null, transactions: [], alerts: [] });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: '' }));

    Promise.all([dashboardApi.stats(), dashboardApi.recentTransactions(6), dashboardApi.recentAlerts(5)])
      .then(([statsRes, txRes, alertRes]) => {
        if (cancelled) return;
        setState({
          loading: false,
          error: '',
          stats: statsRes.data,
          transactions: txRes.data.data,
          alerts: alertRes.data.data,
        });
      })
      .catch((error) => {
        if (!cancelled) {
          setState((previous) => ({ ...previous, loading: false, error: getErrorMessage(error) }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  const { loading, error, stats, transactions, alerts } = state;
  const firstLoad = loading && !stats;

  const totals = stats?.totals;
  const charts = stats?.charts;

  const activity = (charts?.transaction_activity || []).map((day) => ({
    ...day,
    label: formatShortDate(day.date),
  }));
  const activityTotal = activity.reduce((sum, day) => sum + Number(day.count), 0);
  const activityAmount = activity.reduce((sum, day) => sum + Number(day.amount), 0);

  const alertDistribution = (charts?.alert_distribution || []).map((item) => ({
    ...item,
    count: Number(item.count),
  }));
  const alertDistributionTotal = alertDistribution.reduce((sum, item) => sum + item.count, 0);
  const hasAlerts = alertDistributionTotal > 0;

  const typeMix = (charts?.transaction_types || []).map((item) => ({ ...item, count: Number(item.count) }));
  const typeMixTotal = typeMix.reduce((sum, item) => sum + item.count, 0);

  const riskSummary = (charts?.risk_summary || []).map((item) => ({ ...item, count: Number(item.count) }));
  const riskTotal = riskSummary.reduce((sum, item) => sum + item.count, 0);
  const highRisk = riskSummary.find((item) => item.level === 'HIGH') || { count: 0, amount: 0 };
  const normalRisk = riskSummary.find((item) => item.level === 'NORMAL') || { count: 0, amount: 0 };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="A live overview of customers, accounts, transactions and fraud alerts, calculated directly from the database."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={refresh} loading={loading && Boolean(stats)}>
              Refresh
            </Button>
            <Link to="/transactions/new" className={buttonClasses('primary', 'md')}>
              <Plus size={16} aria-hidden="true" />
              Record Transaction
            </Link>
          </>
        }
      />

      {error && !stats ? (
        <Card>
          <ErrorState title="Unable to load the dashboard" message={error} onRetry={refresh} />
        </Card>
      ) : firstLoad ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-[118px] animate-pulse rounded-xl border border-line bg-white p-5">
                <div className="h-3.5 w-20 rounded bg-slate-200/80" />
                <div className="mt-4 h-7 w-16 rounded bg-slate-200/80" />
                <div className="mt-3 h-3 w-24 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="min-w-0 xl:col-span-2" title="Transaction activity" subtitle="Loading…">
              <ChartSkeleton />
            </Card>
            <Card title="Alert distribution" subtitle="Loading…">
              <ChartSkeleton />
            </Card>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <Alert tone="danger" title="Some live data could not be refreshed">
              {error}
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Customers"
              value={formatNumber(totals.customers)}
              icon={Users}
              tone="accent"
              hint="Registered bank customers"
              to="/customers"
            />
            <StatCard
              label="Accounts"
              value={formatNumber(totals.accounts)}
              icon={Landmark}
              tone="navy"
              hint={`${formatNumber(totals.savings_accounts)} Savings · ${formatNumber(totals.current_accounts)} Current`}
              to="/accounts"
            />
            <StatCard
              label="Transactions"
              value={formatNumber(totals.transactions)}
              icon={ArrowLeftRight}
              tone="default"
              hint={`${formatNumber(totals.transactions_today)} recorded today`}
              to="/transactions"
            />
            <StatCard
              label="Fraud Alerts"
              value={formatNumber(totals.fraud_alerts)}
              icon={ShieldAlert}
              tone="danger"
              hint={`${formatNumber(totals.high_risk_transactions)} high-risk transactions`}
              to="/fraud-alerts"
            />
            <StatCard
              label="Pending Alerts"
              value={formatNumber(totals.pending_alerts)}
              icon={Clock}
              tone="warning"
              hint="Awaiting first review"
              to="/fraud-alerts?status=Pending"
            />
            <StatCard
              label="Total Balance"
              value={formatCompactINR(totals.total_balance)}
              icon={Wallet}
              tone="success"
              hint={`${formatCompactINR(totals.total_transaction_amount)} transacted overall`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card
              className="min-w-0 xl:col-span-2"
              title="Transaction activity"
              subtitle="Daily transaction count over the last 14 days"
              action={
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-dark hover:underline"
                >
                  View all
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            >
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activity} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E9EDF3" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: '#667085' }}
                      minTickGap={18}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: '#667085' }}
                      width={44}
                    />
                    <Tooltip content={<ActivityTooltip />} cursor={{ stroke: '#CBD5E1', strokeDasharray: '4 4' }} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#3B82F6"
                      strokeWidth={2.2}
                      fill="url(#activityFill)"
                      activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-3.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                  Transactions per day
                </span>
                <span>
                  <span className="font-semibold text-ink">{formatNumber(activityTotal)}</span>{' '}
                  transactions in 14 days
                </span>
                <span>
                  Total value{' '}
                  <span className="font-semibold text-ink">{formatINR(activityAmount, { decimals: false })}</span>
                </span>
              </div>
            </Card>

            <Card title="Alert distribution" subtitle="Fraud alerts by review status">
              {hasAlerts ? (
                <>
                  <div className="relative mx-auto h-[190px] w-full max-w-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={alertDistribution}
                          dataKey="count"
                          nameKey="status"
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={84}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {alertDistribution.map((item) => (
                            <Cell key={item.status} fill={ALERT_COLORS[item.status] || '#94A3B8'} />
                          ))}
                        </Pie>
                        <Tooltip content={<DonutTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl leading-8 font-semibold text-ink tabular-nums">
                        {formatNumber(alertDistributionTotal)}
                      </span>
                      <span className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                        Total alerts
                      </span>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-2.5">
                    {alertDistribution.map((item) => (
                      <li key={item.status} className="flex items-center gap-2.5 text-sm">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: ALERT_COLORS[item.status] || '#94A3B8' }}
                          aria-hidden="true"
                        />
                        <span className="flex-1 text-slate-600">{item.status}</span>
                        <span className="font-semibold text-ink tabular-nums">{formatNumber(item.count)}</span>
                        <span className="w-10 text-right text-xs text-slate-400 tabular-nums">
                          {share(item.count, alertDistributionTotal)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/fraud-alerts?status=Pending"
                    className="mt-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-medium text-amber-900 transition-colors hover:bg-amber-100/70"
                  >
                    <span>
                      {formatNumber(totals.pending_alerts)} pending alert
                      {totals.pending_alerts === 1 ? '' : 's'} need review
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <EmptyState
                  icon={ShieldCheck}
                  title="No fraud alerts"
                  description="No transactions have crossed the high-value threshold yet."
                />
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card
              className="min-w-0 xl:col-span-2"
              title="Recent transactions"
              subtitle="The latest activity recorded across all accounts"
              action={
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-dark hover:underline"
                >
                  View all
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
              bodyClassName=""
              headerClassName="pb-4"
            >
              {transactions.length === 0 ? (
                <EmptyState
                  icon={ArrowLeftRight}
                  title="No transactions yet"
                  description="Recorded transactions will appear here."
                  action={
                    <Link to="/transactions/new" className={buttonClasses('primary', 'sm')}>
                      <Plus size={15} aria-hidden="true" />
                      Record Transaction
                    </Link>
                  }
                />
              ) : (
                <div className="border-t border-line">
                  <Table>
                    <THead>
                      <tr>
                        <TH>Transaction</TH>
                        <TH>Customer</TH>
                        <TH>Type</TH>
                        <TH className="text-right">Amount</TH>
                        <TH>Risk</TH>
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
                            <p className="mt-0.5 text-xs whitespace-nowrap text-slate-500">
                              {formatDateTime(tx.transaction_date)}
                            </p>
                          </TD>
                          <TD>
                            <Link
                              to={`/customers/${tx.customer_id}`}
                              className="font-medium text-ink hover:text-accent-dark hover:underline"
                            >
                              {tx.customer_name}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              ACC-{String(tx.account_id).padStart(4, '0')}
                            </p>
                          </TD>
                          <TD>
                            <TransactionTypeBadge type={tx.transaction_type} />
                          </TD>
                          <TD className="text-right">
                            <p className="font-semibold text-ink tabular-nums">{formatINR(tx.amount)}</p>
                            <p className="mt-1 flex justify-end">
                              <TransactionStatusBadge status={tx.status} />
                            </p>
                          </TD>
                          <TD>
                            <RiskBadge level={tx.fraud_alert ? tx.fraud_alert.risk_level : 'NORMAL'} />
                          </TD>
                        </tr>
                      ))}
                    </TBody>
                  </Table>
                </div>
              )}
            </Card>

            <Card
              title="Recent fraud alerts"
              subtitle="Newest alerts generated by the database trigger"
              action={
                <Link
                  to="/fraud-alerts"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-dark hover:underline"
                >
                  View all
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            >
              {alerts.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="No alerts generated"
                  description="Alerts are created automatically when a transaction exceeds ₹50,000."
                />
              ) : (
                <ul className="-mx-1 divide-y divide-line">
                  {alerts.map((alert) => (
                    <li key={alert.alert_id}>
                      <Link
                        to={`/fraud-alerts/${alert.alert_id}`}
                        className="flex items-start gap-3 rounded-lg px-1 py-3 transition-colors hover:bg-slate-50"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-danger">
                          <ShieldAlert size={17} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-ink">{alert.customer_name}</p>
                            <p className="shrink-0 text-sm font-semibold text-ink tabular-nums">
                              {formatINR(alert.amount, { decimals: false })}
                            </p>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {alertRef(alert.alert_id)} · {alert.fraud_type}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <AlertStatusBadge status={alert.alert_status} />
                            <span className="text-[11px] text-slate-400">
                              {formatDateTime(alert.transaction_date)}
                            </span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Transaction mix" subtitle="Share of recorded transactions by type">
              {typeMixTotal === 0 ? (
                <p className="text-sm text-slate-500">No transactions recorded yet.</p>
              ) : (
                <ul className="space-y-4">
                  {typeMix.map((item) => {
                    const pct = share(item.count, typeMixTotal);
                    return (
                      <li key={item.type}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 font-medium text-ink">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: TYPE_COLORS[item.type] || '#94A3B8' }}
                              aria-hidden="true"
                            />
                            {item.type}
                          </span>
                          <span className="text-xs text-slate-500">
                            <span className="font-semibold text-ink tabular-nums">{formatNumber(item.count)}</span>{' '}
                            txn{item.count === 1 ? '' : 's'} ·{' '}
                            <span className="font-medium text-slate-600 tabular-nums">
                              {formatINR(item.amount, { decimals: false })}
                            </span>
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: TYPE_COLORS[item.type] || '#94A3B8',
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <Card
              title="Risk overview"
              subtitle="Transactions classified by the classify_risk() database function"
            >
              <div className="space-y-4">
                <div className="rounded-xl border border-red-100 bg-red-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <ShieldAlert size={16} className="text-danger" aria-hidden="true" />
                      HIGH risk
                      <span className="text-xs font-normal text-slate-500">(amount &gt; ₹50,000)</span>
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {share(highRisk.count, riskTotal)}% of transactions
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-2xl leading-8 font-semibold text-ink tabular-nums">
                      {formatNumber(highRisk.count)}
                    </span>
                    <span className="text-sm text-slate-500">
                      transactions worth{' '}
                      <span className="font-semibold text-ink">{formatINR(highRisk.amount, { decimals: false })}</span>
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-red-100">
                    <div
                      className="h-full rounded-full bg-danger"
                      style={{ width: `${share(highRisk.count, riskTotal)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <ShieldCheck size={16} className="text-success" aria-hidden="true" />
                      NORMAL
                      <span className="text-xs font-normal text-slate-500">(amount ≤ ₹50,000)</span>
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {share(normalRisk.count, riskTotal)}% of transactions
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-2xl leading-8 font-semibold text-ink tabular-nums">
                      {formatNumber(normalRisk.count)}
                    </span>
                    <span className="text-sm text-slate-500">
                      transactions worth{' '}
                      <span className="font-semibold text-ink">
                        {formatINR(normalRisk.amount, { decimals: false })}
                      </span>
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
                    <div
                      className="h-full rounded-full bg-success"
                      style={{ width: `${share(normalRisk.count, riskTotal)}%` }}
                    />
                  </div>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">
                Every transaction with an amount greater than ₹50,000 receives a HIGH risk
                classification and an automatic fraud alert from the MySQL trigger{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-600">
                  trg_high_value_alert
                </code>
                .
              </p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
