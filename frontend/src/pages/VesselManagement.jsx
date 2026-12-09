import React, { useState, useEffect } from 'react';
import { Ship, Plus, Search, RefreshCw, Trash2, X, Anchor, Pencil } from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { validateCode, validateTextLength, extractApiError } from '../utils/validation';

const BERTHS = ['Berth 01', 'Berth 02', 'Berth 03', 'Berth 04'];

export default function VesselManagement({ onNavigate }) {
  const toast = useToast();
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [statusUpdateModal, setStatusUpdateModal] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [vesselCode, setVesselCode] = useState('');
  const [vesselName, setVesselName] = useState('');
  const [berthNumber, setBerthNumber] = useState('Berth 01');
  const [vesselStatus, setVesselStatus] = useState('SCHEDULED');
  const [eta, setEta] = useState('');
  const [etd, setEtd] = useState('');
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchVessels = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;
      const res = await api.get(API_ENDPOINTS.VESSELS.LIST, { params });
      setVessels(res.data);
    } catch (err) {
      toast.error('Failed to load vessel schedules');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVessels();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchVessels();
  };

  const handleRegisterVessel = async (e) => {
    e.preventDefault();
    const errs = {
      vesselCode: validateCode(vesselCode, 'Vessel code', 3),
      vesselName: validateTextLength(vesselName, {
        label: 'Vessel name',
        required: true,
        min: 2,
        max: 100,
      }),
      etd:
        eta && etd && new Date(etd) < new Date(eta)
          ? 'ETD cannot be earlier than ETA.'
          : null,
    };
    if (errs.vesselCode || errs.vesselName || errs.etd) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.VESSELS.CREATE, {
        vessel_code: vesselCode.trim().toUpperCase(),
        vessel_name: vesselName.trim(),
        berth_number: berthNumber,
        status: vesselStatus,
        eta: eta ? new Date(eta).toISOString() : undefined,
        etd: etd ? new Date(etd).toISOString() : undefined,
      });
      setShowModal(false);
      setVesselCode('');
      setVesselName('');
      setEta('');
      setEtd('');
      toast.success('Vessel schedule registered');
      fetchVessels();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to register vessel'));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!statusUpdateModal) return;
    try {
      await api.patch(API_ENDPOINTS.VESSELS.UPDATE(statusUpdateModal.id), { status: newStatus });
      toast.success(`Vessel moved to ${newStatus}`);
      setStatusUpdateModal(null);
      fetchVessels();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update vessel status'));
    }
  };

  const toDateTimeLocal = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleOpenEditModal = (v) => {
    setFormError(null);
    setFieldErrors({});
    setVesselName(v.vessel_name);
    setBerthNumber(v.berth_number || 'Berth 01');
    setEta(toDateTimeLocal(v.eta));
    setEtd(toDateTimeLocal(v.etd));
    setEditModal(v);
  };

  const handleSaveEditVessel = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    const errs = {
      vesselName: validateTextLength(vesselName, { label: 'Vessel name', required: true, min: 2, max: 100 }),
      etd: eta && etd && new Date(etd) < new Date(eta) ? 'ETD cannot be earlier than ETA.' : null,
    };
    if (errs.vesselName || errs.etd) {
      setFieldErrors(errs);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.patch(API_ENDPOINTS.VESSELS.UPDATE(editModal.id), {
        vessel_name: vesselName.trim(),
        berth_number: berthNumber,
        eta: eta ? new Date(eta).toISOString() : undefined,
        etd: etd ? new Date(etd).toISOString() : undefined,
      });
      toast.success('Vessel details updated');
      setEditModal(null);
      fetchVessels();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to update vessel'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteVessel = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.delete(API_ENDPOINTS.VESSELS.DELETE(deleteTarget.id));
      toast.success(res.data.message || 'Vessel deleted');
      setDeleteTarget(null);
      fetchVessels();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete vessel'));
    }
  };

  const getStatusBadge = (st) => {
    switch (st) {
      case 'BERTHED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'ARRIVED':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'SCHEDULED':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'DEPARTED':
        return 'bg-slate-100 text-slate-600 border-slate-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const formatSchedule = (dt) => {
    if (!dt) return '—';
    return new Date(dt).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Berth Allocation Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {BERTHS.map((berth) => {
          const occupant = vessels.find(
            (v) => v.berth_number === berth && (v.status === 'BERTHED' || v.status === 'ARRIVED')
          );
          return (
            <div
              key={berth}
              className={`bg-white rounded-xl border p-3.5 ${
                occupant ? 'border-slate-200 border-l-[3px] border-l-blue-600' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Anchor className="w-3.5 h-3.5 text-slate-400" />
                  {berth}
                </span>
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                    occupant
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {occupant ? occupant.status : 'Available'}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-600 truncate">
                {occupant ? occupant.vessel_name : 'Open for berthing'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter & Actions Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vessel code or name..."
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
            <option value="SCHEDULED">Scheduled</option>
            <option value="ARRIVED">Arrived</option>
            <option value="BERTHED">Berthed</option>
            <option value="DEPARTED">Departed</option>
          </select>

          <button
            onClick={fetchVessels}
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
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Register Vessel</span>
          </button>
        </div>
      </div>

      {/* Vessels Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Vessel Code</th>
                <th className="py-3 px-4 font-medium">Vessel Name</th>
                <th className="py-3 px-4 font-medium">Berth</th>
                <th className="py-3 px-4 font-medium">ETA</th>
                <th className="py-3 px-4 font-medium">ETD</th>
                <th className="py-3 px-4 font-medium">Cargo</th>
                <th className="py-3 px-4 font-medium">Stage</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vessels.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    {loading ? 'Loading vessel schedules...' : 'No vessels found matching criteria.'}
                  </td>
                </tr>
              ) : (
                vessels.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {v.vessel_code}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <Ship className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{v.vessel_name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {v.berth_number || 'Awaiting Berth'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatSchedule(v.eta)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatSchedule(v.etd)}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      <button
                        type="button"
                        onClick={() => onNavigate?.(`/containers?vessel_id=${v.id}`)}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {v.container_count} units
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadge(
                          v.status
                        )}`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => handleOpenEditModal(v)}
                        className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center align-middle"
                        title="Edit Vessel Details"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setStatusUpdateModal(v)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      >
                        Update Stage
                      </button>
                      <button
                        onClick={() => setDeleteTarget(v)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors inline-flex items-center align-middle"
                        title="Delete Vessel"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Register Vessel */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Register Vessel Schedule</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add carrier vessel and assign an operational berth.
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

            <form onSubmit={handleRegisterVessel} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vessel Code</label>
                <input
                  type="text"
                  maxLength={50}
                  value={vesselCode}
                  onChange={(e) => {
                    setVesselCode(e.target.value);
                    if (fieldErrors.vesselCode) setFieldErrors((p) => ({ ...p, vesselCode: null }));
                  }}
                  placeholder="e.g. V-HAPAG-ALB"
                  className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                    fieldErrors.vesselCode
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                  }`}
                />
                {fieldErrors.vesselCode && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.vesselCode}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Vessel Name</label>
                <input
                  type="text"
                  maxLength={100}
                  value={vesselName}
                  onChange={(e) => {
                    setVesselName(e.target.value);
                    if (fieldErrors.vesselName) setFieldErrors((p) => ({ ...p, vesselName: null }));
                  }}
                  placeholder="e.g. Hapag-Lloyd Al-Jmeliyah"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.vesselName
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30 focus:border-maritime-sky'
                  }`}
                />
                {fieldErrors.vesselName && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.vesselName}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Berth</label>
                  <select
                    value={berthNumber}
                    onChange={(e) => setBerthNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  >
                    <option value="Berth 01">Berth 01 (Deepwater)</option>
                    <option value="Berth 02">Berth 02 (Container)</option>
                    <option value="Berth 03">Berth 03 (Feeder)</option>
                    <option value="Berth 04">Berth 04 (Bulk)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Initial Stage</label>
                  <select
                    value={vesselStatus}
                    onChange={(e) => setVesselStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  >
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="ARRIVED">Arrived</option>
                    <option value="BERTHED">Berthed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ETA (Optional)</label>
                  <input
                    type="datetime-local"
                    value={eta}
                    onChange={(e) => setEta(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ETD (Optional)</label>
                  <input
                    type="datetime-local"
                    value={etd}
                    onChange={(e) => {
                      setEtd(e.target.value);
                      if (fieldErrors.etd) setFieldErrors((p) => ({ ...p, etd: null }));
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                      fieldErrors.etd ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                    }`}
                  />
                  {fieldErrors.etd && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.etd}</p>
                  )}
                </div>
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
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Register Vessel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Vessel Status */}
      {statusUpdateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-sm w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Update Vessel Stage</h4>
                <p className="text-xs text-slate-500 mt-0.5">{statusUpdateModal.vessel_name}</p>
              </div>
              <button
                onClick={() => setStatusUpdateModal(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {['SCHEDULED', 'ARRIVED', 'BERTHED', 'DEPARTED'].map((st) => (
                <button
                  key={st}
                  onClick={() => handleUpdateStatus(st)}
                  className={`w-full py-2.5 px-3.5 rounded-lg border text-xs font-medium text-left flex items-center justify-between transition-colors ${
                    statusUpdateModal.status === st
                      ? 'border-blue-500 bg-blue-50 text-blue-900 font-semibold'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span>{st}</span>
                  {statusUpdateModal.status === st && (
                    <span className="text-[11px] text-blue-600">Current</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Vessel Details */}
      {editModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Edit Vessel Details</h4>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{editModal.vessel_code}</p>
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

            <form onSubmit={handleSaveEditVessel} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vessel Name</label>
                <input
                  type="text"
                  maxLength={100}
                  value={vesselName}
                  onChange={(e) => setVesselName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                />
                {fieldErrors.vesselName && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.vesselName}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Assigned Berth</label>
                <select
                  value={berthNumber}
                  onChange={(e) => setBerthNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                >
                  <option value="Berth 01">Berth 01 (Deepwater)</option>
                  <option value="Berth 02">Berth 02 (Container)</option>
                  <option value="Berth 03">Berth 03 (Feeder)</option>
                  <option value="Berth 04">Berth 04 (Bulk)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ETA</label>
                  <input
                    type="datetime-local"
                    value={eta}
                    onChange={(e) => setEta(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ETD</label>
                  <input
                    type="datetime-local"
                    value={etd}
                    onChange={(e) => {
                      setEtd(e.target.value);
                      if (fieldErrors.etd) setFieldErrors((p) => ({ ...p, etd: null }));
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                  {fieldErrors.etd && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.etd}</p>
                  )}
                </div>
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

      {/* Modal: Confirm Delete Vessel */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-sm w-full shadow-xl">
            <h4 className="text-sm font-semibold text-slate-900">Remove Vessel Record</h4>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Delete <strong className="text-slate-800">{deleteTarget.vessel_name}</strong>? All{' '}
              {deleteTarget.container_count || 0} associated container records will remain preserved in the manifest.
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteVessel}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium"
              >
                Delete Vessel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
