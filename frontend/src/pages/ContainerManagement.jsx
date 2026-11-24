import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Search, 
  History, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  User, 
  Ship,
  X
} from 'lucide-react';
import api from '../api/client';

export default function ContainerManagement() {
  const [containers, setContainers] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Modals
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [statusModal, setStatusModal] = useState(null); // container object
  const [historyModal, setHistoryModal] = useState(null); // container object
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form states
  const [containerNumber, setContainerNumber] = useState('');
  const [vesselId, setVesselId] = useState('');
  const [containerType, setContainerType] = useState('40FT_DRY');
  const [weightTons, setWeightTons] = useState(20.0);
  const [cargoDesc, setCargoDesc] = useState('');
  const [initialStatus, setInitialStatus] = useState('INBOUND');
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Status update state
  const [targetStatus, setTargetStatus] = useState('DISCHARGED');
  const [statusNotes, setStatusNotes] = useState('');

  const fetchContainers = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;
      const res = await api.get('/api/containers', { params });
      setContainers(res.data);
    } catch (err) {
      console.error('Failed to fetch containers:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchVessels = async () => {
    try {
      const res = await api.get('/api/vessels');
      setVessels(res.data);
    } catch (err) {
      console.error('Failed to fetch vessels:', err);
    }
  };

  useEffect(() => {
    fetchContainers();
    fetchVessels();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchContainers();
  };

  const handleRegisterContainer = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/api/containers', {
        container_number: containerNumber,
        vessel_id: vesselId || null,
        container_type: containerType,
        weight_tons: parseFloat(weightTons),
        cargo_description: cargoDesc,
        status: initialStatus,
      });
      setShowRegisterModal(false);
      setContainerNumber('');
      setCargoDesc('');
      fetchContainers();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to register container');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenStatusModal = (container) => {
    setStatusModal(container);
    setTargetStatus(container.status);
    setStatusNotes('');
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    try {
      await api.patch(`/api/containers/${statusModal.id}/status`, {
        new_status: targetStatus,
        notes: statusNotes || undefined,
      });
      setStatusModal(null);
      fetchContainers();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update status');
    }
  };

  const handleViewHistory = async (container) => {
    setHistoryModal(container);
    setHistoryLoading(true);
    try {
      const res = await api.get(`/api/containers/${container.id}/history`);
      setHistoryRecords(res.data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const getStatusBadge = (st) => {
    switch (st) {
      case 'INBOUND':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'DISCHARGED':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      case 'IN_YARD':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'READY_FOR_PICKUP':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'DEPARTED':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Package className="w-5 h-5 text-maritime-sky" />
              <h3 className="text-lg font-bold text-maritime-navy">
                Container Manifest & Lifecycle Tracking
              </h3>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                BRD Section 5.3
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Maintain cargo records and monitor real-time container progression from discharge to gate clearance.
            </p>
          </div>

          <button
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-maritime-sky text-white text-xs font-semibold hover:bg-opacity-90 shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Register Container (Rule 2)
          </button>
        </div>

        {/* Filter Bar */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search container number..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud text-xs focus:outline-none focus:ring-1 focus:ring-maritime-sky"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-maritime-cloud border border-maritime-steel hover:bg-slate-100 text-xs font-medium text-slate-700"
            >
              Search
            </button>
          </form>

          <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="INBOUND">Inbound</option>
              <option value="DISCHARGED">Discharged</option>
              <option value="IN_YARD">In Yard</option>
              <option value="READY_FOR_PICKUP">Ready for Pickup</option>
              <option value="DEPARTED">Departed</option>
            </select>

            <button
              onClick={fetchContainers}
              disabled={loading}
              className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Containers Table */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-maritime-cloud text-slate-600 border-b border-maritime-steel">
              <tr>
                <th className="py-3 px-4 font-semibold">Container Number (Rule 2)</th>
                <th className="py-3 px-4 font-semibold">Vessel Assignment</th>
                <th className="py-3 px-4 font-semibold">Type & Weight</th>
                <th className="py-3 px-4 font-semibold">Cargo Description</th>
                <th className="py-3 px-4 font-semibold">Current Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maritime-steel/60">
              {containers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No containers found matching criteria.
                  </td>
                </tr>
              ) : (
                containers.map((c) => (
                  <tr key={c.id} className="hover:bg-maritime-ice/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-maritime-sky">
                      {c.container_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 flex items-center space-x-1.5">
                      <Ship className="w-3.5 h-3.5 text-slate-400" />
                      <span>{c.vessel_name || 'Shore-side'}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <span className="font-semibold">{c.container_type}</span> ({c.weight_tons} T)
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 truncate max-w-xs">
                      {c.cargo_description || 'General Cargo'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(c.status)}`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenStatusModal(c)}
                        className="px-2.5 py-1 rounded text-[11px] font-medium border border-maritime-steel bg-maritime-cloud hover:bg-slate-100 text-maritime-navy"
                      >
                        Change Status
                      </button>
                      <button
                        onClick={() => handleViewHistory(c)}
                        className="px-2.5 py-1 rounded text-[11px] font-medium border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 inline-flex items-center"
                        title="Audit Log (Rule 9)"
                      >
                        <History className="w-3 h-3 mr-1" />
                        Audit History
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Register Container */}
      {showRegisterModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">Register Container Unit</h4>
            <p className="text-xs text-slate-500 mb-4">Enforces unique container identifier per BRD Rule 2.</p>

            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            <form onSubmit={handleRegisterContainer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Container Number (Unique - Rule 2)
                </label>
                <input
                  type="text"
                  required
                  value={containerNumber}
                  onChange={(e) => setContainerNumber(e.target.value)}
                  placeholder="e.g. MSCU-9928174"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono uppercase"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Associated Carrier Vessel</label>
                <select
                  value={vesselId}
                  onChange={(e) => setVesselId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                >
                  <option value="">None / Shore-side Unassigned</option>
                  {vessels.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vessel_name} ({v.vessel_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Container Type</label>
                  <select
                    value={containerType}
                    onChange={(e) => setContainerType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  >
                    <option value="20FT_DRY">20ft Standard Dry</option>
                    <option value="40FT_DRY">40ft High Cube</option>
                    <option value="REEFER">Refrigerated (Reefer)</option>
                    <option value="HAZMAT">Dangerous Goods (Hazmat)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gross Weight (Tons)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={weightTons}
                    onChange={(e) => setWeightTons(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cargo Description</label>
                <input
                  type="text"
                  value={cargoDesc}
                  onChange={(e) => setCargoDesc(e.target.value)}
                  placeholder="e.g. Telecommunication Equipment"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
                >
                  {saving ? 'Registering...' : 'Register Container'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Container Status */}
      {statusModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">Update Container Status</h4>
            <p className="text-xs text-slate-500 mb-4">
              Transition unit <strong className="font-mono text-maritime-sky">{statusModal.container_number}</strong>. This event is automatically audited per <strong>BRD Rule 9</strong>.
            </p>

            <form onSubmit={handleSaveStatus} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Status Stage</label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-medium"
                >
                  <option value="INBOUND">Inbound (Vessel en route)</option>
                  <option value="DISCHARGED">Discharged (Unloaded at berth)</option>
                  <option value="IN_YARD">In Yard (Allocated in block)</option>
                  <option value="READY_FOR_PICKUP">Ready for Pickup (Cleared for dispatch)</option>
                  <option value="DEPARTED">Departed (Gate-Out completed)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Audit Notes / Reason</label>
                <textarea
                  rows={2}
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  placeholder="e.g. Quayside crane unloaded container to shore transfer..."
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90"
                >
                  Commit Status Transition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Container Audit History (Rule 9) */}
      {historyModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-lg w-full shadow-lg max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-maritime-steel">
              <div>
                <h4 className="text-base font-bold text-maritime-navy">
                  Status Audit Trail
                </h4>
                <p className="text-xs text-slate-500 font-mono">
                  {historyModal.container_number} • <span className="text-maritime-sky">BRD Rule 9 Compliance</span>
                </p>
              </div>
              <button
                onClick={() => setHistoryModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-maritime-cloud"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {historyLoading ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-maritime-sky" />
                  Loading audit log records...
                </div>
              ) : historyRecords.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No status transition records found.
                </div>
              ) : (
                <div className="relative border-l-2 border-maritime-steel ml-4 pl-4 space-y-4">
                  {historyRecords.map((hr) => (
                    <div key={hr.id} className="relative group">
                      <div className="absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full bg-maritime-sky border-2 border-white"></div>
                      <div className="bg-maritime-cloud rounded-lg p-3 border border-maritime-steel">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-maritime-navy">
                            {hr.previous_status ? `${hr.previous_status} ➔ ${hr.new_status}` : `Initial: ${hr.new_status}`}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {new Date(hr.changed_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 italic">
                          "{hr.notes || 'Status updated'}"
                        </p>
                        <div className="mt-2 pt-2 border-t border-maritime-steel/40 flex items-center text-[10px] text-slate-500">
                          <User className="w-3 h-3 mr-1 text-slate-400" />
                          <span>Logged by: <strong>{hr.operator_name || 'System'}</strong></span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-maritime-steel flex justify-end">
              <button
                onClick={() => setHistoryModal(null)}
                className="px-4 py-1.5 rounded-lg border border-maritime-steel text-xs font-semibold text-slate-600 hover:bg-maritime-cloud"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
