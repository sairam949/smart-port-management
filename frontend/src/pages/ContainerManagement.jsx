import React, { useState, useEffect } from 'react';
import { Plus, Search, History, RefreshCw, User, Ship, X } from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import {
  validateCode,
  validateWeightTons,
  validateTextLength,
  extractApiError,
} from '../utils/validation';

export default function ContainerManagement() {
  const toast = useToast();
  const [containers, setContainers] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [statusModal, setStatusModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [containerNumber, setContainerNumber] = useState('');
  const [vesselId, setVesselId] = useState('');
  const [containerType, setContainerType] = useState('40FT_DRY');
  const [weightTons, setWeightTons] = useState(20.0);
  const [cargoDesc, setCargoDesc] = useState('');
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [targetStatus, setTargetStatus] = useState('DISCHARGED');
  const [statusNotes, setStatusNotes] = useState('');

  const fetchContainers = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;
      const res = await api.get(API_ENDPOINTS.CONTAINERS.LIST, { params });
      setContainers(res.data);
    } catch (err) {
      toast.error('Failed to load containers');
    } finally {
      setLoading(false);
    }
  };

  const fetchVessels = async () => {
    try {
      const res = await api.get(API_ENDPOINTS.VESSELS.LIST);
      setVessels(res.data);
    } catch (err) {
      // Non-critical if user role cannot list vessels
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
    const errs = {
      containerNumber: validateCode(containerNumber, 'Container number', 4),
      weightTons: validateWeightTons(weightTons),
      cargoDesc: validateTextLength(cargoDesc, { label: 'Cargo description', required: false, max: 255 }),
    };
    if (errs.containerNumber || errs.weightTons || errs.cargoDesc) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.CONTAINERS.CREATE, {
        container_number: containerNumber.trim().toUpperCase(),
        vessel_id: vesselId || null,
        container_type: containerType,
        weight_tons: parseFloat(weightTons),
        cargo_description: cargoDesc.trim() || null,
        status: 'INBOUND',
      });
      setShowRegisterModal(false);
      setContainerNumber('');
      setCargoDesc('');
      toast.success('Container manifest registered');
      fetchContainers();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to register container'));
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
      await api.patch(API_ENDPOINTS.CONTAINERS.UPDATE_STATUS(statusModal.id), {
        new_status: targetStatus,
        notes: statusNotes || undefined,
      });
      toast.success(`Status updated to ${targetStatus.replace(/_/g, ' ')}`);
      setStatusModal(null);
      fetchContainers();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update status');
    }
  };

  const handleViewHistory = async (container) => {
    setHistoryModal(container);
    setHistoryLoading(true);
    try {
      const res = await api.get(API_ENDPOINTS.CONTAINERS.HISTORY(container.id));
      setHistoryRecords(res.data);
    } catch (err) {
      toast.error('Failed to load status history');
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
    <div className="space-y-5">
      {/* Filter & Actions Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search container number..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30 focus:border-maritime-sky"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 justify-end">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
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
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => {
              setFormError(null);
              setShowRegisterModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Register Container</span>
          </button>
        </div>
      </div>

      {/* Containers Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Container Number</th>
                <th className="py-3 px-4 font-medium">Carrier Vessel</th>
                <th className="py-3 px-4 font-medium">Type & Weight</th>
                <th className="py-3 px-4 font-medium">Cargo Description</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {containers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    {loading ? 'Loading containers...' : 'No containers found matching criteria.'}
                  </td>
                </tr>
              ) : (
                containers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-maritime-navy">
                      {c.container_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Ship className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{c.vessel_name || 'Shore-side'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                      <span className="font-medium text-slate-800">{c.container_type}</span> · {c.weight_tons}T
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 truncate max-w-xs">
                      {c.cargo_description || 'General Cargo'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadge(
                          c.status
                        )}`}
                      >
                        {c.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handleOpenStatusModal(c)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      >
                        Update Status
                      </button>
                      <button
                        onClick={() => handleViewHistory(c)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1"
                      >
                        <History className="w-3 h-3 text-slate-500" />
                        <span>History</span>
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
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Register Container</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add a new cargo unit to the terminal manifest.
                </p>
              </div>
              <button
                onClick={() => setShowRegisterModal(false)}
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

            <form onSubmit={handleRegisterContainer} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Container Number</label>
                <input
                  type="text"
                  maxLength={50}
                  value={containerNumber}
                  onChange={(e) => {
                    setContainerNumber(e.target.value);
                    if (fieldErrors.containerNumber) setFieldErrors((p) => ({ ...p, containerNumber: null }));
                  }}
                  placeholder="e.g. MSCU-9928174"
                  className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                    fieldErrors.containerNumber ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                  }`}
                />
                {fieldErrors.containerNumber && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.containerNumber}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Carrier Vessel</label>
                <select
                  value={vesselId}
                  onChange={(e) => setVesselId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                >
                  <option value="">Shore-side / Unassigned</option>
                  {vessels.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.vessel_name} ({v.vessel_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={containerType}
                    onChange={(e) => setContainerType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  >
                    <option value="20FT_DRY">20ft Standard Dry</option>
                    <option value="40FT_DRY">40ft High Cube</option>
                    <option value="REEFER">Refrigerated (Reefer)</option>
                    <option value="HAZMAT">Dangerous Goods (Hazmat)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Gross Weight (Tons)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    value={weightTons}
                    onChange={(e) => {
                      setWeightTons(e.target.value);
                      if (fieldErrors.weightTons) setFieldErrors((p) => ({ ...p, weightTons: null }));
                    }}
                    className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.weightTons ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                    }`}
                  />
                  {fieldErrors.weightTons && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.weightTons}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Cargo Description</label>
                <input
                  type="text"
                  maxLength={255}
                  value={cargoDesc}
                  onChange={(e) => {
                    setCargoDesc(e.target.value);
                    if (fieldErrors.cargoDesc) setFieldErrors((p) => ({ ...p, cargoDesc: null }));
                  }}
                  placeholder="e.g. Telecommunication Equipment"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.cargoDesc ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.cargoDesc && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.cargoDesc}</p>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Register Container'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Container Status */}
      {statusModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Update Container Status</h4>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  {statusModal.container_number}
                </p>
              </div>
              <button
                onClick={() => setStatusModal(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStatus} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Target Stage</label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                >
                  <option value="INBOUND">Inbound (Vessel en route)</option>
                  <option value="DISCHARGED">Discharged (Unloaded at berth)</option>
                  <option value="IN_YARD">In Yard (Allocated in block)</option>
                  <option value="READY_FOR_PICKUP">Ready for Pickup (Cleared for dispatch)</option>
                  <option value="DEPARTED">Departed (Gate-Out completed)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  placeholder="Optional transition notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium"
                >
                  Save Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Status Audit History */}
      {historyModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-lg w-full shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Status History</h4>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {historyModal.container_number}
                </p>
              </div>
              <button
                onClick={() => setHistoryModal(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4">
              {historyLoading ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Loading status history...
                </div>
              ) : historyRecords.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No status transitions recorded.
                </div>
              ) : (
                <div className="relative border-l border-slate-200 ml-3 pl-5 space-y-4">
                  {historyRecords.map((hr) => (
                    <div key={hr.id} className="relative">
                      <div className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-maritime-sky ring-4 ring-white" />
                      <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/80">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-slate-900">
                            {hr.previous_status
                              ? `${hr.previous_status.replace(/_/g, ' ')} → ${hr.new_status.replace(/_/g, ' ')}`
                              : `Initial: ${hr.new_status.replace(/_/g, ' ')}`}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {new Date(hr.changed_at).toLocaleString()}
                          </span>
                        </div>
                        {hr.notes && (
                          <p className="text-xs text-slate-600 mt-1">{hr.notes}</p>
                        )}
                        <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center text-[11px] text-slate-500 gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{hr.operator_name || 'System'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setHistoryModal(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
