import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, ShieldAlert } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import { FilterSelect } from '../../components/ui/Form';
import SearchInput from '../../components/ui/SearchInput';
import { AlertStatusBadge, RiskBadge } from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/DataState';
import { TableSkeleton, TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useListQuery } from '../../hooks/useListQuery';
import { useQueryFilters } from '../../hooks/useQueryFilters';
import { useSearchField } from '../../hooks/useSearchField';
import { alertRef, formatDateTime, formatINR, transactionRef } from '../../utils/format';

const FILTER_DEFAULTS = { search: '', riskLevel: '', status: '', page: '1' };
const PAGE_SIZE = 10;
const STATUS_TABS = ['Pending', 'Under Review', 'Resolved', 'False Positive'];

export default function AlertListPage() {
  const { filters, setFilter, clearFilters, hasActiveFilters } = useQueryFilters(FILTER_DEFAULTS);
  const [searchValue, setSearchValue] = useSearchField(filters.search, (value) =>
    setFilter('search', value)
  );

  const { loading, error, data, reload } = useListQuery('/fraud-alerts', {
    search: filters.search,
    riskLevel: filters.riskLevel,
    status: filters.status,
    page: filters.page,
    limit: PAGE_SIZE,
  });

  const alerts = data?.data || [];
  const pagination = data?.pagination;
  const counts = data?.counts || {
    Pending: 0,
    'Under Review': 0,
    Resolved: 0,
    'False Positive': 0,
    total: 0,
  };

  function handleClear() {
    setSearchValue('');
    clearFilters();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fraud Alerts"
        description="Review transactions flagged by the automatic high-value rule and record investigation outcomes."
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={reload} loading={loading && Boolean(data)}>
            Refresh
          </Button>
        }
      />

      <Alert tone="warning" icon={ShieldAlert} title="An alert is an indicator for review — not confirmation of fraud.">
        Alerts are generated automatically inside MySQL by the trigger{' '}
        <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono text-[11px]">
          trg_high_value_alert
        </code>{' '}
        whenever a recorded transaction exceeds ₹50,000. Investigate each alert and update its status
        to keep the queue accurate.
      </Alert>

      <Card bodyClassName="">
        {/* Status tabs with live counts */}
        <div className="scrollbar-slim flex gap-1 overflow-x-auto border-b border-line px-3 pt-2 sm:px-5">
          {[{ label: 'All alerts', value: '', count: counts.total }].concat(
            STATUS_TABS.map((status) => ({ label: status, value: status, count: counts[status] }))
          ).map((tab) => {
            const active = filters.status === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter('status', tab.value)}
                className={`relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-ink' : 'text-slate-500 hover:text-ink'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold tabular-nums ${
                    active ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
                {active && (
                  <span
                    className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            placeholder="Search alert ID, transaction ID, customer or email…"
            className="w-full lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by risk level"
              value={filters.riskLevel}
              onChange={(value) => setFilter('riskLevel', value)}
            >
              <option value="">All risk levels</option>
              <option value="HIGH">HIGH risk</option>
              <option value="NORMAL">NORMAL risk</option>
            </FilterSelect>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear filters
              </Button>
            )}
          </div>
          {pagination && (
            <p className="text-xs text-slate-500 lg:ml-auto">
              <span className="font-semibold text-ink">{pagination.total}</span> alert
              {pagination.total === 1 ? '' : 's'} in this view
              {hasActiveFilters ? ' (filtered)' : ''}
            </p>
          )}
        </div>

        {loading && !data ? (
          <div className="border-t border-line">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : error && !data ? (
          <div className="border-t border-line">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : alerts.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={ShieldAlert}
              title={hasActiveFilters ? 'No fraud alerts match these filters' : 'No fraud alerts'}
              description={
                hasActiveFilters
                  ? 'Try a different search term, risk level or status tab.'
                  : 'Alerts appear here automatically when a transaction over ₹50,000 is recorded.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleClear}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className={`border-t border-line transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <Table>
              <THead>
                <tr>
                  <TH>Alert</TH>
                  <TH>Customer &amp; transaction</TH>
                  <TH className="text-right">Amount</TH>
                  <TH>Risk</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Action</TH>
                </tr>
              </THead>
              <TBody>
                {alerts.map((alert) => (
                  <tr key={alert.alert_id} className="transition-colors hover:bg-slate-50/70">
                    <TD>
                      <Link
                        to={`/fraud-alerts/${alert.alert_id}`}
                        className="font-semibold text-accent-dark hover:underline"
                      >
                        {alertRef(alert.alert_id)}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">{alert.fraud_type}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateTime(alert.transaction_date)}
                      </p>
                    </TD>
                    <TD>
                      <Link
                        to={`/customers/${alert.customer_id}`}
                        className="font-medium text-ink hover:text-accent-dark hover:underline"
                      >
                        {alert.customer_name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <Link
                          to={`/transactions/${alert.transaction_id}`}
                          className="hover:text-accent-dark hover:underline"
                        >
                          {transactionRef(alert.transaction_id)}
                        </Link>{' '}
                        · {alert.transaction_type} · {alert.transaction_status}
                      </p>
                    </TD>
                    <TD className="text-right font-semibold text-ink tabular-nums">
                      {formatINR(alert.amount)}
                    </TD>
                    <TD>
                      <RiskBadge level={alert.risk_level} />
                    </TD>
                    <TD>
                      <AlertStatusBadge status={alert.alert_status} />
                    </TD>
                    <TD>
                      <div className="flex justify-end">
                        <Link
                          to={`/fraud-alerts/${alert.alert_id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink shadow-sm transition-colors hover:bg-slate-50"
                        >
                          Review
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </TD>
                  </tr>
                ))}
              </TBody>
            </Table>
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilter('page', String(page))}
              itemLabel="alerts"
            />
          </div>
        )}
      </Card>
    </div>
  );
}
