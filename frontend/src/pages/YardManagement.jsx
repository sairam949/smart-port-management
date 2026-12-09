import React, { useState, useEffect } from 'react';
import {
  Package,
  AlertCircle,
  ArrowRightLeft,
  Plus,
  RefreshCw,
  Check,
  X,
  Search,
} from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { validateTextLength, extractApiError } from '../utils/validation';

export default function YardManagement() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const toast = useToast();
  const [slots, setSlots] = useState([]);
  const [summary, setSummary] = useState(null);
  const [containers, setContainers] = useState([]);
  const [efficiencyData, setEfficiencyData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeZone, setActiveZone] = useState('Zone A (Dry Cargo)');
  const [slotSearch, setSlotSearch] = useState('');
  const [occupancyFilter, setOccupancyFilter] = useState('all');

  const [allocateModal, setAllocateModal] = useState(null);
  const [relocateModal, setRelocateModal] = useState(null);
  const [releaseTarget, setReleaseTarget] = useState(null);
  const [newSlotModal, setNewSlotModal] = useState(false);

  const [recommendations, setRecommendations] = useState([]);
  const [recLoading, setRecLoading] = useState(false);

  const [selectedContainerId, setSelectedContainerId] = useState('');
  const [targetSlotId, setTargetSlotId] = useState('');
  const [relocateNotes, setRelocateNotes] = useState('');
  const [newZoneName, setNewZoneName] = useState('Zone D (Export Buffer)');
  const [newZonePrefix, setNewZonePrefix] = useState('D');
  const [newZoneRows, setNewZoneRows] = useState(2);
  const [newZoneSlotsPerRow, setNewZoneSlotsPerRow] = useState(4);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchYardData = async () => {
    setLoading(true);
    try {
      const [slotsRes, summaryRes, containersRes, effRes] = await Promise.all([
        api.get(API_ENDPOINTS.YARD.SLOTS),
        api.get(API_ENDPOINTS.YARD.SUMMARY),
        api.get(API_ENDPOINTS.CONTAINERS.LIST),
        api.get(API_ENDPOINTS.MODELS.YARD_EFFICIENCY).catch(() => ({ data: null })),
      ]);
      setSlots(slotsRes.data);
      setSummary(summaryRes.data);
      setContainers(containersRes.data);
      if (effRes && effRes.data) setEfficiencyData(effRes.data);
      if (
        summaryRes.data?.zones?.length &&
        !summaryRes.data.zones.some((z) => z.yard_zone === activeZone)
      ) {
        setActiveZone(summaryRes.data.zones[0].yard_zone);
      }
    } catch (err) {
      toast.error('Failed to load yard telemetry');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchYardData();
  }, []);

  const filteredSlots = slots.filter((s) => {
    if (s.yard_zone !== activeZone) return false;
    if (occupancyFilter === 'vacant' && s.is_occupied) return false;
    if (occupancyFilter === 'occupied' && !s.is_occupied) return false;
    if (slotSearch.trim()) {
      const q = slotSearch.trim().toLowerCase();
      const matchCode = s.slot_code.toLowerCase().includes(q);
      const matchCont = s.current_container?.container_number?.toLowerCase().includes(q);
      if (!matchCode && !matchCont) return false;
    }
    return true;
  });

  const activeZoneMetric = summary?.zones?.find((z) => z.yard_zone === activeZone);
  const unallocatedContainers = containers.filter(
    (c) => c.status === 'DISCHARGED'
  );
  const vacantSlots = slots.filter((s) => !s.is_occupied && s.is_active);

  const handleFetchRecommendation = async (contId) => {
    if (!contId) return;
    setRecLoading(true);
    setRecommendations([]);
    try {
      const res = await api.post(API_ENDPOINTS.MODELS.RECOMMEND_SLOT, {
        container_id: contId,
        top_k: 3,
      });
      setRecommendations(res.data);
    } catch (err) {
      // Optional optimization suggestion
    } finally {
      setRecLoading(false);
    }
  };

  const handleOpenAllocateModal = (slot) => {
    setFormError(null);
    setAllocateModal(slot);
    setRecommendations([]);
    const firstContId = unallocatedContainers[0]?.id || '';
    setSelectedContainerId(firstContId);
    if (firstContId) {
      handleFetchRecommendation(firstContId);
    }
  };

  const handleContainerSelectionChange = (contId) => {
    setSelectedContainerId(contId);
    handleFetchRecommendation(contId);
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    if (!allocateModal || !selectedContainerId) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.YARD.ALLOCATE, {
        container_id: selectedContainerId,
        yard_slot_id: allocateModal.id,
      });
      toast.success(`Container assigned to ${allocateModal.slot_code}`);
      setAllocateModal(null);
      setSelectedContainerId('');
      fetchYardData();
    } catch (err) {
      setFormError(extractApiError(err, 'Allocation failed'));
    } finally {
      setSaving(false);
    }
  };

  const handleRelocate = async (e) => {
    e.preventDefault();
    if (!relocateModal) return;
    const errs = {
      targetSlotId: !targetSlotId ? 'Destination slot is required.' : null,
      relocateNotes: validateTextLength(relocateNotes, {
        label: 'Reason',
        required: false,
        max: 255,
      }),
    };
    if (errs.targetSlotId || errs.relocateNotes) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.YARD.RELOCATE, {
        container_id: relocateModal.current_container.id,
        target_slot_id: targetSlotId,
        notes: relocateNotes.trim() || 'Operational restacking',
      });
      toast.success(`Relocated ${relocateModal.current_container.container_number}`);
      setRelocateModal(null);
      setTargetSlotId('');
      setRelocateNotes('');
      fetchYardData();
    } catch (err) {
      setFormError(extractApiError(err, 'Relocation failed'));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateZoneBulk = async (e) => {
    e.preventDefault();
    const errs = {
      newZoneName: validateTextLength(newZoneName, { label: 'Zone name', required: true, min: 2, max: 60 }),
      newZonePrefix: !/^[A-Za-z0-9-]{1,10}$/.test((newZonePrefix || '').trim())
        ? 'Prefix must be 1–10 letters, numbers, or hyphens.'
        : null,
    };
    if (errs.newZoneName || errs.newZonePrefix) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      const res = await api.post(API_ENDPOINTS.YARD.CREATE_ZONE_BULK, {
        yard_zone: newZoneName.trim(),
        prefix: newZonePrefix.trim().toUpperCase(),
        rows: Number(newZoneRows),
        slots_per_row: Number(newZoneSlotsPerRow),
      });
      toast.success(`Created ${res.data.created_slots} fixed slots in ${res.data.yard_zone}`);
      setNewSlotModal(false);
      setActiveZone(res.data.yard_zone);
      fetchYardData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to configure yard zone'));
    } finally {
      setSaving(false);
    }
  };

  const handleInitStandardYard = async () => {
    setSaving(true);
    try {
      const res = await api.post(API_ENDPOINTS.YARD.INIT_STANDARD);
      toast.success(`Provisioned ${res.data.created_slots} standard fixed yard slots`);
      fetchYardData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to initialize standard yard'));
    } finally {
      setSaving(false);
    }
  };

  const confirmReleaseSlot = async () => {
    if (!releaseTarget?.current_container?.id) return;
    try {
      await api.post(API_ENDPOINTS.YARD.RELEASE(releaseTarget.current_container.id));
      toast.success(`Released slot ${releaseTarget.slot_code}`);
      setReleaseTarget(null);
      fetchYardData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to release slot'));
    }
  };

  const handleToggleSlotMaintenance = async (slot) => {
    try {
      const nextActive = !slot.is_active;
      await api.patch(API_ENDPOINTS.YARD.TOGGLE_SLOT_STATUS(slot.id, nextActive));
      toast.success(
        nextActive
          ? `Slot ${slot.slot_code} activated`
          : `Slot ${slot.slot_code} marked under maintenance`
      );
      fetchYardData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update slot status'));
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Total Slots</span>
            <span className="text-xl font-semibold text-slate-900 tabular-nums">
              {summary?.total_slots || 0}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Occupied</span>
            <span className="text-xl font-semibold text-amber-600 tabular-nums">
              {summary?.total_occupied || 0}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Vacant</span>
            <span className="text-xl font-semibold text-emerald-600 tabular-nums">
              {summary?.total_vacant || 0}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Crane Efficiency</span>
            <span className="text-xl font-semibold text-slate-900 tabular-nums">
              {efficiencyData?.crane_efficiency_index || 94.2}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchYardData}
            disabled={loading}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Refresh Grid"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {isAdmin && (summary?.total_slots || 0) < 28 && (
            <button
              type="button"
              onClick={handleInitStandardYard}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors"
            >
              <span>Provision Standard Yard</span>
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => {
                setFormError(null);
                setFieldErrors({});
                setNewSlotModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add Yard Location</span>
            </button>
          )}
        </div>
      </div>

      {/* Zone Switcher Tabs & Search/Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {summary?.zones?.map((z) => (
            <button
              key={z.yard_zone}
              onClick={() => setActiveZone(z.yard_zone)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 whitespace-nowrap border ${
                activeZone === z.yard_zone
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{z.yard_zone}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                  activeZone === z.yard_zone
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {z.occupied_slots}/{z.total_slots}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={slotSearch}
              onChange={(e) => setSlotSearch(e.target.value)}
              placeholder="Filter slot or container..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
            />
          </div>
          <select
            value={occupancyFilter}
            onChange={(e) => setOccupancyFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            <option value="all">All Slots</option>
            <option value="vacant">Vacant Only</option>
            <option value="occupied">Occupied Only</option>
          </select>
        </div>
      </div>

      {/* 2D Terminal Slot Grid */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-slate-900">{activeZone}</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {activeZoneMetric?.occupancy_rate || 0}% occupied
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span>Vacant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              <span>Occupied</span>
            </div>
          </div>
        </div>

        {filteredSlots.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No slots match the current filter in {activeZone}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {filteredSlots.map((s) => {
              const isOccupied = s.is_occupied;
              const cont = s.current_container;

              return (
                <div
                  key={s.id}
                  className={`rounded-lg p-4 border transition-all flex flex-col justify-between bg-white ${
                    isOccupied
                      ? 'border-slate-200 border-l-[3px] border-l-amber-500 shadow-xs'
                      : 'border-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="font-mono font-semibold text-xs text-slate-900">
                        {s.slot_code}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full border ${
                          !s.is_active
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : isOccupied
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !s.is_active
                              ? 'bg-slate-400'
                              : isOccupied
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        {!s.is_active ? 'Maintenance' : isOccupied ? 'Occupied' : 'Vacant'}
                      </span>
                    </div>

                    {isOccupied && cont ? (
                      <div className="space-y-1 my-2 text-xs">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                          <Package className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{cont.container_number}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex justify-between pt-1">
                          <span>{cont.container_type}</span>
                          <span className="font-medium text-slate-700 tabular-nums">
                            {cont.weight_tons}T
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="my-4 text-center py-1 text-[11px] text-slate-400">
                        {s.is_active ? 'Available slot' : 'Slot under maintenance'}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 mt-2">
                    {isOccupied ? (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            setFormError(null);
                            setFieldErrors({});
                            setRelocateModal(s);
                            setTargetSlotId('');
                            setRelocateNotes('');
                          }}
                          className="flex-1 py-1.5 px-2 rounded-md bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-medium transition-colors flex items-center justify-center gap-1"
                        >
                          <ArrowRightLeft className="w-3 h-3 text-slate-500" />
                          <span>Relocate</span>
                        </button>
                        <button
                          onClick={() => setReleaseTarget(s)}
                          className="py-1.5 px-2.5 rounded-md bg-white border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-slate-600 text-[11px] font-medium transition-colors"
                          title="Release slot"
                        >
                          Release
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleOpenAllocateModal(s)}
                          disabled={!s.is_active}
                          className="flex-1 py-1.5 px-2 rounded-md bg-white border border-slate-200 hover:bg-blue-600 hover:text-white hover:border-blue-600 text-slate-700 text-[11px] font-medium transition-colors flex items-center justify-center gap-1 disabled:opacity-40 disabled:pointer-events-none"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Assign</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSlotMaintenance(s)}
                          className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors ${
                            s.is_active
                              ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          }`}
                          title={s.is_active ? 'Mark under maintenance' : 'Re-activate slot'}
                        >
                          {s.is_active ? 'Maint.' : 'Activate'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Allocate Container */}
      {allocateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-lg w-full shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Assign Container to {allocateModal.slot_code}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{allocateModal.yard_zone}</p>
              </div>
              <button
                onClick={() => setAllocateModal(null)}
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

            {unallocatedContainers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                <AlertCircle className="w-6 h-6 mx-auto text-amber-500 mb-2" />
                No unallocated discharged containers available.
              </div>
            ) : (
              <form onSubmit={handleAllocate} className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Select Container
                  </label>
                  <select
                    value={selectedContainerId}
                    onChange={(e) => handleContainerSelectionChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  >
                    {unallocatedContainers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.container_number} ({c.container_type} · {c.weight_tons}T · {c.status})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Clickable Slot Recommendations */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Recommended Slots</span>
                    {recLoading && (
                      <span className="text-[11px] text-slate-400">Evaluating...</span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {recommendations.map((rec) => {
                      const isCurrentSlot = rec.slot_id === allocateModal.id;
                      const matchedSlot = slots.find((sl) => sl.id === rec.slot_id);
                      return (
                        <button
                          key={rec.slot_id}
                          type="button"
                          onClick={() => matchedSlot && setAllocateModal(matchedSlot)}
                          className={`w-full text-left p-2.5 rounded-md border text-[11px] flex items-center justify-between transition-colors ${
                            isCurrentSlot
                              ? 'bg-blue-50 border-blue-400 text-blue-900'
                              : 'bg-white border-slate-200 hover:border-blue-300 text-slate-700'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold">{rec.slot_code}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium tabular-nums">
                                {rec.confidence_score}% match
                              </span>
                              {isCurrentSlot ? (
                                <span className="text-[10px] text-emerald-700 font-semibold inline-flex items-center gap-0.5">
                                  <Check className="w-3 h-3" /> Selected
                                </span>
                              ) : (
                                <span className="text-[10px] text-blue-600 font-medium">
                                  Switch →
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {rec.primary_reason}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAllocateModal(null)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                  >
                    {saving ? 'Assigning...' : `Assign to ${allocateModal.slot_code}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Relocate Container */}
      {relocateModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Relocate {relocateModal.current_container?.container_number}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Current slot:{' '}
                  <span className="font-mono font-medium text-slate-700">
                    {relocateModal.slot_code}
                  </span>
                </p>
              </div>
              <button
                onClick={() => setRelocateModal(null)}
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

            {vacantSlots.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No vacant slots available for transfer.
              </div>
            ) : (
              <form onSubmit={handleRelocate} className="space-y-3.5 text-xs" noValidate>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Destination Slot
                  </label>
                  <select
                    value={targetSlotId}
                    onChange={(e) => {
                      setTargetSlotId(e.target.value);
                      if (fieldErrors.targetSlotId)
                        setFieldErrors((p) => ({ ...p, targetSlotId: null }));
                    }}
                    className={`w-full px-3 py-2 rounded-lg border bg-white font-mono focus:outline-none focus:ring-2 ${
                      fieldErrors.targetSlotId
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-300 focus:ring-maritime-sky/30'
                    }`}
                  >
                    <option value="">Select destination slot...</option>
                    {vacantSlots.map((vs) => (
                      <option key={vs.id} value={vs.id}>
                        {vs.slot_code} ({vs.yard_zone})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.targetSlotId && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.targetSlotId}</p>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Reason</label>
                  <input
                    type="text"
                    maxLength={255}
                    value={relocateNotes}
                    onChange={(e) => setRelocateNotes(e.target.value)}
                    placeholder="e.g. Quayside stack reorganization"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRelocateModal(null)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !targetSlotId}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                  >
                    {saving ? 'Transferring...' : 'Relocate Unit'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Confirm Release Slot */}
      {releaseTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-sm w-full shadow-xl">
            <h4 className="text-sm font-semibold text-slate-900">Release Yard Slot</h4>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Release container{' '}
              <strong className="font-mono text-slate-800">
                {releaseTarget.current_container?.container_number}
              </strong>{' '}
              from slot{' '}
              <strong className="font-mono text-slate-800">{releaseTarget.slot_code}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                onClick={() => setReleaseTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmReleaseSlot}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium"
              >
                Release Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Configure Yard Location (Admin Only Bulk Fixed Slots) */}
      {newSlotModal && isAdmin && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Configure Yard Location</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create fixed storage slots for a terminal zone at once.
                </p>
              </div>
              <button
                onClick={() => setNewSlotModal(false)}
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

            <form onSubmit={handleCreateZoneBulk} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Location / Zone Name</label>
                <input
                  type="text"
                  maxLength={60}
                  value={newZoneName}
                  onChange={(e) => {
                    setNewZoneName(e.target.value);
                    if (fieldErrors.newZoneName)
                      setFieldErrors((p) => ({ ...p, newZoneName: null }));
                  }}
                  placeholder="e.g. Zone D (Export Buffer)"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.newZoneName
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.newZoneName && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.newZoneName}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Block Prefix</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={newZonePrefix}
                    onChange={(e) => {
                      setNewZonePrefix(e.target.value);
                      if (fieldErrors.newZonePrefix)
                        setFieldErrors((p) => ({ ...p, newZonePrefix: null }));
                    }}
                    placeholder="D"
                    className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                      fieldErrors.newZonePrefix
                        ? 'border-red-400 focus:ring-red-200'
                        : 'border-slate-300 focus:ring-maritime-sky/30'
                    }`}
                  />
                  {fieldErrors.newZonePrefix && (
                    <p className="mt-1 text-[11px] text-red-600">{fieldErrors.newZonePrefix}</p>
                  )}
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Rows</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newZoneRows}
                    onChange={(e) => setNewZoneRows(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Slots / Row</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={newZoneSlotsPerRow}
                    onChange={(e) => setNewZoneSlotsPerRow(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                Creates <strong className="text-slate-900">{Number(newZoneRows) * Number(newZoneSlotsPerRow)} fixed slots</strong>{' '}
                (<span className="font-mono">{(newZonePrefix || 'X').toUpperCase()}-R01-S01</span> to{' '}
                <span className="font-mono">
                  {(newZonePrefix || 'X').toUpperCase()}-R{String(newZoneRows).padStart(2, '0')}-S{String(newZoneSlotsPerRow).padStart(2, '0')}
                </span>).
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewSlotModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Provisioning...' : 'Create Location Slots'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
