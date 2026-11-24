import React from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

export default function RoleGuard({ allowedRoles = [], children, fallback = null }) {
  const { user, hasAnyRole } = useAuth();

  if (!user) {
    return fallback;
  }

  const allowed = hasAnyRole(allowedRoles);

  if (!allowed) {
    if (fallback) return fallback;
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-800">
        <ShieldAlert className="w-10 h-10 mx-auto text-red-500 mb-2" />
        <h3 className="font-bold text-base">Restricted Access (BRD Rule 8)</h3>
        <p className="text-xs text-red-600 mt-1 max-w-md mx-auto">
          Your active role (<strong className="underline">{user.roles?.join(', ') || 'None'}</strong>) does not have permission to view this section.
          Requires: <strong>{allowedRoles.join(' or ')}</strong>.
        </p>
      </div>
    );
  }

  return children;
}
