import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Check,
  Clock,
  Megaphone,
  MessageSquareWarning,
  UserCheck,
  X,
} from 'lucide-react';
import { StatCard } from '../../components/shared/StatCard';
import { AnnouncementCategoryBadge } from '../../components/shared/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatFlat, formatRelativeTime } from '../../lib/format';
import { ApiResponse, ResidentDashboardSummary } from '../../types';

export function ResidentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<ResidentDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<number | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<ResidentDashboardSummary>>('/dashboard/summary');
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleDecision = async (visitorId: number, decision: 'approved' | 'rejected') => {
    setActingId(visitorId);
    try {
      await api.patch(`/visitors/${visitorId}/approval`, { decision });
      toast.success(decision === 'approved' ? 'Visitor approved for entry' : 'Visitor request rejected');
      await loadSummary();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Flat {formatFlat(user?.block, user?.flat_no)} · Here is what needs your attention today.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/resident/visitors">
            <Button size="sm">
              <UserCheck className="h-4 w-4" />
              Pre-Approve Visitor
            </Button>
          </Link>
          <Link to="/resident/complaints">
            <Button size="sm" variant="outline">
              <MessageSquareWarning className="h-4 w-4" />
              Raise Complaint
            </Button>
          </Link>
        </div>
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
            label="Pending Approvals"
            value={data.kpis.pending_visitors}
            icon={Clock}
            tone="amber"
            hint="Walk-ins waiting at gate"
          />
          <StatCard
            label="Upcoming Approved"
            value={data.kpis.approved_visitors}
            icon={UserCheck}
            tone="sky"
            hint="Pre-approved expected guests"
          />
          <StatCard
            label="Open Complaints"
            value={data.kpis.open_complaints}
            icon={MessageSquareWarning}
            tone="rose"
            hint="Active helpdesk tickets"
          />
          <StatCard
            label="Unread Notices"
            value={data.kpis.unread_notices}
            icon={Bell}
            tone="brand"
            hint="Society & block alerts"
          />
        </div>
      )}

      {/* Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Pending Visitor Requests */}
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Gate Approval Requests</h2>
              <p className="text-xs text-slate-500">Approve or reject walk-in visitors instantly</p>
            </div>
            <Link
              to="/resident/visitors"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardBody>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : !data || data.pending_requests.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="All caught up"
                description="No walk-in visitors are waiting for your approval right now."
              />
            ) : (
              <div className="space-y-3">
                {data.pending_requests.map((visitor) => (
                  <div
                    key={visitor.id}
                    className="flex flex-col gap-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{visitor.name}</p>
                      <p className="text-xs text-slate-600">
                        {visitor.purpose} · {visitor.phone}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Requested {formatRelativeTime(visitor.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        loading={actingId === visitor.id}
                        onClick={() => handleDecision(visitor.id, 'approved')}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={actingId === visitor.id}
                        onClick={() => handleDecision(visitor.id, 'rejected')}
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Latest Announcements */}
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Latest Notices</h2>
              <p className="text-xs text-slate-500">Important updates for your block and society</p>
            </div>
            <Link
              to="/resident/announcements"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardBody>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : !data || data.latest_notices.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No notices yet"
                description="Published announcements for your block will appear here."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {data.latest_notices.map((notice) => (
                  <Link
                    key={notice.id}
                    to="/resident/announcements"
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:bg-slate-50/60 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <AnnouncementCategoryBadge category={notice.category} />
                        {!notice.is_read && (
                          <span className="inline-flex items-center rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                            New
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm font-medium text-slate-900">{notice.title}</p>
                      <p className="text-xs text-slate-500">
                        {notice.target_block === 'ALL'
                          ? 'All Blocks'
                          : `Block ${notice.target_block}`}{' '}
                        · {formatRelativeTime(notice.published_at)}
                      </p>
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
