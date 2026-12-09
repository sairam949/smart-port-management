import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  History,
  RefreshCw,
  User,
  Ship,
  X,
  FileSpreadsheet,
  ArrowRight,
  MapPin,
  Grid,
  Truck,
  CheckCircle2,
  Pencil,
} from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import {
  validateCode,
  validateWeightTons,
  validateTextLength,
  extractApiError,
} from '../utils/validation';

const LIFECYCLE_STEPS = [
  { key: 'INBOUND', label: 'Inbound' },
  { key: 'DISCHARGED', label: 'Discharged' },
  { key: 'IN_YARD', label: 'In Yard' },
  { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup' },
  { key: 'DEPARTED', label: 'Departed' },
];

export default function ContainerManagement({ onNavigate }) {
  const toast = useToast();
  const [containers, setContainers] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [vesselFilter, setVesselFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('vessel_id') || '';
  });

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [trackingModal, setTrackingModal] = useState(null);
  const [trackingData, setTrackingData] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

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
      if (vesselFilter) params.vessel_id = vesselFilter;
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
      // Optional for non-vessel roles
    }
  };

  useEffect(() => {
    fetchContainers();
  }, [statusFilter, vesselFilter]);

  useEffect(() => {
    fetchVessels();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchContainers();
  };

  const handleRegisterContainer = async (e) => {
    e.preventDefault();
    const errs = {
      containerNumber: validateCode(containerNumber, 'Container number', 4),
      weightTons: validateWeightTons(weightTons),
      cargoDesc: validateTextLength(cargoDesc, {
        label: 'Cargo description',
        required: false,
        max: 255,
      }),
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

  const handleOpenEditModal = (c) => {
    setFormError(null);
    setFieldErrors({});
    setVesselId(c.vessel_id || '');
    setContainerType(c.container_type || '40FT_DRY');
    setWeightTons(c.weight_tons || 20.0);
    setCargoDesc(c.cargo_description || '');
    setEditModal(c);
  };

  const handleSaveEditContainer = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    const errs = {
      weightTons: validateWeightTons(weightTons),
      cargoDesc: validateTextLength(cargoDesc, { label: 'Cargo description', required: false, max: 255 }),
    };
    if (errs.weightTons || errs.cargoDesc) {
      setFieldErrors(errs);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.patch(API_ENDPOINTS.CONTAINERS.UPDATE(editModal.id), {
        vessel_id: vesselId || null,
        container_type: containerType,
        weight_tons: parseFloat(weightTons),
        cargo_description: cargoDesc.trim() || null,
      });
      toast.success(`Updated ${editModal.container_number}`);
      setEditModal(null);
      fetchContainers();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to update container'));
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
        notes: statusNotes.trim() || undefined,
      });
      toast.success(`Status updated to ${targetStatus.replace(/_/g, ' ')}`);
      setStatusModal(null);
      fetchContainers();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status'));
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

  const handleTrackContainer = async (container) => {
    setTrackingModal(container);
    setTrackingData(null);
    setTrackingLoading(true);
    try {
      const res = await api.get(API_ENDPOINTS.CONTAINERS.TRACKING(container.id));
      setTrackingData(res.data);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load container tracking'));
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!containers.length) {
      toast.info('No containers to export');
      return;
    }
    const headers = ['Container Number', 'Vessel', 'Type', 'Weight (T)', 'Status', 'Cargo'];
    const lines = [
      headers.join(','),
      ...containers.map((c) =>
        [
          c.container_number,
          `"${(c.vessel_name || 'Shore-side').replace(/"/g, '""')}"`,
          c.container_type,
          c.weight_tons,
          c.status,
          `"${(c.cargo_description || 'General Cargo').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `container-manifest-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Container manifest exported');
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

  const activeVesselName = vessels.find((v) => v.id === vesselFilter)?.vessel_name;

  return (
    <div className="space-y-5">
      {/* Filter & Actions Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2 justify-end">
            {vesselFilter && (
              <button
                type="button"
                onClick={() => {
                  setVesselFilter('');
                  window.history.replaceState({}, '', '/containers');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
              >
                <span>Vessel: {activeVesselName || 'Filtered'}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>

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
                setFieldErrors({});
                setShowRegisterModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Register Container</span>
            </button>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setStatusFilter('')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === ''
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All
          </button>
          {LIFECYCLE_STEPS.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => setStatusFilter(st.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st.key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Containers Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Container Number</th>
                <th className="py-3 px-4 font-medium">Current Location</th>
                <th className="py-3 px-4 font-medium">Carrier Vessel</th>
                <th className="py-3 px-4 font-medium">Type & Weight</th>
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
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      <div>{c.container_number}</div>
                      <div className="text-[11px] font-sans font-normal text-slate-400 truncate max-w-[180px]">
                        {c.cargo_description || 'General Cargo'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{c.current_location || 'Shore-side'}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Ship className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{c.vessel_name || 'Shore-side'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                      <span className="font-medium text-slate-800">{c.container_type}</span> ·{' '}
                      {c.weight_tons}T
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
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleTrackContainer(c)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Track</span>
                      </button>
                      {c.status === 'DISCHARGED' && (
                        <button
                          type="button"
                          onClick={() => onNavigate?.('/yard')}
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1"
                        >
                          <span>Assign Slot</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      {c.status === 'READY_FOR_PICKUP' && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate?.(`/gate?container=${encodeURIComponent(c.container_number)}`)
                          }
                          className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 inline-flex items-center gap-1"
                        >
                          <span>Gate Out</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(c)}
                        className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center align-middle"
                        title="Edit Container Details"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenStatusModal(c)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      >
                        Status
                      </button>
                      <button
                        onClick={() => handleViewHistory(c)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1"
                        title="Status Audit History"
                      >
                        <History className="w-3 h-3 text-slate-500" />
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
                    if (fieldErrors.containerNumber)
                      setFieldErrors((p) => ({ ...p, containerNumber: null }));
                  }}
                  placeholder="e.g. MSCU-9928174"
                  className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                    fieldErrors.containerNumber
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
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
                  <label className="block font-medium text-slate-700 mb-1">
                    Gross Weight (Tons)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="100"
                    value={weightTons}
                    onChange={(e) => {
                      setWeightTons(e.target.value);
                      if (fieldErrors.weightTons)
                        setFieldErrors((p) => ({ ...p, weightTons: null }));
                    }}
                    className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.weightTons
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-300 focus:ring-maritime-sky/30'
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
                    fieldErrors.cargoDesc
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30'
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
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Register Container'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Container Details */}
      {editModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Edit Container Details</h4>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{editModal.container_number}</p>
              </div>
              <button
                onClick={() => setEditModal(null)}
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

            <form onSubmit={handleSaveEditContainer} className="space-y-3.5 text-xs" noValidate>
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
                    onChange={(e) => setWeightTons(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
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
                  onChange={(e) => setCargoDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Container Status with Visual Lifecycle Stepper */}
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

            <form onSubmit={handleSaveStatus} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-2">Select Target Stage</label>
                <div className="space-y-1.5">
                  {LIFECYCLE_STEPS.map((st, idx) => {
                    const isSelected = targetStatus === st.key;
                    const isCurrent = statusModal.status === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setTargetStatus(st.key)}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50 text-blue-900 font-semibold'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-slate-400">0{idx + 1}</span>
                          <span>{st.label}</span>
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            Current
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Audit Notes</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  placeholder="Optional transition notes..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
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
                      <div className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                      <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/80">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-slate-900">
                            {hr.previous_status
                              ? `${hr.previous_status.replace(/_/g, ' ')} → ${hr.new_status.replace(
                                  /_/g,
                                  ' '
                                )}`
                              : `Initial: ${hr.new_status.replace(/_/g, ' ')}`}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {new Date(hr.changed_at).toLocaleString()}
                          </span>
                        </div>
                        {hr.notes && <p className="text-xs text-slate-600 mt-1">{hr.notes}</p>}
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

      {/* Modal: 360° Container Tracking */}
      {trackingModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-2xl w-full shadow-xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 font-mono">
                    {trackingModal.container_number}
                  </h4>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${getStatusBadge(
                      trackingData?.container?.status || trackingModal.status
                    )}`}
                  >
                    {(trackingData?.container?.status || trackingModal.status).replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {trackingData?.container?.cargo_description || trackingModal.cargo_description || 'General Cargo'} ·{' '}
                  {trackingModal.container_type} · {trackingModal.weight_tons}T
                </p>
              </div>
              <button
                onClick={() => setTrackingModal(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-5">
              {trackingLoading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading live tracking telemetry...
                </div>
              ) : trackingData ? (
                <>
                  {/* 5-Stage Lifecycle Stepper */}
                  <div className="bg-slate-50 rounded-lg border border-slate-200 p-4">
                    <div className="grid grid-cols-5 gap-2">
                      {LIFECYCLE_STEPS.map((st, idx) => {
                        const activeIdx = LIFECYCLE_STEPS.findIndex(
                          (s) => s.key === trackingData.container.status
                        );
                        const isDone = idx <= activeIdx;
                        return (
                          <div key={st.key} className="text-center">
                            <div
                              className={`h-1.5 rounded-full mb-2 ${
                                isDone ? 'bg-blue-600' : 'bg-slate-200'
                              }`}
                            />
                            <div
                              className={`text-[11px] font-medium ${
                                idx === activeIdx
                                  ? 'text-blue-700 font-semibold'
                                  : isDone
                                  ? 'text-slate-800'
                                  : 'text-slate-400'
                              }`}
                            >
                              {st.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Location & Custody Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                        <Ship className="w-3.5 h-3.5 text-slate-400" />
                        <span>Carrier Vessel</span>
                      </div>
                      <div className="font-semibold text-slate-900">
                        {trackingData.vessel?.vessel_name || 'Shore-side'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {trackingData.vessel
                          ? `${trackingData.vessel.berth_number || 'Anchorage'} · ${trackingData.vessel.status}`
                          : 'No vessel assigned'}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                        <Grid className="w-3.5 h-3.5 text-slate-400" />
                        <span>Yard Position</span>
                      </div>
                      <div className="font-semibold font-mono text-slate-900">
                        {trackingData.active_allocation?.slot_code || 'Not in Yard'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {trackingData.active_allocation?.yard_zone || 'No active slot allocation'}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center gap-1.5 text-slate-500 font-medium mb-1">
                        <Truck className="w-3.5 h-3.5 text-slate-400" />
                        <span>Gate Dispatch</span>
                      </div>
                      <div className="font-semibold font-mono text-slate-900">
                        {trackingData.gate_transactions[0]?.truck_number || 'Pending'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {trackingData.gate_transactions[0]
                          ? `${trackingData.gate_transactions[0].driver_name} · ${
                              trackingData.gate_transactions[0].is_completed ? 'Departed' : 'At Gate'
                            }`
                          : 'No gate movement yet'}
                      </div>
                    </div>
                  </div>

                  {/* Yard & Gate History */}
                  {(trackingData.allocation_history.length > 0 ||
                    trackingData.gate_transactions.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="border border-slate-200 rounded-lg p-3.5">
                        <h5 className="font-semibold text-slate-800 mb-2">Yard Slot Movements</h5>
                        {trackingData.allocation_history.length === 0 ? (
                          <p className="text-[11px] text-slate-400">No yard allocations recorded.</p>
                        ) : (
                          <div className="space-y-2">
                            {trackingData.allocation_history.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center justify-between text-[11px] bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200/70"
                              >
                                <span className="font-mono font-semibold text-slate-900">
                                  {a.slot_code}
                                </span>
                                <span className="text-slate-500">
                                  {a.is_active ? 'Active' : 'Released'} ·{' '}
                                  {new Date(a.allocated_at).toLocaleDateString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="border border-slate-200 rounded-lg p-3.5">
                        <h5 className="font-semibold text-slate-800 mb-2">Gate Transactions</h5>
                        {trackingData.gate_transactions.length === 0 ? (
                          <p className="text-[11px] text-slate-400">No gate transactions recorded.</p>
                        ) : (
                          <div className="space-y-2">
                            {trackingData.gate_transactions.map((g) => (
                              <div
                                key={g.id}
                                className="flex items-center justify-between text-[11px] bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200/70"
                              >
                                <span className="font-mono font-semibold text-slate-900">
                                  {g.truck_number}
                                </span>
                                <span className="text-slate-500">
                                  {g.is_completed ? 'Exited' : 'Inside'} ·{' '}
                                  {new Date(g.gate_in_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Status Audit Trail */}
                  <div>
                    <h5 className="text-xs font-semibold text-slate-800 mb-3">
                      Status Audit Trail
                    </h5>
                    <div className="relative border-l border-slate-200 ml-3 pl-5 space-y-3">
                      {trackingData.status_history.map((hr) => (
                        <div key={hr.id} className="relative text-xs">
                          <div className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-white" />
                          <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/80">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">
                                {hr.previous_status
                                  ? `${hr.previous_status.replace(/_/g, ' ')} → ${hr.new_status.replace(/_/g, ' ')}`
                                  : `Registered: ${hr.new_status.replace(/_/g, ' ')}`}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {new Date(hr.changed_at).toLocaleString()}
                              </span>
                            </div>
                            {hr.notes && <p className="text-[11px] text-slate-600 mt-1">{hr.notes}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setTrackingModal(null)}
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
