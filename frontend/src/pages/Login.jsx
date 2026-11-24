import React, { useState } from 'react';
import { Anchor, ShieldCheck, Ship, Grid, Truck, BarChart3, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, loading, error, setError } = useAuth();
  const [email, setEmail] = useState('admin@smartport.com');
  const [password, setPassword] = useState('admin123');

  const demoAccounts = [
    { role: 'Port Administrator', email: 'admin@smartport.com', pw: 'admin123', icon: ShieldCheck, color: 'text-purple-600', border: 'border-purple-200', bg: 'bg-purple-50' },
    { role: 'Operations Officer', email: 'ops@smartport.com', pw: 'ops123', icon: Ship, color: 'text-blue-600', border: 'border-blue-200', bg: 'bg-blue-50' },
    { role: 'Yard Operator', email: 'yard@smartport.com', pw: 'yard123', icon: Grid, color: 'text-amber-600', border: 'border-amber-200', bg: 'bg-amber-50' },
    { role: 'Gate Operator', email: 'gate@smartport.com', pw: 'gate123', icon: Truck, color: 'text-emerald-600', border: 'border-emerald-200', bg: 'bg-emerald-50' },
    { role: 'Operations Manager', email: 'manager@smartport.com', pw: 'manager123', icon: BarChart3, color: 'text-indigo-600', border: 'border-indigo-200', bg: 'bg-indigo-50' },
  ];

  const handleSelectDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pw);
    if (error) setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div className="min-h-screen bg-maritime-ice flex flex-col justify-center py-12 px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-14 h-14 rounded-2xl bg-maritime-sky flex items-center justify-center text-white mx-auto shadow-md">
          <Anchor className="w-8 h-8" />
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-maritime-navy">
          Digital Harbor Command Center
        </h2>
        <p className="mt-1 text-xs text-slate-500 font-medium">
          Smart Port Operations & Container Logistics Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-maritime-white py-8 px-6 shadow-sm border border-maritime-steel rounded-2xl sm:px-10">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex items-start space-x-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-maritime-navy mb-1">
                Account Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@smartport.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-maritime-steel bg-maritime-cloud text-sm text-maritime-navy focus:outline-none focus:ring-2 focus:ring-maritime-sky"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-maritime-navy mb-1">
                Security Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-maritime-steel bg-maritime-cloud text-sm text-maritime-navy focus:outline-none focus:ring-2 focus:ring-maritime-sky"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-maritime-sky text-white text-sm font-semibold hover:bg-opacity-90 active:scale-[0.99] transition-all shadow-sm flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign in to Command Center'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Reviewer Demo Account Switcher */}
          <div className="mt-8 pt-6 border-t border-maritime-steel">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-maritime-navy uppercase tracking-wider">
                Reviewer Demo Accounts
              </span>
              <span className="text-[10px] text-slate-500 font-medium">Click to prefill</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {demoAccounts.map((acc) => {
                const Icon = acc.icon;
                const isSelected = email === acc.email;
                return (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => handleSelectDemo(acc)}
                    className={`text-left p-2.5 rounded-lg border text-xs flex items-center space-x-2.5 transition-all ${
                      isSelected 
                        ? `${acc.bg} ${acc.border} ring-1 ring-maritime-sky` 
                        : 'bg-maritime-cloud/70 border-maritime-steel hover:bg-maritime-cloud'
                    }`}
                  >
                    <div className={`w-7 h-7 rounded-md ${acc.bg} ${acc.border} border flex items-center justify-center ${acc.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-maritime-navy truncate">{acc.role}</div>
                      <div className="text-[10px] text-slate-500 truncate">{acc.email}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Security Rule Notice */}
        <p className="mt-4 text-center text-[11px] text-slate-500">
          Role-Based Access Control enforced per BRD Rule 8 (Role screen permissions) and Rule 12 (Admin user management).
        </p>
      </div>
    </div>
  );
}
