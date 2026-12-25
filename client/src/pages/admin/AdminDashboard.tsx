import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  LogIn,
  Megaphone,
  MessageSquareWarning,
  UserCheck,
  Users,
} from 'lucide-react';
import { StatCard } from '../../components/shared/StatCard';
import {
  ComplaintStatusBadge,
  PriorityBadge,
  VisitorStatusBadge,
} from '../../components/shared/StatusBadge';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatFlat, formatRelativeTime } from '../../lib/format';
import { AdminDashboardSummary, ApiResponse } from '../../types';

export function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<AdminDashboardSummary>>('/dashboard/summary');
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load admin dashboard'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Society Overview</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time snapshot of gate activity, open complaints, notices, and residents.
        </p>
      </div>

      {/* KPI Cards */}
      {loading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Visitors Today"
            value={data.kpis.visitors_today}
            icon={UserCheck}
            tone="brand"
            hint={`${data.kpis.currently_inside} currently inside`}
          />
          <StatCard
            label="Open Complaints"
            value={data.kpis.open_complaints}
            icon={MessageSquareWarning}
            tone="rose"
            hint="Open, Assigned & In Progress"
          />
          <StatCard
            label="Active Notices"
            value={data.kpis.active_notices}
            icon={Megaphone}
            tone="amber"
            hint="Published announcements"
          />
          <StatCard
            label="Residents"
            value={data.kpis.total_residents}
            icon={Users}
            tone="emerald"
            hint={`${data.kpis.total_security} security personnel`}
          />
        </div>
      )}

      {/* Recent Activity Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Visitors */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <LogIn className="h-4 w-4 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">Recent Visitors</h2>
            </div>
            <Link
              to="/admin/visitors"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardBody className="p-0">
            {loading || !data ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recent_visitors.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{v.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        Flat {formatFlat(v.block, v.flat_no)} · {v.purpose}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <VisitorStatusBadge status={v.status} />
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(v.check_in_at || v.expected_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Recent Complaints */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MessageSquareWarning className="h-4 w-4 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">Recent Complaints</h2>
            </div>
            <Link
              to="/admin/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardBody className="p-0">
            {loading || !data ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recent_complaints.map((c) => (
                  <Link
                    key={c.id}
                    to="/admin/complaints"
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{c.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {c.resident_name} ({formatFlat(c.resident_block, c.resident_flat_no)}) ·{' '}
                        {c.category}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <PriorityBadge priority={c.priority} />
                      <ComplaintStatusBadge status={c.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
