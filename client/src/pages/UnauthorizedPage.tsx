import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { getHomePathForRole, useAuth } from '../context/AuthContext';

export function UnauthorizedPage() {
  const { user } = useAuth();
  const target = user ? getHomePathForRole(user.role) : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view this page with your current role.
        </p>
        <Link to={target} className="mt-6 inline-block">
          <Button>Go to My Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
