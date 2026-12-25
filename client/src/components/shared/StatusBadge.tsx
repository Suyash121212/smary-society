import { Badge } from '../ui/Badge';
import {
  AnnouncementCategory,
  AnnouncementStatus,
  ComplaintPriority,
  ComplaintStatus,
  VisitorStatus,
} from '../../types';

export function VisitorStatusBadge({ status }: { status: VisitorStatus }) {
  switch (status) {
    case 'pending':
      return <Badge variant="warning" dot>Pending Approval</Badge>;
    case 'approved':
      return <Badge variant="info" dot>Approved</Badge>;
    case 'checked_in':
      return <Badge variant="success" dot>Inside</Badge>;
    case 'checked_out':
      return <Badge variant="neutral">Checked Out</Badge>;
    case 'rejected':
      return <Badge variant="danger">Rejected</Badge>;
  }
}

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  switch (status) {
    case 'Open':
      return <Badge variant="warning" dot>Open</Badge>;
    case 'Assigned':
      return <Badge variant="info" dot>Assigned</Badge>;
    case 'In Progress':
      return <Badge variant="primary" dot>In Progress</Badge>;
    case 'Resolved':
      return <Badge variant="success" dot>Resolved</Badge>;
    case 'Closed':
      return <Badge variant="neutral">Closed</Badge>;
  }
}

export function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  switch (priority) {
    case 'High':
      return <Badge variant="danger">High</Badge>;
    case 'Medium':
      return <Badge variant="warning">Medium</Badge>;
    case 'Low':
      return <Badge variant="neutral">Low</Badge>;
  }
}

export function AnnouncementCategoryBadge({ category }: { category: AnnouncementCategory }) {
  switch (category) {
    case 'Emergency':
      return <Badge variant="danger" dot>Emergency</Badge>;
    case 'Maintenance':
      return <Badge variant="warning">Maintenance</Badge>;
    case 'Events':
      return <Badge variant="primary">Events</Badge>;
    default:
      return <Badge variant="info">General</Badge>;
  }
}

export function AnnouncementStatusBadge({ status }: { status: AnnouncementStatus }) {
  return status === 'Published' ? (
    <Badge variant="success" dot>Published</Badge>
  ) : (
    <Badge variant="neutral">Draft</Badge>
  );
}
