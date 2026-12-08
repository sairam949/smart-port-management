import React, { useState } from 'react';
import { Anchor, AlertCircle, ArrowRight, Eye, EyeOff, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { validateEmail, validatePassword } from '../utils/validation';

const QUICK_ACCOUNTS = [
  { label: 'Admin', email: 'admin@smartport.com', pw: 'admin123' },
  { label: 'Ops Officer', email: 'ops@smartport.com', pw: 'ops123' },
  { label: 'Yard Operator', email: 'yard@smartport.com', pw: 'yard123' },
  { label: 'Gate Operator', email: 'gate@smartport.com', pw: 'gate123' },
  { label: 'Manager', email: 'manager@smartport.com', pw: 'manager123' },
];

export default function Login() {
  const { login, loading, error, setError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showQuickSwitch, setShowQuickSwitch] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSelectAccount = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pw);
    setFieldErrors({});
    if (error) setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {
      email: validateEmail(email),
      password: validatePassword(password, { requiredOnly: true }),
    };
    if (errs.email || errs.password) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    await login(email.trim().toLowerCase(), password);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-sans">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-maritime-navy text-white flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-maritime-navy via-maritime-dark to-slate-900 opacity-95" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-maritime-sky flex items-center justify-center shadow-sm">
            <Anchor className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight block leading-none">
              Smart Port
            </span>
            <span className="text-[11px] text-slate-300 tracking-wide uppercase">
              Terminal Operations
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight leading-snug text-white">
            Unified container yard, berth, and gate logistics.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Coordinate vessel arrivals, track cargo lifecycle transitions, manage
            1-to-1 yard slot allocations, and enforce terminal gate clearances from
            one operational workspace.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-slate-400 border-t border-white/10 pt-6">
          <span>Berth Scheduling</span>
          <span>•</span>
          <span>Yard Control</span>
          <span>•</span>
          <span>Gate Clearance</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-maritime-navy flex items-center justify-center text-white">
              <Anchor className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-maritime-navy leading-tight">
                Smart Port
              </div>
              <div className="text-[11px] text-slate-500">Terminal Operations</div>
            </div>
          </div>

          <div className="mb-7">
            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              Sign in to your account
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your terminal operator credentials to continue.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Work Email
              </label>
              <input
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: null }));
                }}
                placeholder="operator@smartport.com"
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                  fieldErrors.email
                    ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                    : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  maxLength={128}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: null }));
                  }}
                  placeholder="Enter your password"
                  className={`w-full pl-3.5 pr-10 py-2.5 rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.password
                      ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                      : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-[11px] text-red-600">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Discreet Operator Quick-Fill */}
          <div className="mt-8 pt-5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowQuickSwitch((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs text-slate-500 hover:text-slate-700 font-medium"
            >
              <span>Operator Test Credentials</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showQuickSwitch ? 'rotate-180' : ''
                  }`}
              />
            </button>

            {showQuickSwitch && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleSelectAccount(acc)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${email === acc.email
                      ? 'bg-maritime-ice border-maritime-sky text-maritime-navy'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
