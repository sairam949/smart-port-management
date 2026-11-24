import React from 'react';
import { Anchor, LogOut, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'OPERATIONS_OFFICER':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'YARD_OPERATOR':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'GATE_OPERATOR':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'OPERATIONS_MANAGER':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <header className="bg-maritime-white border-b border-maritime-steel px-6 py-3.5 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-maritime-sky flex items-center justify-center text-white shadow-sm">
            <Anchor className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-maritime-navy tracking-tight leading-tight">
              Smart Port Operations
            </h1>
            <p className="text-[11px] text-slate-500 font-medium">
              Digital Harbor Operations Command Center
            </p>
          </div>
        </div>

        {/* User Info & Actions */}
        {user && (
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3 border-r border-maritime-steel pr-4">
              <div className="w-8 h-8 rounded-full bg-maritime-cloud border border-maritime-steel flex items-center justify-center text-maritime-navy">
                <User className="w-4 h-4" />
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-maritime-navy leading-tight">
                  {user.full_name}
                </div>
                <div className="flex items-center justify-end space-x-1 mt-0.5">
                  {user.roles?.map((r) => (
                    <span
                      key={r}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getRoleBadgeColor(r)}`}
                    >
                      {r.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={logout}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-maritime-steel text-xs font-semibold text-slate-600 hover:bg-maritime-cloud hover:text-red-600 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
