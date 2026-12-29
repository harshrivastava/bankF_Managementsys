import { Link } from 'react-router-dom';
import { Eye, Pencil, Plus, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button, { buttonClasses } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FilterSelect } from '../../components/ui/Form';
import SearchInput from '../../components/ui/SearchInput';
import Avatar from '../../components/ui/Avatar';
import Pagination from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/DataState';
import { TableSkeleton, TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useListQuery } from '../../hooks/useListQuery';
import { useQueryFilters } from '../../hooks/useQueryFilters';
import { useSearchField } from '../../hooks/useSearchField';
import { formatINR, customerRef } from '../../utils/format';

const FILTER_DEFAULTS = { search: '', accountType: '', page: '1' };
const PAGE_SIZE = 10;

export default function CustomerListPage() {
  const { filters, setFilter, clearFilters, hasActiveFilters } = useQueryFilters(FILTER_DEFAULTS);
  const [searchValue, setSearchValue] = useSearchField(filters.search, (value) =>
    setFilter('search', value)
  );

  const params = {
    search: filters.search,
    accountType: filters.accountType,
    page: filters.page,
    limit: PAGE_SIZE,
  };
  const { loading, error, data, reload } = useListQuery('/customers', params);

  const customers = data?.data || [];
  const pagination = data?.pagination;

  function handleClear() {
    setSearchValue('');
    clearFilters();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Bank customers and the accounts linked to them. Search by name, email or phone number."
        actions={
          <Link to="/customers/new" className={buttonClasses('primary', 'md')}>
            <Plus size={16} aria-hidden="true" />
            New Customer
          </Link>
        }
      />

      <Card bodyClassName="">
        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            placeholder="Search name, email or phone…"
            className="w-full lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by account type"
              value={filters.accountType}
              onChange={(value) => setFilter('accountType', value)}
            >
              <option value="">All account types</option>
              <option value="Savings">Has Savings account</option>
              <option value="Current">Has Current account</option>
            </FilterSelect>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear filters
              </Button>
            )}
          </div>
          {pagination && (
            <p className="text-xs text-slate-500 lg:ml-auto">
              <span className="font-semibold text-ink">{pagination.total}</span> customer
              {pagination.total === 1 ? '' : 's'} found
            </p>
          )}
        </div>

        {loading && !data ? (
          <div className="border-t border-line">
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : error && !data ? (
          <div className="border-t border-line">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : customers.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={Users}
              title={hasActiveFilters ? 'No customers match your filters' : 'No customers yet'}
              description={
                hasActiveFilters
                  ? 'Try a different search term or clear the filters to see all customers.'
                  : 'Create your first customer to start opening accounts and recording transactions.'
              }
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleClear}>
                    Clear filters
                  </Button>
                ) : (
                  <Link to="/customers/new" className={buttonClasses('primary', 'sm')}>
                    <Plus size={15} aria-hidden="true" />
                    New Customer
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
                  <TH>Customer</TH>
                  <TH>Phone</TH>
                  <TH className="text-right">Accounts</TH>
                  <TH className="text-right">Total balance</TH>
                  <TH className="text-right">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {customers.map((customer) => (
                  <tr key={customer.customer_id} className="transition-colors hover:bg-slate-50/70">
                    <TD>
                      <div className="flex items-center gap-3">
                        <Avatar name={customer.full_name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/customers/${customer.customer_id}`}
                            className="block truncate font-semibold text-ink hover:text-accent-dark hover:underline"
                          >
                            {customer.full_name}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {customerRef(customer.customer_id)} · {customer.email}
                          </p>
                        </div>
                      </div>
                    </TD>
                    <TD className="text-slate-600">{customer.phone}</TD>
                    <TD className="text-right text-slate-600 tabular-nums">
                      {customer.account_count}
                    </TD>
                    <TD className="text-right font-semibold text-ink tabular-nums">
                      {formatINR(customer.total_balance)}
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/customers/${customer.customer_id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
                          aria-label={`View ${customer.full_name}`}
                          title="View customer"
                        >
                          <Eye size={16} />
                        </Link>
                        <Link
                          to={`/customers/${customer.customer_id}/edit`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
                          aria-label={`Edit ${customer.full_name}`}
                          title="Edit customer"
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
              itemLabel="customers"
            />
          </div>
        )}
      </Card>
    </div>
  );
}
