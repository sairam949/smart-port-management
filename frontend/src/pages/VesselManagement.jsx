import React, { useState, useEffect } from 'react';
import { Ship, Plus, Search, Calendar, Anchor, AlertCircle, RefreshCw, Trash2, ArrowRight } from 'lucide-react';
import api from '../api/client';

export default function VesselManagement() {
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [statusUpdateModal, setStatusUpdateModal] = useState(null); // vessel object

  // Form states
  const [vesselCode, setVesselCode] = useState('');
  const [vesselName, setVesselName] = useState('');
  const [berthNumber, setBerthNumber] = useState('Berth 01');
  const [vesselStatus, setVesselStatus] = useState('SCHEDULED');
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchVessels = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;
      const res = await api.get('/api/vessels', { params });
      setVessels(res.data);
    } catch (err) {
      console.error('Failed to fetch vessels:', err);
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
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/api/vessels', {
        vessel_code: vesselCode,
        vessel_name: vesselName,
        berth_number: berthNumber,
        status: vesselStatus,
      });
      setShowModal(false);
      setVesselCode('');
      setVesselName('');
      fetchVessels();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to register vessel');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!statusUpdateModal) return;
    try {
      await api.patch(`/api/vessels/${statusUpdateModal.id}`, { status: newStatus });
      setStatusUpdateModal(null);
      fetchVessels();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update vessel status');
    }
  };

  const handleDeleteVessel = async (vessel) => {
    if (confirm(`Delete vessel "${vessel.vessel_name}"? Notice: All ${vessel.container_count || 0} associated container records will be preserved (BRD Rule 7).`)) {
      try {
        const res = await api.delete(`/api/vessels/${vessel.id}`);
        alert(res.data.message);
        fetchVessels();
      } catch (err) {
        alert(err.response?.data?.detail || 'Failed to delete vessel');
      }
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

  return (
    <div className="space-y-6">
      {/* Top Banner & Actions */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Ship className="w-5 h-5 text-maritime-sky" />
              <h3 className="text-lg font-bold text-maritime-navy">
                Vessel Schedule & Berth Operations
              </h3>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                BRD Section 5.2
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Capture vessel arrivals, manage berthing allocations, and track carrier operational stages.
            </p>
          </div>

          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-maritime-sky text-white text-xs font-semibold hover:bg-opacity-90 shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Register Vessel Arrival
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
                placeholder="Search code or vessel name..."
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
              <option value="SCHEDULED">Scheduled</option>
              <option value="ARRIVED">Arrived</option>
              <option value="BERTHED">Berthed</option>
              <option value="DEPARTED">Departed</option>
            </select>

            <button
              onClick={fetchVessels}
              disabled={loading}
              className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Vessels Table */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-maritime-cloud text-slate-600 border-b border-maritime-steel">
              <tr>
                <th className="py-3 px-4 font-semibold">Vessel Code (Rule 1)</th>
                <th className="py-3 px-4 font-semibold">Vessel Name</th>
                <th className="py-3 px-4 font-semibold">Assigned Berth</th>
                <th className="py-3 px-4 font-semibold">Cargo (Containers)</th>
                <th className="py-3 px-4 font-semibold">Status Stage</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maritime-steel/60">
              {vessels.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No vessels found matching criteria.
                  </td>
                </tr>
              ) : (
                vessels.map((v) => (
                  <tr key={v.id} className="hover:bg-maritime-ice/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-maritime-sky">
                      {v.vessel_code}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-maritime-navy">
                      {v.vessel_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      {v.berth_number || 'Awaiting Berth'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <span className="font-semibold text-maritime-navy">{v.container_count}</span> units
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(v.status)}`}>
                        {v.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => setStatusUpdateModal(v)}
                        className="px-2.5 py-1 rounded text-[11px] font-medium border border-maritime-steel bg-maritime-cloud hover:bg-slate-100 text-maritime-navy"
                      >
                        Advance Stage
                      </button>
                      <button
                        onClick={() => handleDeleteVessel(v)}
                        className="p-1 rounded text-red-500 hover:bg-red-50 transition-colors inline-flex items-center"
                        title="Delete Vessel (Rule 7: Retains Containers)"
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
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">Register Vessel Schedule</h4>
            <p className="text-xs text-slate-500 mb-4">Captures carrier identity and berth allocation.</p>

            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            <form onSubmit={handleRegisterVessel} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Vessel Code (Unique ID - Rule 1)
                </label>
                <input
                  type="text"
                  required
                  value={vesselCode}
                  onChange={(e) => setVesselCode(e.target.value)}
                  placeholder="e.g. V-HAPAG-ALB"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vessel Name</label>
                <input
                  type="text"
                  required
                  value={vesselName}
                  onChange={(e) => setVesselName(e.target.value)}
                  placeholder="e.g. Hapag-Lloyd Al-Jmeliyah"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Berth Allocation</label>
                  <select
                    value={berthNumber}
                    onChange={(e) => setBerthNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  >
                    <option value="Berth 01">Berth 01 (Deepwater)</option>
                    <option value="Berth 02">Berth 02 (Container)</option>
                    <option value="Berth 03">Berth 03 (Feeder)</option>
                    <option value="Berth 04">Berth 04 (Bulk)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Initial Status</label>
                  <select
                    value={vesselStatus}
                    onChange={(e) => setVesselStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-medium"
                  >
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="ARRIVED">Arrived</option>
                    <option value="BERTHED">Berthed</option>
                  </select>
                </div>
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
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
                >
                  {saving ? 'Registering...' : 'Register Vessel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Advance Vessel Status */}
      {statusUpdateModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-sm w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">Update Vessel Stage</h4>
            <p className="text-xs text-slate-500 mb-4">
              Select new operational stage for <strong>{statusUpdateModal.vessel_name}</strong>.
            </p>

            <div className="space-y-2">
              {['SCHEDULED', 'ARRIVED', 'BERTHED', 'DEPARTED'].map((st) => (
                <button
                  key={st}
                  onClick={() => handleUpdateStatus(st)}
                  className={`w-full py-2.5 px-3 rounded-lg border text-xs font-bold text-left flex items-center justify-between transition-all ${
                    statusUpdateModal.status === st
                      ? 'border-maritime-sky bg-maritime-ice text-maritime-navy'
                      : 'border-maritime-steel bg-maritime-cloud hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span>{st}</span>
                  {statusUpdateModal.status === st && <span className="text-[10px] text-maritime-sky">Current</span>}
                </button>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-maritime-steel flex justify-end">
              <button
                onClick={() => setStatusUpdateModal(null)}
                className="px-3.5 py-1.5 rounded-lg border border-maritime-steel text-xs font-semibold text-slate-600"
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
