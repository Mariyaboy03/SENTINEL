
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Commander',
    name: 'Nick Fury',
    email: 'commander@baxter.org',
    role: 'COMMANDER',
    desc: 'Full mission & hero operations',
  },
  {
    label: 'Hero (Reed)',
    name: 'Reed Richards',
    email: 'reed@baxter.org',
    role: 'HERO',
    desc: 'Assigned missions & profile',
  },
  {
    label: 'Hero (Sue)',
    name: 'Susan Storm',
    email: 'sue@baxter.org',
    role: 'HERO',
    desc: 'Assigned missions & profile',
  },
  {
    label: 'System Admin',
    name: 'H.E.R.B.I.E.',
    email: 'admin@baxter.org',
    role: 'ADMIN',
    desc: 'Users, roles & thresholds',
  },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('commander@baxter.org');
  const [password, setPassword] = useState('Baxter2026!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        addToast(
          'Authenticated to Baxter Building Operations Hub.',
          'success'
        );
      } else {
        await register(name, email, password);
        addToast('Account created and authenticated.', 'success');
      }

      navigate('/');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Baxter2026!');
    setError('');
    setSubmitting(true);

    try {
      await login(demoEmail, 'Baxter2026!');
      addToast(`Signed in as ${demoEmail}`, 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 rounded-2xl border border-slate-800 bg-[#0f1623] shadow-2xl overflow-hidden">

        {/* Left Brand / Demo Panel */}
        <div className="lg:col-span-2 bg-[#0c121e] border-b lg:border-b-0 lg:border-r border-slate-800 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400">
                <Shield className="h-6 w-6" />
              </div>

              <div>
                <div className="text-sm font-bold tracking-wider text-white uppercase">
                  Baxter Building
                </div>
                <div className="text-xs font-mono text-sky-400">
                  FANTASTIC FORCE
                </div>
              </div>
            </div>

            <h2 className="mt-6 text-xl font-semibold text-white">
              Superhero Mission & Resource Command
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Centralized tactical operations hub for hero readiness,
              conflict-free mission scheduling, ability matching, and
              live mission tracking.
            </p>
          </div>

          <div className="mt-8">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              Competition Demo Accounts
            </div>

            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin(acc.email)}
                  className="w-full text-left rounded-lg border border-slate-800 bg-[#111927] px-3 py-2.5 hover:border-sky-500/40 hover:bg-sky-500/5 transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 group-hover:text-sky-300">
                      {acc.label}
                    </span>

                    <span className="text-[10px] font-mono text-slate-400">
                      {acc.role}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {acc.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-3 p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-semibold text-white">
                {mode === 'login' ? 'Operator Sign In' : 'Register Operative'}
              </h1>

              <p className="text-xs text-slate-400 mt-1">
                {mode === 'login'
                  ? 'Enter your Baxter credentials or select a demo role.'
                  : 'Create a new Superhero operative account.'}
              </p>
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-[#090d16] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>

              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>

                <div className="relative">
                  <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Johnny Storm"
                    className="w-full rounded-lg border border-slate-800 bg-[#090d16] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Baxter Email
              </label>

              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="commander@baxter.org"
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Passcode
              </label>

              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />

                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-800 bg-[#090d16] pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors"
            >
              <span>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Access Command Hub'
                    : 'Create Account'}
              </span>

              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-[11px] text-slate-500 font-mono">
            Demo password for all seeded accounts: Baxter2026!
          </p>
        </div>
      </div>
    </div>
  );
}
