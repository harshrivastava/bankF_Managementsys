import { useState } from 'react';
import { RefreshCw, ShieldCheck, UserCheck, UserCog, UserX, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import Alert from '../../components/ui/Alert';
import StatCard from '../../components/ui/StatCard';
import Avatar from '../../components/ui/Avatar';
import { FilterSelect } from '../../components/ui/Form';
import SearchInput from '../../components/ui/SearchInput';
import { ActiveBadge, RoleBadge } from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/DataState';
import { TableSkeleton, TD, TH, TBody, THead, Table } from '../../components/ui/Table';
import { useListQuery } from '../../hooks/useListQuery';
import { useQueryFilters } from '../../hooks/useQueryFilters';
import { useSearchField } from '../../hooks/useSearchField';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usersApi } from '../../services';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

const FILTER_DEFAULTS = { search: '', role: '', status: '', page: '1' };
const PAGE_SIZE = 10;

const DIALOG_COPY = {
  deactivate: {
    title: 'Deactivate this user?',
    message:
      'They will be signed out immediately and will not be able to sign in again until an administrator reactivates the account. All of their existing sessions are revoked.',
    confirmLabel: 'Deactivate user',
    tone: 'danger',
  },
  activate: {
    title: 'Activate this user?',
    message:
      'They will be able to sign in again with their existing password. Sessions revoked earlier stay invalid until they sign in again.',
    confirmLabel: 'Activate user',
    tone: 'primary',
  },
  promote: {
    title: 'Grant administrator access?',
    message:
      'They will immediately gain access to User Management and every administrative action, including changing roles, deactivating users and deleting customers.',
    confirmLabel: 'Make administrator',
    tone: 'primary',
  },
  demote: {
    title: 'Remove administrator access?',
    message:
      'They will immediately lose access to User Management and other administrator-only actions. They keep access to the day-to-day banking modules as staff.',
    confirmLabel: 'Change to staff',
    tone: 'danger',
  },
};

