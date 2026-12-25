import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MessageSquare, MessageSquareWarning, Save, Send, User } from 'lucide-react';
import { ComplaintStatusBadge, PriorityBadge } from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDateTime, formatFlat, resolveFileUrl } from '../../lib/format';
import {
  ApiResponse,
  Complaint,
  ComplaintCategory,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
} from '../../types';

const CATEGORIES: ComplaintCategory[] = [
  'Plumbing',
  'Electrical',
  'Security',
  'Housekeeping',
  'Maintenance',
];
const PRIORITIES: ComplaintPriority[] = ['Low', 'Medium', 'High'];
const STATUSES: ComplaintStatus[] = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

export function AdminComplaintsPage() {
  const toast = useToast();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Manage modal
  const [selected, setSelected] = useState<ComplaintDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Open');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('Medium');
  const [editAssignedTo, setEditAssignedTo] = useState('');
  const [editResolution, setEditResolution] = useState('');
  const [saving, setSaving] = useState(false);

  // Comment
  const [commentText, setCommentText] = useState('');
  const [commenting, setCommenting] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const res = await api.get<ApiResponse<Complaint[]>>('/complaints', { params });
      setComplaints(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load complaints'));
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, priorityFilter, toast]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const openComplaint = async (id: number) => {
    setDetailLoading(true);
    setSelected(null);
    try {
      const res = await api.get<ApiResponse<ComplaintDetail>>(`/complaints/${id}`);
      const detail = res.data.data;
      setSelected(detail);
      setEditStatus(detail.status);
      setEditPriority(detail.priority);
      setEditAssignedTo(detail.assigned_to ?? '');
      setEditResolution(detail.resolution_comment ?? '');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await api.patch<ApiResponse<Complaint>>(`/complaints/${selected.id}`, {
        status: editStatus,
        priority: editPriority,
        assigned_to: editAssignedTo.trim() || null,
        resolution_comment: editResolution.trim() || null,
      });
      setSelected({
        ...selected,
        ...res.data.data,
      });
      toast.success('Complaint updated successfully');
      await loadComplaints();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !commentText.trim()) return;
    setCommenting(true);
    try {
      const res = await api.post(`/complaints/${selected.id}/comments`, {
        comment: commentText.trim(),
      });
      setSelected({
        ...selected,
        comments: [...selected.comments, res.data.data],
      });
      setCommentText('');
      toast.success('Reply posted');
      await loadComplaints();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCommenting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Complaints Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Assign personnel, update ticket status, add resolution notes, and review resident feedback.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} />
        ) : complaints.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={MessageSquareWarning}
              title="No matching complaints"
              description="Adjust your filters to see more tickets."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {complaints.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openComplaint(c.id)}
                className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-400">#{c.id}</span>
                    <h3 className="text-sm font-semibold text-slate-900">{c.title}</h3>
                    <ComplaintStatusBadge status={c.status} />
                    <PriorityBadge priority={c.priority} />
                    <Badge variant="neutral">{c.category}</Badge>
                  </div>
                  <p className="text-xs text-slate-600">
                    {c.resident_name} · Flat {formatFlat(c.resident_block, c.resident_flat_no)} ·{' '}
                    {formatDateTime(c.created_at)}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span>Assigned: {c.assigned_to || 'Unassigned'}</span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {c.comment_count} comments
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-brand-600">Manage →</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Admin Manage Modal */}
      <Modal
        open={detailLoading || Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setDetailLoading(false);
        }}
        title={selected ? `Manage Ticket #${selected.id}` : 'Loading ticket...'}
        size="xl"
      >
        {detailLoading || !selected ? (
          <TableSkeleton rows={4} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Left: Ticket details & comments */}
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{selected.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selected.resident_name} (Flat{' '}
                  {formatFlat(selected.resident_block, selected.resident_flat_no)}) ·{' '}
                  {selected.resident_phone}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="neutral">{selected.category}</Badge>
                  <PriorityBadge priority={selected.priority} />
                  <ComplaintStatusBadge status={selected.status} />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                {selected.description}
              </div>

              {selected.image_url && (
                <a
                  href={resolveFileUrl(selected.image_url) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-xl border border-slate-200"
                >
                  <img
                    src={resolveFileUrl(selected.image_url) ?? ''}
                    alt="Complaint evidence"
                    className="max-h-56 w-full bg-slate-50 object-contain"
                  />
                </a>
              )}

              {/* Comments thread */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  Conversation & Feedback ({selected.comments.length})
                </h4>
                <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                  {selected.comments.length === 0 ? (
                    <p className="text-xs text-slate-500">No comments yet.</p>
                  ) : (
                    selected.comments.map((cm) => (
                      <div
                        key={cm.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            {cm.user_name}
                            <Badge variant={cm.user_role === 'admin' ? 'primary' : 'neutral'}>
                              {cm.user_role}
                            </Badge>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(cm.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">{cm.comment}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Send update to resident..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <Button type="submit" size="sm" loading={commenting} disabled={!commentText.trim()}>
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </Button>
                </form>
              </div>
            </div>

            {/* Right: Admin Update Form */}
            <form
              onSubmit={handleSave}
              className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 self-start"
            >
              <h4 className="text-sm font-semibold text-slate-900">Update Ticket Assignment</h4>
              <Select
                label="Status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <Select
                label="Priority"
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as ComplaintPriority)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
              <Input
                label="Assigned Personnel / Vendor"
                placeholder="e.g., Mahesh Patil (Plumbing Team)"
                value={editAssignedTo}
                onChange={(e) => setEditAssignedTo(e.target.value)}
              />
              <Textarea
                label="Resolution Comment"
                rows={4}
                placeholder="Summarize action taken or resolution details..."
                value={editResolution}
                onChange={(e) => setEditResolution(e.target.value)}
              />
              <Button type="submit" className="w-full" loading={saving}>
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
