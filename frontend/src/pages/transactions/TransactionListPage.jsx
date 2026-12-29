import { Link } from 'react-router-dom';
import { ArrowLeftRight, Eye, Plus } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FilterSelect, Input } from '../../components/ui/Form';
import SearchInput from '../../components/ui/SearchInput';
import { RiskBadge, TransactionStatusBadge, TransactionTypeBadge } from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/DataState';
import { TableSkeleton, TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useListQuery } from '../../hooks/useListQuery';
import { useQueryFilters } from '../../hooks/useQueryFilters';
import { useSearchField } from '../../hooks/useSearchField';
import { accountRef, alertRef, formatDateTime, formatINR, transactionRef } from '../../utils/format';

const FILTER_DEFAULTS = {
  search: '',
  type: '',
  status: '',
  riskLevel: '',
  startDate: '',
  endDate: '',
  accountId: '',
  page: '1',
};
const PAGE_SIZE = 10;

export default function TransactionListPage() {
  const { filters, setFilter, clearFilters, hasActiveFilters } = useQueryFilters(FILTER_DEFAULTS);
  const [searchValue, setSearchValue] = useSearchField(filters.search, (value) =>
    setFilter('search', value)
  );

  const { loading, error, data, reload } = useListQuery('/transactions', {
    search: filters.search,
    type: filters.type,
    status: filters.status,
    riskLevel: filters.riskLevel,
    startDate: filters.startDate,
    endDate: filters.endDate,
    accountId: filters.accountId,
    page: filters.page,
    limit: PAGE_SIZE,
  });

  const transactions = data?.data || [];
  const pagination = data?.pagination;

  function handleClear() {
    setSearchValue('');
    clearFilters();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Every deposit, withdrawal, transfer and payment recorded in the bank, with the fraud risk classified by the database."
        actions={
          <Link to="/transactions/new" className={buttonClasses('primary', 'md')}>
            <Plus size={16} aria-hidden="true" />
            Record Transaction
          </Link>
        }
      />

      <Card bodyClassName="">
        <div className="space-y-3 px-5 py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <SearchInput
              value={searchValue}
              onChange={setSearchValue}
              placeholder="Search TXN ID, ACC ID, customer or email…"
              className="w-full lg:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect
                label="Filter by transaction type"
                value={filters.type}
                onChange={(value) => setFilter('type', value)}
              >
                <option value="">All types</option>
                <option value="Deposit">Deposit</option>
                <option value="Withdrawal">Withdrawal</option>
                <option value="Transfer">Transfer</option>
                <option value="Payment">Payment</option>
              </FilterSelect>
              <FilterSelect
                label="Filter by status"
                value={filters.status}
                onChange={(value) => setFilter('status', value)}
              >
                <option value="">All statuses</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </FilterSelect>
              <FilterSelect
                label="Filter by risk level"
                value={filters.riskLevel}
                onChange={(value) => setFilter('riskLevel', value)}
              >
                <option value="">All risk levels</option>
                <option value="HIGH">High risk</option>
                <option value="NORMAL">Normal risk</option>
              </FilterSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-2">
              <label htmlFor="tx-start-date" className="text-xs font-medium text-slate-500">
                From
              </label>
              <Input
                id="tx-start-date"
                type="date"
                value={filters.startDate}
                onChange={(event) => setFilter('startDate', event.target.value)}
                className="w-[150px]"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="tx-end-date" className="text-xs font-medium text-slate-500">
                To
              </label>
              <Input
                id="tx-end-date"
                type="date"
                value={filters.endDate}
                onChange={(event) => setFilter('endDate', event.target.value)}
                className="w-[150px]"
              />
            </div>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear filters
              </Button>
            )}
            {pagination && (
              <p className="text-xs text-slate-500 sm:ml-auto">
                <span className="font-semibold text-ink">{pagination.total}</span> transaction
                {pagination.total === 1 ? '' : 's'} found
              </p>
            )}
          </div>

          {filters.accountId && (
            <p className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-2 text-[13px] text-slate-600">
              Showing transactions for account{' '}
              <Link
                to={`/accounts/${filters.accountId}`}
                className="font-semibold text-accent-dark hover:underline"
              >
                {accountRef(filters.accountId)}
              </Link>
              <button
                type="button"
                onClick={() => setFilter('accountId', '')}
                className="font-semibold text-accent-dark hover:underline"
              >
                Show all accounts
              </button>
            </p>
          )}
        </div>

        {loading && !data ? (
          <div className="border-t border-line">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : error && !data ? (
          <div className="border-t border-line">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : transactions.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={ArrowLeftRight}
              title={hasActiveFilters ? 'No transactions match your filters' : 'No transactions yet'}
              description={
                hasActiveFilters
                  ? 'Try adjusting the search, type, risk level or date range.'
                  : 'Record the first transaction. Amounts above ₹50,000 automatically generate a fraud alert.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleClear}>
                    Clear filters
                  </Button>
                ) : (
                  <Link to="/transactions/new" className={buttonClasses('primary', 'sm')}>
                    <Plus size={15} aria-hidden="true" />
                    Record Transaction
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <div className={`border-t border-line transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <Table>
              <THead>
                <tr>
                  <TH>Transaction</TH>
                  <TH>Customer</TH>
                  <TH>Account</TH>
                  <TH>Type</TH>
                  <TH className="text-right">Amount</TH>
                  <TH>Risk</TH>
                  <TH className="text-right">
                    <span className="sr-only">Actions</span>
                  </TH>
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
                      <p className="mt-0.5 text-xs break-all text-slate-500">{tx.customer_email}</p>
                    </TD>
                    <TD>
                      <Link
                        to={`/accounts/${tx.account_id}`}
                        className="text-slate-600 hover:text-accent-dark hover:underline"
                      >
                        {accountRef(tx.account_id)}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">{tx.account_type}</p>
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
                      {tx.fraud_alert && (
                        <p className="mt-1">
                          <Link
                            to={`/fraud-alerts/${tx.fraud_alert.alert_id}`}
                            className="text-xs font-semibold text-accent-dark hover:underline"
                            title={`Open alert ${alertRef(tx.fraud_alert.alert_id)}`}
                          >
                            {alertRef(tx.fraud_alert.alert_id)}
                          </Link>
                        </p>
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
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilter('page', String(page))}
              itemLabel="transactions"
            />
          </div>
        )}
      </Card>
    </div>
  );
}
