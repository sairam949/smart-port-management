import React, { useState, useEffect } from 'react';
import {
  Package,
  AlertCircle,
  ArrowRightLeft,
  Plus,
  RefreshCw,
  Check,
  X,
} from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { validateCode, validateTextLength, extractApiError } from '../utils/validation';

export default function YardManagement() {
  const toast = useToast();
  const [slots, setSlots] = useState([]);
  const [summary, setSummary] = useState(null);
  const [containers, setContainers] = useState([]);
  const [efficiencyData, setEfficiencyData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeZone, setActiveZone] = useState('Zone A (Dry Cargo)');

  const [allocateModal, setAllocateModal] = useState(null);
  const [relocateModal, setRelocateModal] = useState(null);
  const [newSlotModal, setNewSlotModal] = useState(false);

  const [recommendations, setRecommendations] = useState([]);
  const [recLoading, setRecLoading] = useState(false);

  const [selectedContainerId, setSelectedContainerId] = useState('');
  const [targetSlotId, setTargetSlotId] = useState('');
  const [relocateNotes, setRelocateNotes] = useState('');
  const [newSlotCode, setNewSlotCode] = useState('');
  const [newSlotZone, setNewSlotZone] = useState('Zone A (Dry Cargo)');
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

  const filteredSlots = slots.filter((s) => s.yard_zone === activeZone);
  const activeZoneMetric = summary?.zones?.find((z) => z.yard_zone === activeZone);

  const unallocatedContainers = containers.filter(
    (c) => c.status === 'DISCHARGED' || c.status === 'INBOUND'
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
      setFormError(err.response?.data?.detail || 'Allocation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleRelocate = async (e) => {
    e.preventDefault();
    if (!relocateModal) return;
    const errs = {
      targetSlotId: !targetSlotId ? 'Destination slot is required.' : null,
      relocateNotes: validateTextLength(relocateNotes, { label: 'Reason', required: false, max: 255 }),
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

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    const errs = {
      newSlotCode: validateCode(newSlotCode, 'Slot code', 3),
    };
    if (errs.newSlotCode) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    setFormError(null);
    try {
      await api.post(API_ENDPOINTS.YARD.CREATE_SLOT, {
        slot_code: newSlotCode.trim().toUpperCase(),
        yard_zone: newSlotZone,
        is_active: true,
      });
      toast.success(`Slot ${newSlotCode.trim().toUpperCase()} created`);
      setNewSlotModal(false);
      setNewSlotCode('');
      fetchYardData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to create slot'));
    } finally {
      setSaving(false);
    }
  };

  const handleReleaseSlot = async (slot) => {
    if (!slot?.current_container?.id) return;
    try {
      await api.post(API_ENDPOINTS.YARD.RELEASE(slot.current_container.id));
      toast.success(`Released slot ${slot.slot_code}`);
      fetchYardData();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to release slot'));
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
            <span className="text-xl font-semibold text-maritime-navy tabular-nums">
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
          <button
            onClick={() => {
              setFormError(null);
              setNewSlotModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Yard Slot</span>
          </button>
        </div>
      </div>

      {/* Zone Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {summary?.zones?.map((z) => (
          <button
            key={z.yard_zone}
            onClick={() => setActiveZone(z.yard_zone)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 whitespace-nowrap border ${activeZone === z.yard_zone
              ? 'bg-maritime-navy border-maritime-navy text-white'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
          >
            <span>{z.yard_zone}</span>
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums ${activeZone === z.yard_zone
                ? 'bg-white/15 text-white'
                : 'bg-slate-100 text-slate-600'
                }`}
            >
              {z.occupied_slots}/{z.total_slots}
            </span>
          </button>
        ))}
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
            No slots configured in {activeZone}. Click "Add Yard Slot" to create one.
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
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${isOccupied
                          ? 'bg-amber-100/80 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                      >
                        {isOccupied ? 'Occupied' : 'Vacant'}
                      </span>
                    </div>

                    {isOccupied && cont ? (
                      <div className="space-y-1 my-2 text-xs">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-maritime-navy">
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
                        Available slot
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 mt-2">
                    {isOccupied ? (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => {
                            setFormError(null);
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
                          onClick={() => handleReleaseSlot(s)}
                          className="py-1.5 px-2.5 rounded-md bg-white border border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-slate-600 text-[11px] font-medium transition-colors"
                          title="Release slot"
                        >
                          Release
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleOpenAllocateModal(s)}
                        className="w-full py-1.5 px-2.5 rounded-md bg-white border border-slate-200 hover:bg-blue-600 hover:text-white hover:border-blue-600 text-slate-700 text-[11px] font-medium transition-colors flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Assign Container</span>
                      </button>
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
                No unallocated inbound or discharged containers available.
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

                {/* Slot Recommendations */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      Recommended Slots
                    </span>
                    {recLoading && (
                      <span className="text-[11px] text-slate-400">Evaluating...</span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {recommendations.map((rec) => {
                      const isCurrentSlot = rec.slot_id === allocateModal.id;
                      return (
                        <div
                          key={rec.slot_id}
                          className={`p-2.5 rounded-md border text-[11px] flex items-center justify-between ${isCurrentSlot
                            ? 'bg-maritime-ice border-maritime-sky text-maritime-navy'
                            : 'bg-white border-slate-200 text-slate-700'
                            }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold">{rec.slot_code}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium tabular-nums">
                                {rec.confidence_score}% match
                              </span>
                              {isCurrentSlot && (
                                <span className="text-[10px] text-emerald-700 font-semibold inline-flex items-center gap-0.5">
                                  <Check className="w-3 h-3" /> Selected
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {rec.primary_reason}
                            </p>
                          </div>
                        </div>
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
                    className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium disabled:opacity-50"
                  >
                    {saving ? 'Assigning...' : 'Confirm Assignment'}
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
              <form onSubmit={handleRelocate} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Destination Slot
                  </label>
                  <select
                    value={targetSlotId}
                    onChange={(e) => setTargetSlotId(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  >
                    <option value="">Select destination slot...</option>
                    {vacantSlots.map((vs) => (
                      <option key={vs.id} value={vs.id}>
                        {vs.slot_code} ({vs.yard_zone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Reason</label>
                  <input
                    type="text"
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
                    className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium disabled:opacity-50"
                  >
                    {saving ? 'Transferring...' : 'Relocate Unit'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Yard Slot */}
      {newSlotModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Create Storage Slot</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Define a new slot coordinate in the terminal yard.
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

            <form onSubmit={handleCreateSlot} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Slot Code</label>
                <input
                  type="text"
                  maxLength={50}
                  value={newSlotCode}
                  onChange={(e) => {
                    setNewSlotCode(e.target.value);
                    if (fieldErrors.newSlotCode) setFieldErrors((p) => ({ ...p, newSlotCode: null }));
                  }}
                  placeholder="e.g. A-R04-S01"
                  className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                    fieldErrors.newSlotCode ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {fieldErrors.newSlotCode && (
                  <p className="mt-1 text-[11px] text-red-600">{fieldErrors.newSlotCode}</p>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Yard Zone</label>
                <select
                  value={newSlotZone}
                  onChange={(e) => setNewSlotZone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                >
                  <option value="Zone A (Dry Cargo)">Zone A (Dry Cargo)</option>
                  <option value="Zone B (Reefer Cold-chain)">Zone B (Reefer Cold-chain)</option>
                  <option value="Zone C (Hazmat / Special)">Zone C (Hazmat / Special)</option>
                </select>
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
                  className="px-4 py-2 rounded-lg bg-maritime-navy hover:bg-maritime-dark text-white font-medium disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
