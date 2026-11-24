import React, { useState, useEffect } from 'react';
import { Users, UserPlus, CheckCircle2, XCircle, Shield, RefreshCw } from 'lucide-react';
import api from '../api/client';

export default function AdminUserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // New user form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [selectedRole, setSelectedRole] = useState('OPERATIONS_OFFICER');
  const [formError, setFormError] = useState(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/users');
      setUsers(res.data);
    } catch (err) {
      console.error('Failed to load users:', err);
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
      await api.patch(`/api/users/${user.id}/status?is_active=${newStatus}`);
      setUsers(users.map(u => u.id === user.id ? { ...u, is_active: newStatus } : u));
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update user status');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    setFormError(null);
    try {
      await api.post('/api/users', {
        full_name: fullName,
        email,
        password,
        role_names: [selectedRole],
        is_active: true,
      });
      setShowModal(false);
      setFullName('');
      setEmail('');
      fetchUsers();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Error creating user');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Users className="w-5 h-5 text-maritime-sky" />
            <h3 className="text-lg font-bold text-maritime-navy">
              Port User Administration
            </h3>
            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-800">
              BRD Rule 12: Admin Only
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Create new port operators and manage active access status across terminal personnel.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs"
            title="Refresh Users"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center px-3.5 py-2 rounded-lg bg-maritime-sky text-white text-xs font-semibold hover:bg-opacity-90 shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5 mr-1.5" />
            Add User Account
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-maritime-cloud text-slate-600 border-b border-maritime-steel">
            <tr>
              <th className="py-2.5 px-3 font-semibold">User</th>
              <th className="py-2.5 px-3 font-semibold">Email</th>
              <th className="py-2.5 px-3 font-semibold">Assigned Roles</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-maritime-steel/60">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-maritime-ice/40 transition-colors">
                <td className="py-3 px-3 font-bold text-maritime-navy">
                  {u.full_name}
                </td>
                <td className="py-3 px-3 text-slate-600 font-mono">
                  {u.email}
                </td>
                <td className="py-3 px-3">
                  <div className="flex flex-wrap gap-1">
                    {u.roles?.map((r) => (
                      <span key={r} className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        {r.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    u.is_active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {u.is_active ? (
                      <><CheckCircle2 className="w-3 h-3 mr-1" /> Active</>
                    ) : (
                      <><XCircle className="w-3 h-3 mr-1" /> Deactivated</>
                    )}
                  </span>
                </td>
                <td className="py-3 px-3 text-right">
                  <button
                    onClick={() => handleToggleStatus(u)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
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

      {/* Create User Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-3">Create Port User</h4>
            
            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Captain James Cook"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cook@smartport.com"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initial Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Assignment</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-medium"
                >
                  <option value="ADMIN">Port Administrator</option>
                  <option value="OPERATIONS_OFFICER">Operations Officer</option>
                  <option value="YARD_OPERATOR">Yard Operator</option>
                  <option value="GATE_OPERATOR">Gate Operator</option>
                  <option value="OPERATIONS_MANAGER">Operations Manager</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
                >
                  {creating ? 'Saving...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
