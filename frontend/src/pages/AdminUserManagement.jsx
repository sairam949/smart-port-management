import React, { useState, useEffect } from 'react';
import { UserPlus, CheckCircle2, XCircle, RefreshCw, X } from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import {
  validatePersonName,
  validateEmail,
  validatePassword,
  extractApiError,
} from '../utils/validation';

export default function AdminUserManagement() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [selectedRole, setSelectedRole] = useState('OPERATIONS_OFFICER');
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get(API_ENDPOINTS.USERS.LIST),
        api.get(API_ENDPOINTS.AUTH.ROLES).catch(() => ({ data: [] })),
      ]);
      setUsers(usersRes.data);
      if (rolesRes.data?.length) setRoles(rolesRes.data);
    } catch (err) {
      toast.error('Failed to load user directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleStatus = async (user) => {
    try {
      const newStatus = !user.is_active;
      await api.patch(API_ENDPOINTS.USERS.UPDATE_STATUS(user.id, newStatus));
      setUsers(users.map((u) => (u.id === user.id ? { ...u, is_active: newStatus } : u)));
      toast.success(`${user.full_name} ${newStatus ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update user status');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const errs = {
      fullName: validatePersonName(fullName, 'Full name'),
      email: validateEmail(email),
      password: validatePassword(password, { minLength: 6 }),
    };
    if (errs.fullName || errs.email || errs.password) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setCreating(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.USERS.CREATE, {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role_names: [selectedRole],
        is_active: true,
      });
      toast.success(`Account created for ${fullName.trim()}`);
      setShowModal(false);
      setFullName('');
      setEmail('');
      setPassword('password123');
      fetchUsers();
    } catch (err) {
      setFormError(extractApiError(err, 'Error creating user'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Terminal Personnel</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create operator accounts and manage active system access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => {
              setFormError(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white text-xs font-medium transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    {u.full_name}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 font-mono">{u.email}</td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {u.roles?.map((r) => (
                        <span
                          key={r}
                          className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          {r.replace(/_/g, ' ')}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        u.is_active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {u.is_active ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3" /> Inactive
                        </>
                      )}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => handleToggleStatus(u)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        u.is_active
                          ? 'border-red-200 text-red-600 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Create Operator Account</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assign credentials and terminal role permissions.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: null }));
                  }}
                  placeholder="e.g. Captain James Cook"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.fullName ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Work Email</label>
                <input
                  type="email"
                  maxLength={120}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: null }));
                  }}
                  placeholder="cook@smartport.com"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.email ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Initial Password</label>
                <input
                  type="password"
                  maxLength={128}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: null }));
                  }}
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.password ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Role</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                >
                  {roles.length > 0 ? (
                    roles.map((r) => (
                      <option key={r.id} value={r.role_name}>
                        {r.role_name.replace(/_/g, ' ')}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="ADMIN">Port Administrator</option>
                      <option value="OPERATIONS_OFFICER">Operations Officer</option>
                      <option value="YARD_OPERATOR">Yard Operator</option>
                      <option value="GATE_OPERATOR">Gate Operator</option>
                      <option value="OPERATIONS_MANAGER">Operations Manager</option>
                    </>
                  )}
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
