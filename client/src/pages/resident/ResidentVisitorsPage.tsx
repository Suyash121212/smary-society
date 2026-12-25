import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Phone, Plus, UserCheck, X } from 'lucide-react';
import { VisitorStatusBadge } from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDateTime, formatFlat } from '../../lib/format';
import { ApiResponse, Visitor } from '../../types';

type Tab = 'all' | 'pending' | 'upcoming' | 'history';

function getDefaultExpectedAt(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ResidentVisitorsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [actingId, setActingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [expectedAt, setExpectedAt] = useState(getDefaultExpectedAt());
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadVisitors = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Visitor[]>>('/visitors');
      setVisitors(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load visitors'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadVisitors();
  }, [loadVisitors]);

  const counts = useMemo(
    () => ({
      all: visitors.length,
      pending: visitors.filter((v) => v.status === 'pending').length,
      upcoming: visitors.filter((v) => v.status === 'approved' || v.status === 'checked_in').length,
      history: visitors.filter((v) => v.status === 'checked_out' || v.status === 'rejected').length,
    }),
    [visitors]
  );

  const filteredVisitors = useMemo(() => {
    switch (activeTab) {
      case 'pending':
        return visitors.filter((v) => v.status === 'pending');
      case 'upcoming':
        return visitors.filter((v) => v.status === 'approved' || v.status === 'checked_in');
      case 'history':
        return visitors.filter((v) => v.status === 'checked_out' || v.status === 'rejected');
      default:
        return visitors;
    }
  }, [visitors, activeTab]);

  const handleDecision = async (visitorId: number, decision: 'approved' | 'rejected') => {
    setActingId(visitorId);
    try {
      await api.patch(`/visitors/${visitorId}/approval`, { decision });
      toast.success(
        decision === 'approved'
          ? 'Visitor approved! Security can check them in.'
          : 'Visitor request rejected.'
      );
      await loadVisitors();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  const handlePreApprove = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Enter visitor name';
    if (!/^[+\d][\d\s-]{7,19}$/.test(phone.trim())) errs.phone = 'Enter a valid mobile number';
    if (purpose.trim().length < 2) errs.purpose = 'Enter purpose of visit';
    if (!expectedAt) errs.expectedAt = 'Select expected date & time';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/visitors/pre-approve', {
        name: name.trim(),
        phone: phone.trim(),
        purpose: purpose.trim(),
        expected_at: new Date(expectedAt).toISOString(),
      });
      toast.success('Visitor pre-approved successfully!');
      setName('');
      setPhone('');
      setPurpose('');
      setExpectedAt(getDefaultExpectedAt());
      setModalOpen(false);
      await loadVisitors();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ key: Tab; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'pending', label: 'Pending', count: counts.pending },
    { key: 'upcoming', label: 'Approved / Inside', count: counts.upcoming },
    { key: 'history', label: 'History', count: counts.history },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Visitors</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage pre-approvals and walk-in requests for Flat {formatFlat(user?.block, user?.flat_no)}.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Pre-Approve Visitor
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
              activeTab === tab.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            {tab.label}
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-semibold',
                activeTab === tab.key
                  ? 'bg-white/20 text-white'
                  : tab.key === 'pending' && tab.count > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600'
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton />
        ) : filteredVisitors.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={UserCheck}
              title="No visitors in this view"
              description="Pre-approve guests or deliveries ahead of time for hassle-free entry."
              action={
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Pre-Approve Visitor
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredVisitors.map((visitor) => (
              <div
                key={visitor.id}
                className="flex flex-col gap-4 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{visitor.name}</h3>
                    <VisitorStatusBadge status={visitor.status} />
                    <Badge variant="neutral">
                      {visitor.created_by_role === 'security' ? 'Walk-in' : 'Pre-approved'}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">{visitor.purpose}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      {visitor.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Expected: {formatDateTime(visitor.expected_at)}
                    </span>
                    {visitor.check_in_at && (
                      <span className="text-emerald-700 font-medium">
                        In: {formatDateTime(visitor.check_in_at)}
                      </span>
                    )}
                    {visitor.check_out_at && (
                      <span className="text-slate-600">
                        Out: {formatDateTime(visitor.check_out_at)}
                      </span>
                    )}
                  </div>
                </div>

                {visitor.status === 'pending' && (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="success"
                      loading={actingId === visitor.id}
                      onClick={() => handleDecision(visitor.id, 'approved')}
                    >
                      <Check className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={actingId === visitor.id}
                      onClick={() => handleDecision(visitor.id, 'rejected')}
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Pre-Approve Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Pre-Approve Visitor"
        description={`Auto-linked to Flat ${formatFlat(user?.block, user?.flat_no)}. Security can check them in directly.`}
      >
        <form onSubmit={handlePreApprove} className="space-y-4">
          <Input
            label="Visitor Name"
            placeholder="e.g., Arjun Verma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={formErrors.name}
          />
          <Input
            label="Mobile Number"
            placeholder="e.g., 9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={formErrors.phone}
          />
          <Input
            label="Purpose of Visit"
            placeholder="e.g., Family Visit, Parcel Delivery, Electrician"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            error={formErrors.purpose}
          />
          <Input
            label="Expected Date & Time"
            type="datetime-local"
            value={expectedAt}
            onChange={(e) => setExpectedAt(e.target.value)}
            error={formErrors.expectedAt}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Pre-Approve Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
