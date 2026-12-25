import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  CheckCheck,
  Edit3,
  Megaphone,
  Paperclip,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  AnnouncementCategoryBadge,
  AnnouncementStatusBadge,
} from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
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
  Announcement,
  AnnouncementCategory,
  AnnouncementStatus,
  ApiResponse,
} from '../../types';

const CATEGORIES: AnnouncementCategory[] = ['General', 'Maintenance', 'Events', 'Emergency'];
const BLOCK_OPTIONS = ['ALL', 'A', 'B', 'C'];

export function AdminAnnouncementsPage() {
  const toast = useToast();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('General');
  const [targetBlock, setTargetBlock] = useState('ALL');
  const [status, setStatus] = useState<AnnouncementStatus>('Published');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAnnouncements = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Announcement[]>>('/announcements');
      setAnnouncements(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load announcements'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setCategory('General');
    setTargetBlock('ALL');
    setStatus('Published');
    setAttachmentFile(null);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (a: Announcement) => {
    setEditing(a);
    setTitle(a.title);
    setBody(a.body);
    setCategory(a.category);
    setTargetBlock(a.target_block);
    setStatus(a.status);
    setAttachmentFile(null);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (title.trim().length < 3) errs.title = 'Title must be at least 3 characters';
    if (body.trim().length < 10) errs.body = 'Body must be at least 10 characters';
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('body', body.trim());
      formData.append('category', category);
      formData.append('target_block', targetBlock);
      formData.append('status', status);
      if (attachmentFile) {
        formData.append('attachment', attachmentFile);
      }

      if (editing) {
        await api.put(`/announcements/${editing.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Announcement updated');
      } else {
        await api.post('/announcements', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(status === 'Published' ? 'Announcement published!' : 'Draft saved');
      }
      setModalOpen(false);
      await loadAnnouncements();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishDraft = async (a: Announcement) => {
    try {
      const formData = new FormData();
      formData.append('status', 'Published');
      await api.put(`/announcements/${a.id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Announcement published to residents!');
      await loadAnnouncements();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/announcements/${deleteTarget.id}`);
      toast.success('Announcement deleted');
      setDeleteTarget(null);
      await loadAnnouncements();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Announcements & Notices
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish targeted notices to all blocks or specific wings and track read receipts.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          New Announcement
        </Button>
      </div>

      {loading ? (
        <Card>
          <TableSkeleton rows={4} />
        </Card>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Create your first society notice or maintenance alert."
          action={
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              New Announcement
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {announcements.map((a) => (
            <Card key={a.id} className="flex flex-col justify-between gap-4 p-5">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <AnnouncementCategoryBadge category={a.category} />
                    <AnnouncementStatusBadge status={a.status} />
                    <Badge variant="neutral">
                      {a.target_block === 'ALL' ? 'All Blocks' : `Block ${a.target_block}`}
                    </Badge>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    <CheckCheck className="h-3.5 w-3.5" />
                    {a.read_count ?? 0} / {a.target_resident_count ?? 0} read
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900">{a.title}</h3>
                <p className="line-clamp-3 text-sm leading-relaxed text-slate-600">{a.body}</p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>
                    {a.status === 'Published'
                      ? `Published ${formatDateTime(a.published_at)}`
                      : `Draft updated ${formatDateTime(a.updated_at)}`}
                  </span>
                  {a.attachment_url && (
                    <a
                      href={resolveFileUrl(a.attachment_url) ?? '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      Attachment
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                {a.status === 'Draft' && (
                  <Button size="sm" variant="success" onClick={() => handlePublishDraft(a)}>
                    <Send className="h-3.5 w-3.5" />
                    Publish
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => openEditModal(a)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDeleteTarget(a)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create Announcement'}
        description="Save as Draft or publish immediately to targeted residents."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title"
            placeholder="e.g., Water Tank Cleaning Schedule"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={formErrors.title}
          />
          <Textarea
            label="Message Body"
            rows={5}
            placeholder="Write the full announcement details..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            error={formErrors.body}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              label="Target Block"
              value={targetBlock}
              onChange={(e) => setTargetBlock(e.target.value)}
            >
              {BLOCK_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b === 'ALL' ? 'ALL Blocks' : `Block ${b}`}
                </option>
              ))}
            </Select>
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AnnouncementStatus)}
            >
              <option value="Draft">Draft</option>
              <option value="Published">Published</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Attachment (optional — PDF, DOC, DOCX, or Image, max 10 MB)
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 hover:border-brand-400">
              <Paperclip className="h-4 w-4 text-slate-400" />
              <span className="truncate">
                {attachmentFile
                  ? attachmentFile.name
                  : editing?.attachment_url
                  ? 'Replace existing attachment'
                  : 'Choose a file to attach'}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                className="sr-only"
                onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editing ? 'Save Changes' : status === 'Published' ? 'Publish Notice' : 'Save Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Announcement"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Read receipts will also be removed.`}
        confirmLabel="Delete Notice"
        loading={deleting}
      />
    </div>
  );
}
