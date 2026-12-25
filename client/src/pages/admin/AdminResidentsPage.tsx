import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Phone, Plus, Search, Users } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDate, formatFlat, getInitials } from '../../lib/format';
import { ApiResponse, User } from '../../types';

export function AdminResidentsPage() {
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [blockFilter, setBlockFilter] = useState('');
  const [search, setSearch] = useState('');

  // Add user modal
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'resident' | 'security'>('resident');
  const [block, setBlock] = useState('A');
  const [flatNo, setFlatNo] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (roleFilter) params.role = roleFilter;
      if (blockFilter) params.block = blockFilter;
      if (search.trim()) params.search = search.trim();

      const res = await api.get<ApiResponse<User[]>>('/users', { params });
      setUsers(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load directory'));
    } finally {
      setLoading(false);
    }
  }, [roleFilter, blockFilter, search, toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Name is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Valid email is required';
    if (password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (!/^[+\d][\d\s-]{7,19}$/.test(phone.trim())) errs.phone = 'Valid phone number is required';
    if (role === 'resident') {
      if (!block.trim()) errs.block = 'Block is required';
      if (!flatNo.trim()) errs.flatNo = 'Flat number is required';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/users', {
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        role,
        block: role === 'resident' ? block.trim().toUpperCase() : null,
        flat_no: role === 'resident' ? flatNo.trim().toUpperCase() : null,
      });
      toast.success(`${role === 'resident' ? 'Resident' : 'Security member'} added!`);
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setFlatNo('');
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Residents & Staff Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage registered residents, flat assignments, and security personnel.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, flat..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Roles</option>
            <option value="resident">Residents</option>
            <option value="security">Security</option>
            <option value="admin">Admins</option>
          </select>
          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Blocks</option>
            <option value="A">Block A</option>
            <option value="B">Block B</option>
            <option value="C">Block C</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : users.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No users found"
              description="Try changing your search or add a new resident or security member."
            />
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
                    {getInitials(u.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{u.name}</p>
                    <p className="truncate text-xs text-slate-500">{u.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      u.role === 'admin' ? 'primary' : u.role === 'security' ? 'warning' : 'success'
                    }
                  >
                    {u.role}
                  </Badge>
                  {u.role === 'resident' && (
                    <Badge variant="neutral">Flat {formatFlat(u.block, u.flat_no)}</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {u.phone}
                  </span>
                  <span>Joined {formatDate(u.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Resident or Security Staff"
        description="Creates an account with immediate role-based access."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Select
            label="Role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'resident' | 'security')}
          >
            <option value="resident">Resident</option>
            <option value="security">Security Personnel</option>
          </Select>

          <Input
            label="Full Name"
            placeholder="e.g., Rohan Kulkarni"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={formErrors.name}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              placeholder="rohan@society.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={formErrors.email}
            />
            <Input
              label="Mobile Number"
              placeholder="9820099999"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={formErrors.phone}
            />
          </div>
          <Input
            label="Temporary Password"
            type="password"
            placeholder="Minimum 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={formErrors.password}
          />

          {role === 'resident' && (
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Block"
                placeholder="A"
                value={block}
                onChange={(e) => setBlock(e.target.value.toUpperCase())}
                error={formErrors.block}
              />
              <Input
                label="Flat Number"
                placeholder="102"
                value={flatNo}
                onChange={(e) => setFlatNo(e.target.value.toUpperCase())}
                error={formErrors.flatNo}
              />
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
