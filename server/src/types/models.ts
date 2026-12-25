export type UserRole = 'admin' | 'resident' | 'security';

export type VisitorStatus = 'pending' | 'approved' | 'rejected' | 'checked_in' | 'checked_out';

export type ComplaintCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Security'
  | 'Housekeeping'
  | 'Maintenance';

export type ComplaintPriority = 'Low' | 'Medium' | 'High';

export type ComplaintStatus = 'Open' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed';

export type AnnouncementCategory = 'General' | 'Maintenance' | 'Events' | 'Emergency';

export type AnnouncementStatus = 'Draft' | 'Published';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  block: string | null;
  flat_no: string | null;
  phone: string;
  created_at: string;
}

export interface JwtPayload {
  sub: number;
  role: UserRole;
  email: string;
}
