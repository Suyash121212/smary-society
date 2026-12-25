import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ImagePlus,
  MessageSquare,
  MessageSquareWarning,
  Plus,
  Send,
  User,
  Wrench,
} from 'lucide-react';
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
import { formatDateTime, resolveFileUrl } from '../../lib/format';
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
const TIMELINE_STEPS: ComplaintStatus[] = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

export function ResidentComplaintsPage() {
  const toast = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [category, setCategory] = useState<ComplaintCategory>('Plumbing');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Detail modal
  const [selectedDetail, setSelectedDetail] = useState<ComplaintDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const loadComplaints = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Complaint[]>>('/complaints');
      setComplaints(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load complaints'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const openDetail = async (id: number) => {
    setDetailLoading(true);
    setSelectedDetail(null);
    try {
      const res = await api.get<ApiResponse<ComplaintDetail>>(`/complaints/${id}`);
      setSelectedDetail(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load complaint details'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (title.trim().length < 3) errs.title = 'Title must be at least 3 characters';
    if (description.trim().length < 10)
      errs.description = 'Please describe the issue in at least 10 characters';
    if (imageFile && imageFile.size > 5 * 1024 * 1024) {
      errs.image = 'Image must be smaller than 5 MB';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('priority', priority);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      if (imageFile) {
        formData.append('image', imageFile);
      }

      await api.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Complaint submitted successfully!');
      setTitle('');
      setDescription('');
      setImageFile(null);
      setCategory('Plumbing');
      setPriority('Medium');
      setCreateOpen(false);
      await loadComplaints();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !commentText.trim()) return;
    setCommentSubmitting(true);
    try {
      const res = await api.post(`/complaints/${selectedDetail.id}/comments`, {
        comment: commentText.trim(),
      });
      setSelectedDetail({
        ...selectedDetail,
        comments: [...selectedDetail.comments, res.data.data],
      });
      setCommentText('');
      toast.success('Comment posted');
      await loadComplaints();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCommentSubmitting(false);
    }
  };

  const currentStepIndex = selectedDetail
    ? TIMELINE_STEPS.indexOf(selectedDetail.status)
    : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Complaints & Service Requests
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Raise maintenance tickets, track resolution progress, and share feedback.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Raise Complaint
        </Button>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton />
        ) : complaints.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={MessageSquareWarning}
              title="No complaints raised"
              description="Have a plumbing, electrical, or housekeeping issue? Submit a ticket anytime."
              action={
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Raise Complaint
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {complaints.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openDetail(item.id)}
                className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-slate-400">#{item.id}</span>
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <ComplaintStatusBadge status={item.status} />
                    <PriorityBadge priority={item.priority} />
                    <Badge variant="neutral">{item.category}</Badge>
                  </div>
                  <p className="line-clamp-1 text-sm text-slate-600">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span>Filed {formatDateTime(item.created_at)}</span>
                    {item.assigned_to && (
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <Wrench className="h-3.5 w-3.5" />
                        {item.assigned_to}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {item.comment_count} comments
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-brand-600">View Details →</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Create Complaint Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Raise a Complaint"
        description="Attach a photo if helpful — it helps our maintenance team respond faster."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Title"
            placeholder="Brief summary of the issue"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={formErrors.title}
          />
          <Textarea
            label="Description"
            rows={4}
            placeholder="Describe where the issue is and any relevant details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={formErrors.description}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Photo Attachment (optional)
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50/40">
              <ImagePlus className="h-5 w-5 text-slate-400" />
              <span className="truncate">
                {imageFile ? imageFile.name : 'Upload JPG, PNG, or WEBP (max 5 MB)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              />
            </label>
            {formErrors.image && <p className="text-xs font-medium text-rose-600">{formErrors.image}</p>}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Complaint
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complaint Detail Modal */}
      <Modal
        open={detailLoading || Boolean(selectedDetail)}
        onClose={() => {
          setSelectedDetail(null);
          setDetailLoading(false);
        }}
        title={selectedDetail ? `Ticket #${selectedDetail.id}: ${selectedDetail.title}` : 'Loading ticket...'}
        size="lg"
      >
        {detailLoading || !selectedDetail ? (
          <TableSkeleton rows={3} />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <ComplaintStatusBadge status={selectedDetail.status} />
              <PriorityBadge priority={selectedDetail.priority} />
              <Badge variant="neutral">{selectedDetail.category}</Badge>
              <span className="text-xs text-slate-500">
                Filed {formatDateTime(selectedDetail.created_at)}
              </span>
            </div>

            {/* Status Timeline */}
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[420px] items-center justify-between gap-2 rounded-xl bg-slate-50 p-3.5">
                {TIMELINE_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIndex;
                  return (
                    <div key={step} className="flex flex-1 items-center gap-2 last:flex-none">
                      <div className="flex flex-col items-center gap-1">
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                            completed
                              ? 'bg-brand-600 text-white'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <span
                          className={`text-[10px] font-medium whitespace-nowrap ${
                            completed ? 'text-brand-700' : 'text-slate-400'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <div
                          className={`mb-4 h-0.5 flex-1 rounded-full ${
                            idx < currentStepIndex ? 'bg-brand-600' : 'bg-slate-200'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Description
              </h4>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {selectedDetail.description}
              </p>
            </div>

            {selectedDetail.image_url && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Attached Photo
                </h4>
                <a
                  href={resolveFileUrl(selectedDetail.image_url) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="block overflow-hidden rounded-xl border border-slate-200"
                >
                  <img
                    src={resolveFileUrl(selectedDetail.image_url) ?? ''}
                    alt="Complaint attachment"
                    className="max-h-64 w-full object-contain bg-slate-50"
                  />
                </a>
              </div>
            )}

            {(selectedDetail.assigned_to || selectedDetail.resolution_comment) && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
                {selectedDetail.assigned_to && (
                  <p className="text-xs font-semibold text-emerald-900">
                    Assigned to: <span className="font-normal">{selectedDetail.assigned_to}</span>
                  </p>
                )}
                {selectedDetail.resolution_comment && (
                  <p className="text-sm text-emerald-900">
                    <span className="font-semibold">Resolution Note: </span>
                    {selectedDetail.resolution_comment}
                  </p>
                )}
              </div>
            )}

            {/* Comments / Feedback */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold text-slate-900">
                Updates & Feedback ({selectedDetail.comments.length})
              </h4>

              <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                {selectedDetail.comments.length === 0 ? (
                  <p className="text-sm text-slate-500">No comments yet. Add a follow-up below.</p>
                ) : (
                  selectedDetail.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          <span>{c.user_name}</span>
                          <Badge variant={c.user_role === 'admin' ? 'primary' : 'neutral'}>
                            {c.user_role}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(c.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700">{c.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2 pt-2">
                <input
                  type="text"
                  placeholder="Write a follow-up or post-resolution feedback..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <Button type="submit" loading={commentSubmitting} disabled={!commentText.trim()}>
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
