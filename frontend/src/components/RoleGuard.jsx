import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RoleGuard({ allowedRoles = [], children }) {
  const { hasAnyRole } = useAuth();

  if (allowedRoles.length > 0 && !hasAnyRole(allowedRoles)) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-md mx-auto my-8">
        <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">Access Restricted</h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          Your current role does not have permission to view this module. Contact a terminal administrator if you require access.
        </p>
      </div>
    );
  }

  return children;
}