export default function UserListPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const { filters, setFilter, clearFilters, hasActiveFilters } = useQueryFilters(FILTER_DEFAULTS);
  const [searchValue, setSearchValue] = useSearchField(filters.search, (value) =>
    setFilter('search', value)
  );

  const [dialog, setDialog] = useState({ open: false, kind: '', user: null });
  const [working, setWorking] = useState(false);

  const { loading, error, data, reload } = useListQuery('/users', {
    search: filters.search,
    role: filters.role,
    status: filters.status,
    page: filters.page,
    limit: PAGE_SIZE,
  });

  const users = data?.data || [];
  const pagination = data?.pagination;
  const summary = data?.summary || { total: 0, active: 0, inactive: 0, admins: 0, active_admins: 0 };

  function handleClear() {
    setSearchValue('');
    clearFilters();
  }

  function openStatusDialog(target) {
    const kind = target.is_active ? 'deactivate' : 'activate';
    setDialog({ open: true, kind, user: target });
  }

  function openRoleDialog(target) {
    const kind = target.role === 'ADMIN' ? 'demote' : 'promote';
    setDialog({ open: true, kind, user: target });
  }

  async function handleConfirm() {
    const { kind, user: target } = dialog;
    if (!target) return;
    setWorking(true);
    try {
      let response;
      if (kind === 'activate' || kind === 'deactivate') {
        response = await usersApi.updateStatus(target.user_id, kind === 'activate');
      } else {
        response = await usersApi.updateRole(target.user_id, kind === 'promote' ? 'ADMIN' : 'STAFF');
      }
      toast.success(response.data.message || 'User updated successfully.');
      setDialog({ open: false, kind: '', user: null });
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update the user.'));
      setDialog({ open: false, kind: '', user: null });
      reload();
    } finally {
      setWorking(false);
    }
  }

  const copy = dialog.kind ? DIALOG_COPY[dialog.kind] : null;
  const isSelf = (row) => row.user_id === currentUser?.user_id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Control who can access the console. New self-registered accounts always start as staff; only administrators can see this page."
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={reload} loading={loading && Boolean(data)}>
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Total users"
          value={summary.total}
          icon={Users}
          tone="accent"
          hint="All accounts in the console"
        />
        <StatCard
          label="Active users"
          value={summary.active}
          icon={UserCheck}
          tone="success"
          hint="Able to sign in right now"
        />
        <StatCard
          label="Inactive users"
          value={summary.inactive}
          icon={UserX}
          tone="default"
          hint="Deactivated; sessions revoked"
        />
        <StatCard
          label="Administrators"
          value={summary.admins}
          icon={ShieldCheck}
          tone="navy"
          hint={`${summary.active_admins} active admin${summary.active_admins === 1 ? '' : 's'}`}
        />
      </div>

      <Alert tone="info">
        You cannot change your own role or status, and the last active administrator can never be
        deactivated or demoted. These rules are enforced by the server, not just hidden in the
        interface.
      </Alert>

      <Card bodyClassName="">
        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            placeholder="Search by name or email…"
            className="w-full lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Filter by role"
              value={filters.role}
              onChange={(value) => setFilter('role', value)}
            >
              <option value="">All roles</option>
              <option value="ADMIN">Administrators</option>
              <option value="STAFF">Staff</option>
            </FilterSelect>
            <FilterSelect
              label="Filter by status"
              value={filters.status}
              onChange={(value) => setFilter('status', value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </FilterSelect>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear filters
              </Button>
            )}
          </div>
          {pagination && (
            <p className="text-xs text-slate-500 lg:ml-auto">
              <span className="font-semibold text-ink">{pagination.total}</span> user
              {pagination.total === 1 ? '' : 's'} found
            </p>
          )}
        </div>

        {loading && !data ? (
          <div className="border-t border-line">
            <TableSkeleton rows={5} cols={5} />
          </div>
        ) : error && !data ? (
          <div className="border-t border-line">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : users.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={Users}
              title={hasActiveFilters ? 'No users match your filters' : 'No users found'}
              description={
                hasActiveFilters
                  ? 'Try a different search term, role or status.'
                  : 'Staff accounts appear here as soon as people register.'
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
                  <TH>User</TH>
                  <TH>Role</TH>
                  <TH>Status</TH>
                  <TH>Joined</TH>
                  <TH className="text-right">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {users.map((row) => {
                  const self = isSelf(row);
                  return (
                    <tr key={row.user_id} className="transition-colors hover:bg-slate-50/70">
                      <TD>
                        <div className="flex items-center gap-3">
                          <Avatar name={row.full_name} size="sm" />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-semibold text-ink">
                              <span className="truncate">{row.full_name}</span>
                              {self && (
                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent-dark uppercase">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">{row.email}</p>
                          </div>
                        </div>
                      </TD>
                      <TD>
                        <RoleBadge role={row.role} />
                      </TD>
                      <TD>
                        <ActiveBadge active={row.is_active} />
                      </TD>
                      <TD className="text-slate-500">{formatDate(row.created_at)}</TD>
                      <TD>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={self || working}
                            title={
                              self
                                ? 'You cannot change your own role.'
                                : row.role === 'ADMIN'
                                  ? 'Remove administrator access'
                                  : 'Grant administrator access'
                            }
                            onClick={() => openRoleDialog(row)}
                          >
                            <UserCog size={15} aria-hidden="true" />
                            {row.role === 'ADMIN' ? 'Make Staff' : 'Make Admin'}
                          </Button>
                          <Button
                            variant={row.is_active ? 'danger-outline' : 'secondary'}
                            size="sm"
                            disabled={self || working}
                            title={
                              self
                                ? 'You cannot change your own account status.'
                                : row.is_active
                                  ? 'Deactivate this user'
                                  : 'Reactivate this user'
                            }
                            onClick={() => openStatusDialog(row)}
                          >
                            {row.is_active ? (
                              <>
                                <UserX size={15} aria-hidden="true" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck size={15} aria-hidden="true" />
                                Activate
                              </>
                            )}
                          </Button>
                        </div>
                      </TD>
                    </tr>
                  );
                })}
              </TBody>
            </Table>
            <Pagination
              pagination={pagination}
              onPageChange={(page) => setFilter('page', String(page))}
              itemLabel="users"
            />
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={dialog.open}
        onClose={() => (working ? undefined : setDialog({ open: false, kind: '', user: null }))}
        onConfirm={handleConfirm}
        loading={working}
        tone={copy?.tone || 'primary'}
        confirmLabel={copy?.confirmLabel || 'Confirm'}
        title={dialog.user ? `${copy?.title || 'Confirm change'} — ${dialog.user.full_name}` : copy?.title}
        message={copy?.message}
      />
    </div>
  );
}
