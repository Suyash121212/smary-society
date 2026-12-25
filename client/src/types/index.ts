export type UserRole = 'admin' | 'resident' | 'security';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  block: string | null;
  flat_no: string | null;
  phone: string;
  created_at: string;
}

export type VisitorStatus = 'pending' | 'approved' | 'rejected' | 'checked_in' | 'checked_out';

export interface Visitor {
  id: number;
  name: string;
  phone: string;
  purpose: string;
  expected_at: string;
  block: string;
  flat_no: string;
  resident_id: number;
  created_by_id: number;
  created_by_role: UserRole;
  status: VisitorStatus;
  check_in_at: string | null;
  check_out_at: string | null;
  created_at: string;
  updated_at: string;
  resident_name: string;
  resident_phone: string;
  created_by_name: string;
}

export type ComplaintCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Security'
  | 'Housekeeping'
  | 'Maintenance';

export type ComplaintPriority = 'Low' | 'Medium' | 'High';

export type ComplaintStatus = 'Open' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed';

export interface Complaint {
  id: number;
  resident_id: number;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  image_url: string | null;
  status: ComplaintStatus;
  assigned_to: string | null;
  resolution_comment: string | null;
  created_at: string;
  updated_at: string;
  resident_name: string;
  resident_block: string | null;
  resident_flat_no: string | null;
  resident_phone: string;
  comment_count: number;
}

export interface ComplaintComment {
  id: number;
  complaint_id: number;
  user_id: number;
  comment: string;
  created_at: string;
  user_name: string;
  user_role: UserRole;
  user_block: string | null;
  user_flat_no: string | null;
}

export interface ComplaintDetail extends Complaint {
  comments: ComplaintComment[];
}

export type AnnouncementCategory = 'General' | 'Maintenance' | 'Events' | 'Emergency';
export type AnnouncementStatus = 'Draft' | 'Published';

export interface Announcement {
  id: number;
  title: string;
  body: string;
  category: AnnouncementCategory;
  target_block: string;
  attachment_url: string | null;
  status: AnnouncementStatus;
  published_by: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  published_by_name: string;
  // Admin fields
  read_count?: number;
  target_resident_count?: number;
  // Resident / Security fields
  is_read?: boolean;
  read_at?: string | null;
}

export interface AdminDashboardSummary {
  role: 'admin';
  kpis: {
    visitors_today: number;
    currently_inside: number;
    open_complaints: number;
    active_notices: number;
    total_residents: number;
    total_security: number;
  };
  recent_complaints: Array<Pick<Complaint, 'id' | 'title' | 'category' | 'priority' | 'status' | 'created_at' | 'resident_name' | 'resident_block' | 'resident_flat_no'>>;
  recent_visitors: Array<Pick<Visitor, 'id' | 'name' | 'phone' | 'purpose' | 'block' | 'flat_no' | 'status' | 'expected_at' | 'check_in_at'>>;
}

export interface ResidentDashboardSummary {
  role: 'resident';
  kpis: {
    pending_visitors: number;
    approved_visitors: number;
    open_complaints: number;
    unread_notices: number;
  };
  pending_requests: Array<Pick<Visitor, 'id' | 'name' | 'phone' | 'purpose' | 'status' | 'expected_at' | 'created_at'>>;
  latest_notices: Array<Pick<Announcement, 'id' | 'title' | 'category' | 'target_block' | 'published_at' | 'is_read'>>;
}

export interface SecurityDashboardSummary {
  role: 'security';
  kpis: {
    approved_expected: number;
    pending_approval: number;
    currently_inside: number;
    checked_out_today: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  errors?: Array<{ field: string; message: string }>;
}
