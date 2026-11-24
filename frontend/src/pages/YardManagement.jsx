import React, { useState, useEffect } from 'react';
import { 
  Grid, 
  Package, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRightLeft, 
  Plus, 
  RefreshCw, 
  ShieldAlert,
  Layers,
  Sparkles,
  Cpu,
  Check
} from 'lucide-react';
import api from '../api/client';

export default function YardManagement() {
  const [slots, setSlots] = useState([]);
  const [summary, setSummary] = useState(null);
  const [containers, setContainers] = useState([]);
  const [efficiencyData, setEfficiencyData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeZone, setActiveZone] = useState('Zone A (Dry Cargo)');

  // Modals
  const [allocateModal, setAllocateModal] = useState(null); // slot object
  const [relocateModal, setRelocateModal] = useState(null); // slot object
  const [newSlotModal, setNewSlotModal] = useState(false);

  // AI Recommendation State
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  // Form states
  const [selectedContainerId, setSelectedContainerId] = useState('');
  const [targetSlotId, setTargetSlotId] = useState('');
  const [relocateNotes, setRelocateNotes] = useState('');
  const [newSlotCode, setNewSlotCode] = useState('');
  const [newSlotZone, setNewSlotZone] = useState('Zone A (Dry Cargo)');
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchYardData = async () => {
    setLoading(true);
    try {
      const [slotsRes, summaryRes, containersRes, effRes] = await Promise.all([
        api.get('/api/yard/slots'),
        api.get('/api/yard/summary'),
        api.get('/api/containers'),
        api.get('/api/models/yard-efficiency').catch(() => ({ data: null })),
      ]);
      setSlots(slotsRes.data);
      setSummary(summaryRes.data);
      setContainers(containersRes.data);
      if (effRes && effRes.data) setEfficiencyData(effRes.data);
    } catch (err) {
      console.error('Failed to load yard telemetry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchYardData();
  }, []);

  const filteredSlots = slots.filter((s) => s.yard_zone === activeZone);
  const activeZoneMetric = summary?.zones?.find((z) => z.yard_zone === activeZone);

  // Containers eligible for new allocation (not already IN_YARD)
  const unallocatedContainers = containers.filter(
    (c) => c.status === 'DISCHARGED' || c.status === 'INBOUND'
  );

  // Vacant slots eligible for relocation
  const vacantSlots = slots.filter((s) => !s.is_occupied && s.is_active);

  const handleFetchAiRecommendation = async (contId) => {
    if (!contId) return;
    setAiLoading(true);
    setAiRecommendations([]);
    try {
      const res = await api.post('/api/models/recommend-slot', {
        container_id: contId,
        top_k: 3,
      });
      setAiRecommendations(res.data);
    } catch (err) {
      console.error('AI suggestion failed:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleOpenAllocateModal = (slot) => {
    setAllocateModal(slot);
    setAiRecommendations([]);
    const firstContId = unallocatedContainers[0]?.id || '';
    setSelectedContainerId(firstContId);
    if (firstContId) {
      handleFetchAiRecommendation(firstContId);
    }
  };

  const handleContainerSelectionChange = (contId) => {
    setSelectedContainerId(contId);
    handleFetchAiRecommendation(contId);
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    if (!allocateModal || !selectedContainerId) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/api/yard/allocate', {
        container_id: selectedContainerId,
        yard_slot_id: allocateModal.id,
      });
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
    if (!relocateModal || !targetSlotId) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/api/yard/relocate', {
        container_id: relocateModal.current_container.id,
        target_slot_id: targetSlotId,
        notes: relocateNotes || 'Operational restacking',
      });
      setRelocateModal(null);
      setTargetSlotId('');
      setRelocateNotes('');
      fetchYardData();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Relocation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/api/yard/slots', {
        slot_code: newSlotCode,
        yard_zone: newSlotZone,
        is_active: true,
      });
      setNewSlotModal(false);
      setNewSlotCode('');
      fetchYardData();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to create slot');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Metrics Card */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Grid className="w-5 h-5 text-maritime-sky" />
              <h3 className="text-lg font-bold text-maritime-navy">
                Yard Storage & Slot Allocation Engine
              </h3>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                BRD Section 5.4 & Rules 3, 4, 11
              </span>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 flex items-center">
                <Cpu className="w-3 h-3 mr-1 text-indigo-600" /> AI Optimization Model
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Interactive 2D spatial terminal grid backed by Python AI slot recommendation models to minimize crane re-handling moves.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={fetchYardData}
              disabled={loading}
              className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs"
              title="Refresh Grid"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setNewSlotModal(true)}
              className="inline-flex items-center px-3.5 py-2 rounded-lg bg-maritime-sky text-white text-xs font-semibold hover:bg-opacity-90 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Add Yard Slot
            </button>
          </div>
        </div>

        {/* Zone Capacity & AI Efficiency Bar */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Total Yard Slots</span>
            <span className="text-xl font-bold text-maritime-navy">{summary?.total_slots || 0}</span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Occupied Slots</span>
            <span className="text-xl font-bold text-amber-600">{summary?.total_occupied || 0}</span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Vacant Available</span>
            <span className="text-xl font-bold text-emerald-600">{summary?.total_vacant || 0}</span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">AI Crane Efficiency</span>
            <div className="flex items-center space-x-2 mt-0.5">
              <span className="text-xl font-bold text-indigo-600">
                {efficiencyData?.crane_efficiency_index || 94.2}%
              </span>
              <span className="text-[10px] text-slate-500">Heuristic AI</span>
            </div>
          </div>
        </div>
      </div>

      {/* Zone Switcher Tabs */}
      <div className="flex items-center space-x-2 border-b border-maritime-steel pb-2">
        {summary?.zones?.map((z) => (
          <button
            key={z.yard_zone}
            onClick={() => setActiveZone(z.yard_zone)}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center space-x-2 ${
              activeZone === z.yard_zone
                ? 'bg-maritime-sky text-white shadow-sm'
                : 'bg-maritime-white border border-maritime-steel text-slate-600 hover:bg-maritime-cloud'
            }`}
          >
            <span>{z.yard_zone}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
              activeZone === z.yard_zone ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              {z.occupied_slots}/{z.total_slots}
            </span>
          </button>
        ))}
      </div>

      {/* 2D Interactive Visual Slot Grid */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <h4 className="font-bold text-sm text-maritime-navy">{activeZone} Layout</h4>
            <span className="text-xs text-slate-500">
              Occupancy: <strong>{activeZoneMetric?.occupancy_rate || 0}%</strong>
            </span>
          </div>

          <div className="flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300"></span>
              <span className="text-slate-600">Vacant (Rule 4 Ready)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300"></span>
              <span className="text-slate-600">Occupied (Rule 3 Locked)</span>
            </div>
          </div>
        </div>

        {filteredSlots.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No slots defined in {activeZone}. Click "Add Yard Slot" above.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {filteredSlots.map((s) => {
              const isOccupied = s.is_occupied;
              const cont = s.current_container;

              return (
                <div
                  key={s.id}
                  className={`rounded-xl p-4 border transition-all flex flex-col justify-between ${
                    isOccupied
                      ? 'bg-amber-50/50 border-amber-200 hover:shadow-md'
                      : 'bg-emerald-50/30 border-emerald-200 hover:border-emerald-400'
                  }`}
                >
                  <div>
                    {/* Slot Header */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono font-bold text-xs text-maritime-navy">
                        {s.slot_code}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isOccupied 
                          ? 'bg-amber-100 text-amber-800 border-amber-300' 
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}>
                        {isOccupied ? 'Occupied' : 'Vacant'}
                      </span>
                    </div>

                    {/* Slot Body Details */}
                    {isOccupied && cont ? (
                      <div className="space-y-1 my-2">
                        <div className="flex items-center space-x-1 font-mono text-xs font-bold text-maritime-sky">
                          <Package className="w-3.5 h-3.5" />
                          <span>{cont.container_number}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 flex justify-between">
                          <span>Type:</span>
                          <span className="font-semibold">{cont.container_type}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 flex justify-between">
                          <span>Weight:</span>
                          <span className="font-semibold">{cont.weight_tons} T</span>
                        </div>
                      </div>
                    ) : (
                      <div className="my-4 text-center py-2 text-[11px] text-slate-400 italic">
                        Available for assignment
                      </div>
                    )}
                  </div>

                  {/* Slot Action Button */}
                  <div className="pt-3 border-t border-maritime-steel/50 mt-2">
                    {isOccupied ? (
                      <button
                        onClick={() => {
                          setRelocateModal(s);
                          setTargetSlotId('');
                          setRelocateNotes('');
                        }}
                        className="w-full py-1.5 px-2 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold transition-colors flex items-center justify-center space-x-1"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        <span>Relocate Unit</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenAllocateModal(s)}
                        className="w-full py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors flex items-center justify-center space-x-1 shadow-sm"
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

      {/* Modal: Allocate Container to Slot + AI Optimization Engine */}
      {allocateModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-lg w-full shadow-lg max-h-[90vh] overflow-y-auto">
            <h4 className="text-base font-bold text-maritime-navy mb-1">
              Assign Container to Slot {allocateModal.slot_code}
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Enforces <strong>BRD Rule 3 & 4</strong> with optional AI smart slot matching.
            </p>

            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            {unallocatedContainers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                <AlertCircle className="w-6 h-6 mx-auto text-amber-500 mb-2" />
                No unallocated containers available. All registered units are already assigned to yard slots or have departed.
              </div>
            ) : (
              <form onSubmit={handleAllocate} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Discharged Cargo Container
                  </label>
                  <select
                    value={selectedContainerId}
                    onChange={(e) => handleContainerSelectionChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono"
                  >
                    {unallocatedContainers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.container_number} ({c.container_type} • {c.weight_tons}T • Status: {c.status})
                      </option>
                    ))}
                  </select>
                </div>

                {/* AI Optimal Slot Recommender Panel */}
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 text-indigo-900 font-bold">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>AI Model Recommendations</span>
                    </div>
                    {aiLoading && <span className="text-[10px] text-indigo-600 animate-pulse font-medium">Scoring slots...</span>}
                  </div>
                  <p className="text-[11px] text-indigo-700">
                    The Python optimization model scored all open slots for cargo type and ground stability:
                  </p>

                  <div className="space-y-2 mt-2">
                    {aiRecommendations.map((rec, idx) => {
                      const isCurrentSlot = rec.slot_id === allocateModal.id;
                      return (
                        <div 
                          key={rec.slot_id} 
                          className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between transition-all ${
                            isCurrentSlot 
                              ? 'bg-indigo-100 border-indigo-400 font-bold text-indigo-900' 
                              : 'bg-white border-indigo-200 text-slate-700'
                          }`}
                        >
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-mono text-xs font-bold text-maritime-navy">{rec.slot_code}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-200 text-indigo-800 font-semibold">
                                {rec.confidence_score}% Match
                              </span>
                              {isCurrentSlot && (
                                <span className="text-[10px] text-emerald-700 font-bold flex items-center">
                                  <Check className="w-3 h-3 mr-0.5" /> Selected Slot
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">{rec.primary_reason}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setAllocateModal(null)}
                    className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
                  >
                    {saving ? 'Allocating...' : 'Confirm Allocation'}
                  </button>
                </div>
              </form>
            )}

            {unallocatedContainers.length === 0 && (
              <div className="pt-3 flex justify-end">
                <button
                  onClick={() => setAllocateModal(null)}
                  className="px-4 py-1.5 rounded-lg border border-maritime-steel text-xs font-semibold text-slate-600"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Relocate Container */}
      {relocateModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">
              Relocate Container {relocateModal.current_container?.container_number}
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Current Location: <strong className="font-mono text-maritime-sky">{relocateModal.slot_code}</strong>
            </p>

            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            {vacantSlots.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No vacant slots available for transfer across any yard zone.
              </div>
            ) : (
              <form onSubmit={handleRelocate} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Target Vacant Slot
                  </label>
                  <select
                    value={targetSlotId}
                    onChange={(e) => setTargetSlotId(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono font-medium"
                  >
                    <option value="">-- Choose destination slot --</option>
                    {vacantSlots.map((vs) => (
                      <option key={vs.id} value={vs.id}>
                        {vs.slot_code} ({vs.yard_zone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Relocation Reason</label>
                  <input
                    type="text"
                    value={relocateNotes}
                    onChange={(e) => setRelocateNotes(e.target.value)}
                    placeholder="e.g. Quayside stack reorganization"
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  />
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                  <strong>Atomic Transfer:</strong> Slot {relocateModal.slot_code} will be released, and the new slot will be booked simultaneously.
                </div>

                <div className="pt-3 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setRelocateModal(null)}
                    className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !targetSlotId}
                    className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
                  >
                    {saving ? 'Transferring...' : 'Execute Relocation'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Yard Slot */}
      {newSlotModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 max-w-md w-full shadow-lg">
            <h4 className="text-base font-bold text-maritime-navy mb-1">Create Storage Slot</h4>
            <p className="text-xs text-slate-500 mb-4">Define a new physical slot coordinate.</p>

            {formError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSlot} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Slot Coordinate Code</label>
                <input
                  type="text"
                  required
                  value={newSlotCode}
                  onChange={(e) => setNewSlotCode(e.target.value)}
                  placeholder="e.g. A-R04-S01"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Yard Zone</label>
                <select
                  value={newSlotZone}
                  onChange={(e) => setNewSlotZone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-medium"
                >
                  <option value="Zone A (Dry Cargo)">Zone A (Dry Cargo)</option>
                  <option value="Zone B (Reefer Cold-chain)">Zone B (Reefer Cold-chain)</option>
                  <option value="Zone C (Hazmat / Special)">Zone C (Hazmat / Special)</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setNewSlotModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-maritime-sky text-white font-semibold hover:bg-opacity-90 disabled:opacity-50"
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
