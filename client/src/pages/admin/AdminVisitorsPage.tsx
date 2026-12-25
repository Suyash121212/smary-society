import { useCallback, useEffect, useState } from 'react';
import { FilterX, Search, UserCheck } from 'lucide-react';
import { VisitorStatusBadge } from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDateTime, formatFlat } from '../../lib/format';
import { ApiResponse, Visitor, VisitorStatus } from '../../types';

const STATUS_OPTIONS: Array<{ value: '' | VisitorStatus; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending Approval' },
  { value: 'approved', label: 'Approved' },
  { value: 'checked_in', label: 'Inside' },
  { value: 'checked_out', label: 'Checked Out' },
  { value: 'rejected', label: 'Rejected' },
];

export function AdminVisitorsPage() {
  const toast = useToast();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [block, setBlock] = useState('');
  const [flat, setFlat] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<'' | VisitorStatus>('');

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (block.trim()) params.block = block.trim();
      if (flat.trim()) params.flat = flat.trim();
      if (date) params.date = date;
      if (status) params.status = status;

      const res = await api.get<ApiResponse<Visitor[]>>('/visitors', { params });
      setVisitors(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to fetch visitors'));
    } finally {
      setLoading(false);
    }
  }, [search, block, flat, date, status, toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVisitors();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadVisitors]);

  const clearFilters = () => {
    setSearch('');
    setBlock('');
    setFlat('');
    setDate('');
    setStatus('');
  };

  const hasFilters = Boolean(search || block || flat || date || status);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Visitors Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect and filter all society visitor logs across blocks, flats, dates, and statuses.
        </p>
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, purpose..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          <select
            value={block}
            onChange={(e) => setBlock(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Blocks</option>
            <option value="A">Block A</option>
            <option value="B">Block B</option>
            <option value="C">Block C</option>
          </select>
          <input
            type="text"
            value={flat}
            onChange={(e) => setFlat(e.target.value)}
            placeholder="Flat No. (e.g. 101)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as '' | VisitorStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">{visitors.length} matching records</span>
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX className="h-3.5 w-3.5" />
              Clear Filters
            </Button>
          </div>
        )}
      </Card>

      {/* Responsive Table / Cards */}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : visitors.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={UserCheck}
              title="No visitor records found"
              description="Try adjusting your filters or search query."
            />
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Visitor</th>
                    <th className="px-5 py-3.5">Flat & Resident</th>
                    <th className="px-5 py-3.5">Purpose</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Expected / Entry</th>
                    <th className="px-5 py-3.5">Check-Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {visitors.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{v.name}</p>
                        <p className="text-xs text-slate-500">{v.phone}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">
                          {formatFlat(v.block, v.flat_no)}
                        </p>
                        <p className="text-xs text-slate-500">{v.resident_name}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-slate-700">{v.purpose}</p>
                        <Badge variant="neutral" className="mt-1">
                          {v.created_by_role === 'security' ? 'Walk-in' : 'Pre-approved'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <VisitorStatusBadge status={v.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <p>Exp: {formatDateTime(v.expected_at)}</p>
                        {v.check_in_at && (
                          <p className="mt-0.5 font-medium text-emerald-700">
                            In: {formatDateTime(v.check_in_at)}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {formatDateTime(v.check_out_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {visitors.map((v) => (
                <div key={v.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{v.name}</p>
                      <p className="text-xs text-slate-500">
                        {v.phone} · Flat {formatFlat(v.block, v.flat_no)}
                      </p>
                    </div>
                    <VisitorStatusBadge status={v.status} />
                  </div>
                  <p className="text-sm text-slate-700">{v.purpose}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>Host: {v.resident_name}</span>
                    <span>Exp: {formatDateTime(v.expected_at)}</span>
                    {v.check_in_at && (
                      <span className="text-emerald-700 font-medium">
                        In: {formatDateTime(v.check_in_at)}
                      </span>
                    )}
                    {v.check_out_at && <span>Out: {formatDateTime(v.check_out_at)}</span>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
