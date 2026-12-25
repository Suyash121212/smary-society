import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCheck, Download, Megaphone, Paperclip } from 'lucide-react';
import { AnnouncementCategoryBadge } from '../../components/shared/StatusBadge';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatDateTime, isImageUrl, resolveFileUrl } from '../../lib/format';
import { Announcement, AnnouncementCategory, ApiResponse } from '../../types';

const FILTER_OPTIONS: Array<'ALL' | AnnouncementCategory> = [
  'ALL',
  'Emergency',
  'Maintenance',
  'Events',
  'General',
];

export function ResidentAnnouncementsPage() {
  const toast = useToast();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AnnouncementCategory>('ALL');
  const [selected, setSelected] = useState<Announcement | null>(null);
  const [markingId, setMarkingId] = useState<number | null>(null);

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

  const unreadCount = useMemo(
    () => announcements.filter((a) => !a.is_read).length,
    [announcements]
  );

  const filtered = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? announcements
        : announcements.filter((a) => a.category === categoryFilter),
    [announcements, categoryFilter]
  );

  const handleMarkAsRead = async (announcement: Announcement) => {
    if (announcement.is_read) return;
    setMarkingId(announcement.id);
    try {
      await api.post(`/announcements/${announcement.id}/read`);
      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === announcement.id
            ? { ...a, is_read: true, read_at: new Date().toISOString() }
            : a
        )
      );
      if (selected?.id === announcement.id) {
        setSelected({ ...selected, is_read: true, read_at: new Date().toISOString() });
      }
      toast.success('Marked as read');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Society Announcements
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Official notices, maintenance schedules, and community events for your block.
          </p>
        </div>
        {unreadCount > 0 && (
          <Badge variant="primary" dot className="self-start sm:self-auto px-3 py-1 text-xs">
            {unreadCount} unread {unreadCount === 1 ? 'notice' : 'notices'}
          </Badge>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTER_OPTIONS.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={cn(
              'shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
              categoryFilter === cat
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            {cat === 'ALL' ? 'All Categories' : cat}
          </button>
        ))}
      </div>

      {loading ? (
        <Card>
          <TableSkeleton rows={4} />
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements found"
          description="There are no published notices in this category right now."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <Card
              key={item.id}
              onClick={() => setSelected(item)}
              className={cn(
                'cursor-pointer p-5 transition-all hover:shadow-md',
                !item.is_read && 'ring-2 ring-brand-500/20 border-brand-200'
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <AnnouncementCategoryBadge category={item.category} />
                  <Badge variant="neutral">
                    {item.target_block === 'ALL' ? 'All Blocks' : `Block ${item.target_block}`}
                  </Badge>
                </div>
                {!item.is_read ? (
                  <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Unread
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-600">
                    <CheckCheck className="h-3.5 w-3.5" />
                    Read
                  </span>
                )}
              </div>

              <h3 className="mt-3 text-base font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-600">
                {item.body}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>{formatDateTime(item.published_at)}</span>
                <div className="flex items-center gap-3">
                  {item.attachment_url && (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                      <Paperclip className="h-3.5 w-3.5" />
                      Attachment
                    </span>
                  )}
                  <span className="font-semibold text-brand-600">Read More →</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <AnnouncementCategoryBadge category={selected.category} />
              <Badge variant="neutral">
                {selected.target_block === 'ALL' ? 'All Blocks' : `Block ${selected.target_block}`}
              </Badge>
              <span className="text-xs text-slate-500">
                Published by {selected.published_by_name} on {formatDateTime(selected.published_at)}
              </span>
            </div>

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {selected.body}
            </p>

            {selected.attachment_url && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Attachment
                </p>
                {isImageUrl(selected.attachment_url) && (
                  <img
                    src={resolveFileUrl(selected.attachment_url) ?? ''}
                    alt="Notice attachment"
                    className="max-h-64 rounded-lg border border-slate-200 bg-white object-contain"
                  />
                )}
                <a
                  href={resolveFileUrl(selected.attachment_url) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  download
                  className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  <Download className="h-4 w-4" />
                  View / Download Attachment
                </a>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              {selected.is_read ? (
                <Button variant="secondary" disabled>
                  <CheckCheck className="h-4 w-4 text-emerald-600" />
                  Acknowledged
                </Button>
              ) : (
                <Button
                  loading={markingId === selected.id}
                  onClick={() => handleMarkAsRead(selected)}
                >
                  <CheckCheck className="h-4 w-4" />
                  Mark as Read
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
