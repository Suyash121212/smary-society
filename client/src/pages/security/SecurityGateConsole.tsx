import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { StatCard } from '../../components/shared/StatCard';
import { VisitorStatusBadge } from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDateTime, formatFlat, formatTime } from '../../lib/format';
import { ApiResponse, Visitor } from '../../types';

type GateTab = 'approved' | 'pending' | 'checked_in' | 'history';

interface LookedUpResident {
  id: number;
  name: string;
  block: string;
  flat_no: string;
}

export function SecurityGateConsole() {
  const toast = useToast();
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<GateTab>('approved');
  const [search, setSearch] = useState('');
  const [actingId, setActingId] = useState<number | null>(null);

  // Walk-in registration modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [block, setBlock] = useState('A');
  const [flatNo, setFlatNo] = useState('');
  const [lookupResult, setLookupResult] = useState<LookedUpResident | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadVisitors = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Visitor[]>>('/visitors');
      setVisitors(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load gate records'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadVisitors();
  }, [loadVisitors]);

  // Auto-lookup resident when block & flat_no are entered
  useEffect(() => {
    if (!walkInOpen) return;
    const trimmedFlat = flatNo.trim();
    const trimmedBlock = block.trim();
    if (!trimmedBlock || trimmedFlat.length < 2) {
      setLookupResult(null);
      setLookupError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLookingUp(true);
      setLookupError(null);
      try {
        const res = await api.get<ApiResponse<LookedUpResident>>('/users/lookup', {
          params: { block: trimmedBlock, flat_no: trimmedFlat },
        });
        setLookupResult(res.data.data);
      } catch (err) {
        setLookupResult(null);
        setLookupError(getApiErrorMessage(err, 'Resident not found for this flat'));
      } finally {
        setLookingUp(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [block, flatNo, walkInOpen]);

  const counts = useMemo(
    () => ({
      approved: visitors.filter((v) => v.status === 'approved').length,
      pending: visitors.filter((v) => v.status === 'pending').length,
      checked_in: visitors.filter((v) => v.status === 'checked_in').length,
      history: visitors.filter((v) => v.status === 'checked_out' || v.status === 'rejected').length,
    }),
    [visitors]
  );

  const visibleVisitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitors
      .filter((v) => {
        if (activeTab === 'history') {
          return v.status === 'checked_out' || v.status === 'rejected';
        }
        return v.status === activeTab;
      })
      .filter((v) => {
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.phone.toLowerCase().includes(q) ||
          v.purpose.toLowerCase().includes(q) ||
          `${v.block}-${v.flat_no}`.toLowerCase().includes(q) ||
          v.resident_name.toLowerCase().includes(q)
        );
      });
  }, [visitors, activeTab, search]);

  const handleCheckIn = async (visitorId: number) => {
    setActingId(visitorId);
    try {
      await api.patch(`/visitors/${visitorId}/check-in`);
      toast.success('Visitor checked in!');
      await loadVisitors();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  const handleCheckOut = async (visitorId: number) => {
    setActingId(visitorId);
    try {
      await api.patch(`/visitors/${visitorId}/check-out`);
      toast.success('Visitor checked out!');
      await loadVisitors();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  const handleRegisterWalkIn = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'Visitor name is required';
    if (!/^[+\d][\d\s-]{7,19}$/.test(phone.trim())) errs.phone = 'Enter a valid mobile number';
    if (purpose.trim().length < 2) errs.purpose = 'Purpose is required';
    if (!block.trim()) errs.block = 'Block is required';
    if (!flatNo.trim()) errs.flatNo = 'Flat number is required';
    if (!lookupResult) errs.flatNo = lookupError || 'Select a valid registered flat';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await api.post('/visitors/walk-in', {
        name: name.trim(),
        phone: phone.trim(),
        purpose: purpose.trim(),
        block: block.trim().toUpperCase(),
        flat_no: flatNo.trim().toUpperCase(),
      });
      toast.success(`Walk-in sent to ${lookupResult?.name} for approval`);
      setName('');
      setPhone('');
      setPurpose('');
      setFlatNo('');
      setLookupResult(null);
      setWalkInOpen(false);
      setActiveTab('pending');
      await loadVisitors();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ key: GateTab; label: string; count: number; color: string }> = [
    { key: 'approved', label: 'Approved / Expected', count: counts.approved, color: 'bg-sky-100 text-sky-700' },
    { key: 'pending', label: 'Pending Approval', count: counts.pending, color: 'bg-amber-100 text-amber-800' },
    { key: 'checked_in', label: 'Currently Inside', count: counts.checked_in, color: 'bg-emerald-100 text-emerald-700' },
    { key: 'history', label: 'History', count: counts.history, color: 'bg-slate-100 text-slate-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gate Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify pre-approved visitors, register walk-ins, and log gate check-in / check-out.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="md" onClick={loadVisitors}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Button size="md" onClick={() => setWalkInOpen(true)} className="w-full sm:w-auto">
            <UserPlus className="h-4 w-4" />
            Register Walk-In
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Expected" value={counts.approved} icon={ShieldCheck} tone="sky" />
        <StatCard label="Pending" value={counts.pending} icon={Clock} tone="amber" />
        <StatCard label="Inside Now" value={counts.checked_in} icon={LogIn} tone="emerald" />
        <StatCard label="Past / Closed" value={counts.history} icon={CheckCircle2} tone="slate" />
      </div>

      {/* Mobile-first Tabs + Search */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors sm:text-sm',
                activeTab === tab.key
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              <span className="truncate">{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-bold',
                  activeTab === tab.key ? 'bg-white/20 text-white' : tab.color
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by visitor name, mobile, flat (e.g. A-101), or resident..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {/* Visitor Cards (tap-friendly on mobile, spacious grid on desktop) */}
      {loading ? (
        <Card>
          <TableSkeleton rows={4} />
        </Card>
      ) : visibleVisitors.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No visitors in this queue"
          description="Use Register Walk-In to log a new arrival at the gate."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleVisitors.map((visitor) => (
            <Card key={visitor.id} className="flex flex-col justify-between gap-4 p-4 sm:p-5">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-900">{visitor.name}</h3>
                    <p className="text-sm text-slate-600">{visitor.purpose}</p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-center text-white">
                    <p className="text-[10px] uppercase tracking-wider text-slate-300">Flat</p>
                    <p className="text-sm font-bold leading-none mt-0.5">
                      {formatFlat(visitor.block, visitor.flat_no)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <VisitorStatusBadge status={visitor.status} />
                  <Badge variant="neutral">Host: {visitor.resident_name}</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Phone className="h-3.5 w-3.5" />
                    {visitor.phone}
                  </span>
                  <span>Expected: {formatTime(visitor.expected_at)}</span>
                </div>

                {(visitor.check_in_at || visitor.check_out_at) && (
                  <div className="flex flex-wrap gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    {visitor.check_in_at && (
                      <span className="font-medium text-emerald-700">
                        In: {formatDateTime(visitor.check_in_at)}
                      </span>
                    )}
                    {visitor.check_out_at && (
                      <span className="font-medium text-slate-600">
                        Out: {formatDateTime(visitor.check_out_at)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Tap-friendly primary action */}
              {visitor.status === 'approved' && (
                <Button
                  size="lg"
                  variant="success"
                  className="w-full"
                  loading={actingId === visitor.id}
                  onClick={() => handleCheckIn(visitor.id)}
                >
                  <LogIn className="h-5 w-5" />
                  Check In Visitor
                </Button>
              )}

              {visitor.status === 'checked_in' && (
                <Button
                  size="lg"
                  variant="primary"
                  className="w-full"
                  loading={actingId === visitor.id}
                  onClick={() => handleCheckOut(visitor.id)}
                >
                  <LogOut className="h-5 w-5" />
                  Check Out Visitor
                </Button>
              )}

              {visitor.status === 'pending' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-center text-xs font-medium text-amber-800">
                  Waiting for {visitor.resident_name} ({formatFlat(visitor.block, visitor.flat_no)}) to approve
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Walk-In Registration Modal */}
      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Register Walk-In Visitor"
        description="Creates a pending request for the resident to approve before gate entry."
      >
        <form onSubmit={handleRegisterWalkIn} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Block"
              placeholder="A"
              value={block}
              onChange={(e) => setBlock(e.target.value.toUpperCase())}
              error={formErrors.block}
            />
            <Input
              label="Flat No."
              placeholder="101"
              value={flatNo}
              onChange={(e) => setFlatNo(e.target.value.toUpperCase())}
              error={formErrors.flatNo}
            />
          </div>

          {/* Live resident lookup feedback */}
          <div className="min-h-[42px]">
            {lookingUp ? (
              <p className="text-xs text-slate-500">Looking up resident...</p>
            ) : lookupResult ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Resident: <strong>{lookupResult.name}</strong> ({formatFlat(lookupResult.block, lookupResult.flat_no)})
                </span>
              </div>
            ) : lookupError ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                {lookupError}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Tip: Try Block A Flat 101, Block B Flat 204, or Block C Flat 302.
              </p>
            )}
          </div>

          <Input
            label="Visitor Name"
            placeholder="Full name"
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
            placeholder="e.g., Delivery, Cab, Guest, Maintenance"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            error={formErrors.purpose}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setWalkInOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Send Approval Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
