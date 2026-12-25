import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Building2, KeyRound, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../lib/api';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    subtitle: 'Full society oversight',
    email: 'admin@society.com',
    password: 'Admin@123',
    icon: Users,
    accent: 'border-brand-200 bg-brand-50/70 hover:bg-brand-50 text-brand-700',
  },
  {
    role: 'Resident',
    subtitle: 'Block A · Flat 101',
    email: 'resident@society.com',
    password: 'Resident@123',
    icon: UserCheck,
    accent: 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-emerald-700',
  },
  {
    role: 'Security',
    subtitle: 'Gate console & check-in',
    email: 'security@society.com',
    password: 'Security@123',
    icon: ShieldCheck,
    accent: 'border-amber-200 bg-amber-50/70 hover:bg-amber-50 text-amber-800',
  },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const validate = () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) {
      next.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address';
    }
    if (!password) {
      next.password = 'Password is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setSubmitting(true);
    setErrors({});
    try {
      const loggedInUser = await login(loginEmail.trim(), loginPassword);
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      navigate(getHomePathForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid email or password');
      setErrors({ form: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await performLogin(email, password);
  };

  const handleDemoFill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrors({});
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Hero Panel (Desktop) */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 shadow-lg">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">GateSync</p>
            <p className="text-xs text-slate-400">Smart Society Management</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Modern community living, secured at every gate.
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Streamline visitor pre-approvals, real-time gate check-ins, resident helpdesk tickets,
            and targeted society announcements from one unified workspace.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-2">
            {[
              { label: 'Visitor Flow', value: 'Real-time' },
              { label: 'Access Control', value: 'Strict RBAC' },
              { label: 'Helpdesk', value: 'Tracked' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur"
              >
                <p className="text-xs text-slate-400">{item.label}</p>
                <p className="mt-0.5 text-sm font-semibold text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Green Valley Residency · Secure Resident, Security & Admin Portal
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center lg:text-left">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-md lg:hidden">
              <Building2 className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Sign in to GateSync
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Enter your society credentials to access your role-based portal.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            {errors.form && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {errors.form}
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="name@society.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              <KeyRound className="h-4 w-4" />
              Sign In
            </Button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Quick Demo Credentials
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoFill(demo.email, demo.password)}
                    className={`group flex flex-col items-start rounded-xl border p-3 text-left transition-all ${demo.accent}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Icon className="h-4 w-4" />
                      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-75">
                        Fill
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">{demo.role}</p>
                    <p className="text-[11px] text-slate-600">{demo.subtitle}</p>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-xs text-slate-500">
              Click any role card to fill credentials, then press <strong>Sign In</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
