import React, { useState } from 'react';
import {
  Anchor,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Ship,
  Grid,
  Truck,
  ShieldCheck,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  validateEmail,
  validatePassword,
  validateStrongPassword,
  validatePersonName,
  validateOptionalEmployeeId,
  getPasswordStrength,
} from '../utils/validation';

const QUICK_ACCOUNTS = [
  { label: 'Admin', email: 'admin@smartport.com', pw: 'admin123' },
  { label: 'Ops Officer', email: 'ops@smartport.com', pw: 'ops123' },
  { label: 'Yard Operator', email: 'yard@smartport.com', pw: 'yard123' },
  { label: 'Gate Operator', email: 'gate@smartport.com', pw: 'gate123' },
  { label: 'Manager', email: 'manager@smartport.com', pw: 'manager123' },
];

export default function Login() {
  const { login, registerAdmin, loading, error, setError } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFieldErrors({});
    if (error) setError(null);
  };

  const handleQuickFill = (acc) => {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.pw);
    setFieldErrors({});
    if (error) setError(null);
  };

  const validateFieldLive = (field, value, currentMode = mode, currentPw = password) => {
    switch (field) {
      case 'fullName':
        return validatePersonName(value, 'Full name');
      case 'employeeId':
        return validateOptionalEmployeeId(value);
      case 'email':
        return validateEmail(value);
      case 'password':
        return currentMode === 'register'
          ? validateStrongPassword(value)
          : validatePassword(value, { requiredOnly: true });
      case 'confirmPassword':
        return value !== currentPw ? 'Passwords do not match.' : null;
      default:
        return null;
    }
  };

  const handleFieldChange = (field, value) => {
    if (field === 'fullName') setFullName(value);
    if (field === 'employeeId') setEmployeeId(value);
    if (field === 'email') setEmail(value);
    if (field === 'password') setPassword(value);
    if (field === 'confirmPassword') setConfirmPassword(value);

    const err = validateFieldLive(field, value, mode, field === 'password' ? value : password);
    setFieldErrors((prev) => {
      const next = { ...prev, [field]: err };
      if (field === 'password' && mode === 'register' && confirmPassword) {
        next.confirmPassword = confirmPassword !== value ? 'Passwords do not match.' : null;
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'login') {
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
    } else {
      const errs = {
        fullName: validatePersonName(fullName, 'Full name'),
        employeeId: validateOptionalEmployeeId(employeeId),
        email: validateEmail(email),
        password: validateStrongPassword(password),
        confirmPassword:
          confirmPassword !== password ? 'Passwords do not match.' : null,
      };
      if (errs.fullName || errs.employeeId || errs.email || errs.password || errs.confirmPassword) {
        setFieldErrors(errs);
        return;
      }
      setFieldErrors({});
      await registerAdmin(
        fullName.trim(),
        email.trim().toLowerCase(),
        password,
        employeeId.trim().toUpperCase()
      );
    }
  };

  const pwStrength = getPasswordStrength(password);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-sans">
      {/* Left Maritime Operations Showcase Panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-[#0B1526] text-white flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1526] via-[#0F1E36] to-[#08101E]" />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        {/* Top Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/25">
            <Anchor className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight block leading-none">
              Smart Port
            </span>
            <span className="text-[11px] text-slate-400 tracking-wider uppercase">
              Terminal Operations
            </span>
          </div>
        </div>

        {/* Center Hero + Clean Operational Highlights */}
        <div className="relative z-10 max-w-md space-y-8 my-auto">
          <div className="space-y-3">
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-white">
              Maritime terminal operations, unified.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Coordinate vessel berthing, container tracking, yard slot allocation,
              and truck gate clearance from a single operational workspace.
            </p>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-6">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <Ship className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Berth & Vessel Control</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Manage arrival schedules, berth assignments, and port call stages.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <Grid className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Yard & Container Visibility</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Track every container location across dry, reefer, and hazmat blocks.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                <Truck className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <div className="text-sm font-medium text-white">Automated Gate Clearance</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Verify cargo release eligibility before authorizing terminal exit.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>Smart Port Operations</span>
          <span>Harbor Command & Logistics</span>
        </div>
      </div>

      {/* Right Auth Card Panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-sm p-7 sm:p-8">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-lg bg-maritime-sidebar flex items-center justify-center text-white">
              <Anchor className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900 leading-tight">
                Smart Port
              </div>
              <div className="text-[11px] text-slate-500">Terminal Operations</div>
            </div>
          </div>

          {/* Mode Tabs: Sign In / Register Admin Profile */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 px-3 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register Admin</span>
            </button>
          </div>

          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              {mode === 'login'
                ? 'Sign in to your account'
                : 'Create an Admin profile'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? 'Enter your terminal operator credentials to continue.'
                : 'Register an independent Port Administrator workspace.'}
            </p>
          </div>

          <form className="space-y-3.5" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => handleFieldChange('fullName', e.target.value)}
                    onBlur={(e) => handleFieldChange('fullName', e.target.value)}
                    placeholder="e.g. Captain James Cook"
                    className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.fullName
                        ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                        : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Employee ID <span className="text-slate-400 font-normal">(Reference)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={employeeId}
                    onChange={(e) => handleFieldChange('employeeId', e.target.value)}
                    onBlur={(e) => handleFieldChange('employeeId', e.target.value)}
                    placeholder="e.g. EMP-1001"
                    className={`w-full px-3.5 py-2.5 rounded-lg border bg-white font-mono uppercase text-sm text-slate-900 placeholder:text-slate-400 placeholder:normal-case focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.employeeId
                        ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                        : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                    }`}
                  />
                  {fieldErrors.employeeId && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.employeeId}</p>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Work Email
              </label>
              <input
                type="email"
                maxLength={120}
                value={email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                onBlur={(e) => handleFieldChange('email', e.target.value)}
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
                  onChange={(e) => handleFieldChange('password', e.target.value)}
                  onBlur={(e) => handleFieldChange('password', e.target.value)}
                  placeholder={mode === 'register' ? 'Min 8 chars, upper, lower, number, symbol' : 'Enter your password'}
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

              {/* Live Password Strength Meter on Signup */}
              {mode === 'register' && password.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Password strength</span>
                    <span className={`font-semibold ${pwStrength.textColor}`}>
                      {pwStrength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          pwStrength.score >= step ? pwStrength.color : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500 pt-0.5">
                    <span className={pwStrength.checks.length ? 'text-emerald-600 font-medium' : ''}>
                      • 8+ chars
                    </span>
                    <span className={pwStrength.checks.upper ? 'text-emerald-600 font-medium' : ''}>
                      • Uppercase
                    </span>
                    <span className={pwStrength.checks.lower ? 'text-emerald-600 font-medium' : ''}>
                      • Lowercase
                    </span>
                    <span className={pwStrength.checks.number ? 'text-emerald-600 font-medium' : ''}>
                      • Number
                    </span>
                    <span className={pwStrength.checks.special ? 'text-emerald-600 font-medium' : ''}>
                      • Symbol
                    </span>
                  </div>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => handleFieldChange('confirmPassword', e.target.value)}
                  onBlur={(e) => handleFieldChange('confirmPassword', e.target.value)}
                  placeholder="Re-enter password"
                  className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.confirmPassword
                      ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                      : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                  }`}
                />
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-xs mt-1"
            >
              <span>
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating Admin Profile...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Admin Profile'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Logins (always visible for fast role switching) */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                Quick Logins
              </span>
              <span className="text-[11px] text-slate-400">Click to fill</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handleQuickFill(acc)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    mode === 'login' && email === acc.email
                      ? 'bg-blue-50 border-blue-400 text-blue-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
