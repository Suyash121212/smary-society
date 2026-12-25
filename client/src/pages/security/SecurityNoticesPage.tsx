import { useCallback, useEffect, useState } from 'react';
import { Download, Megaphone } from 'lucide-react';
import { AnnouncementCategoryBadge } from '../../components/shared/StatusBadge';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatDateTime, resolveFileUrl } from '../../lib/format';
import { Announcement, ApiResponse } from '../../types';

export function SecurityNoticesPage() {
  const toast = useToast();
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<Announcement[]>>('/announcements');
      setNotices(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load notices'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Society Notices</h1>
        <p className="mt-1 text-sm text-slate-500">
          Published society-wide advisories and emergency instructions for gate staff.
        </p>
      </div>

      {loading ? (
        <Card>
          <TableSkeleton rows={3} />
        </Card>
      ) : notices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No active notices"
          description="Society-wide published announcements will show up here."
        />
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <Card key={n.id} className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <AnnouncementCategoryBadge category={n.category} />
                <span className="text-xs text-slate-500">{formatDateTime(n.published_at)}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900">{n.title}</h3>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{n.body}</p>
              {n.attachment_url && (
                <a
                  href={resolveFileUrl(n.attachment_url) ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  <Download className="h-4 w-4" />
                  Download Attachment
                </a>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
