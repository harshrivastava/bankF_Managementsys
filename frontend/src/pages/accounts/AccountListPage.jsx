import { Link } from 'react-router-dom';
import { Eye, Landmark, Pencil, Plus } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FilterSelect } from '../../components/ui/Form';
import SearchInput from '../../components/ui/SearchInput';
import { AccountTypeBadge } from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/DataState';
import { TableSkeleton, TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useListQuery } from '../../hooks/useListQuery';
import { useQueryFilters } from '../../hooks/useQueryFilters';
import { useSearchField } from '../../hooks/useSearchField';
import { accountRef, formatDate, formatINR } from '../../utils/format';

const FILTER_DEFAULTS = { search: '', accountType: '', page: '1' };
const PAGE_SIZE = 10;

export default function AccountListPage() {
  const { filters, setFilter, clearFilters, hasActiveFilters } = useQueryFilters(FILTER_DEFAULTS);
  const [searchValue, setSearchValue] = useSearchField(filters.search, (value) =>
    setFilter('search', value)
  );

  const { loading, error, data, reload } = useListQuery('/accounts', {
    search: filters.search,
    accountType: filters.accountType,
    page: filters.page,
    limit: PAGE_SIZE,
  });

  const accounts = data?.data || [];
  const pagination = data?.pagination;

  function handleClear() {
    setSearchValue('');
    clearFilters();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts"
        description="Savings and current accounts held by customers, with live balances and transaction counts."
        actions={
          <Link to="/accounts/new" className={buttonClasses('primary', 'md')}>
            <Plus size={16} aria-hidden="true" />
            Open Account
          </Link>
        }
      />

      <Card bodyClassName="">
        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            placeholder="Search account no., customer, email or phone…"
            className="w-full lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by account type"
              value={filters.accountType}
              onChange={(value) => setFilter('accountType', value)}
            >
              <option value="">All account types</option>
              <option value="Savings">Savings</option>
              <option value="Current">Current</option>
            </FilterSelect>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear filters
              </Button>
            )}
          </div>
          {pagination && (
            <p className="text-xs text-slate-500 lg:ml-auto">
              <span className="font-semibold text-ink">{pagination.total}</span> account
              {pagination.total === 1 ? '' : 's'} found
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
        ) : accounts.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={Landmark}
              title={hasActiveFilters ? 'No accounts match your filters' : 'No accounts yet'}
              description={
                hasActiveFilters
                  ? 'Try a different search term or clear the filters to see all accounts.'
                  : 'Open the first account for a customer to start recording transactions.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleClear}>
                    Clear filters
                  </Button>
                ) : (
                  <Link to="/accounts/new" className={buttonClasses('primary', 'sm')}>
                    <Plus size={15} aria-hidden="true" />
                    Open Account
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
                  <TH>Account</TH>
                  <TH>Type</TH>
                  <TH>Customer</TH>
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
                    <TD>
                      <Link
                        to={`/customers/${account.customer_id}`}
                        className="font-medium text-ink hover:text-accent-dark hover:underline"
                      >
                        {account.customer_name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">{account.customer_email}</p>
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
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilter('page', String(page))}
              itemLabel="accounts"
            />
          </div>
        )}
      </Card>
    </div>
  );
}
