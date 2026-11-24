import React, { useState, useEffect } from 'react';
import { 
  Truck, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Search, 
  ShieldCheck, 
  ShieldAlert, 
  RefreshCw, 
  LogOut, 
  LogIn, 
  Package 
} from 'lucide-react';
import api from '../api/client';

export default function GateOperations() {
  const [transactions, setTransactions] = useState([]);
  const [containers, setContainers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Gate-In Form State
  const [inTruckNum, setInTruckNum] = useState('');
  const [inDriverName, setInDriverName] = useState('');
  const [inCompany, setInCompany] = useState('');
  const [inContainerNum, setInContainerNum] = useState('');
  const [inSubmitting, setInSubmitting] = useState(false);
  const [inError, setInError] = useState(null);

  // Gate-Out Terminal State
  const [selectedTxId, setSelectedTxId] = useState('');
  const [outContainerNum, setOutContainerNum] = useState('');
  const [validationResult, setValidationResult] = useState(null);
  const [validating, setValidating] = useState(false);
  const [outSubmitting, setOutSubmitting] = useState(false);
  const [outError, setOutError] = useState(null);

  const fetchGateData = async () => {
    setLoading(true);
    try {
      const [txRes, contRes] = await Promise.all([
        api.get('/api/gate/transactions?limit=50'),
        api.get('/api/containers'),
      ]);
      setTransactions(txRes.data);
      setContainers(contRes.data);
    } catch (err) {
      console.error('Failed to load gate data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGateData();
  }, []);

  // Filter trucks currently inside terminal (gate_out_at is null)
  const activeInside = transactions.filter((t) => !t.is_completed);

  const handleGateIn = async (e) => {
    e.preventDefault();
    setInSubmitting(true);
    setInError(null);
    try {
      await api.post('/api/gate/in', {
        truck_number: inTruckNum,
        driver_name: inDriverName,
        company_name: inCompany || undefined,
        container_number: inContainerNum || undefined,
      });
      setInTruckNum('');
      setInDriverName('');
      setInCompany('');
      setInContainerNum('');
      fetchGateData();
    } catch (err) {
      setInError(err.response?.data?.detail || 'Gate-In processing failed');
    } finally {
      setInSubmitting(false);
    }
  };

  const handleSelectActiveTruck = async (txId) => {
    setSelectedTxId(txId);
    setValidationResult(null);
    setOutError(null);
    const tx = transactions.find((t) => t.id === txId);
    if (tx && tx.container_number && tx.container_number !== 'Bobtail / Empty Entry') {
      setOutContainerNum(tx.container_number);
      await triggerValidation(tx.container_number);
    } else {
      setOutContainerNum('');
    }
  };

  const triggerValidation = async (cNum) => {
    if (!cNum) return;
    setValidating(true);
    setValidationResult(null);
    setOutError(null);
    try {
      const res = await api.get(`/api/gate/validate-pickup/${cNum.trim().toUpperCase()}`);
      setValidationResult(res.data);
    } catch (err) {
      setOutError(err.response?.data?.detail || 'Validation query failed');
    } finally {
      setValidating(false);
    }
  };

  const handleGateOut = async (e) => {
    e.preventDefault();
    if (!selectedTxId) return;
    setOutSubmitting(true);
    setOutError(null);
    try {
      await api.post('/api/gate/out', {
        transaction_id: selectedTxId,
        container_number: outContainerNum || undefined,
      });
      setSelectedTxId('');
      setOutContainerNum('');
      setValidationResult(null);
      fetchGateData();
    } catch (err) {
      setOutError(err.response?.data?.detail || 'Gate-Out processing failed');
    } finally {
      setOutSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Telemetry Card */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Truck className="w-5 h-5 text-maritime-sky" />
              <h3 className="text-lg font-bold text-maritime-navy">
                Truck Gate Terminal & Pickup Authorization
              </h3>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                BRD Section 5.5 & Rules 5, 6, 10
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Process vehicle entry, enforce cargo pickup release validation, and authorize terminal exits.
            </p>
          </div>

          <button
            onClick={fetchGateData}
            disabled={loading}
            className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs self-start sm:self-auto"
            title="Refresh Transactions"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Gate Turnaround KPI Counters */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Vehicles Inside Port</span>
            <span className="text-xl font-bold text-amber-600">{activeInside.length}</span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Total Daily Gate-Ins</span>
            <span className="text-xl font-bold text-maritime-navy">{transactions.length}</span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Completed Gate-Outs</span>
            <span className="text-xl font-bold text-emerald-600">
              {transactions.filter((t) => t.is_completed).length}
            </span>
          </div>
          <div className="bg-maritime-cloud p-3 rounded-lg border border-maritime-steel">
            <span className="text-[11px] text-slate-500 block font-medium">Rule 6 Gate Clearance</span>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded inline-block mt-1">
              Strictly Enforced
            </span>
          </div>
        </div>
      </div>

      {/* Dual Terminal Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PANEL 1: Gate-In Terminal */}
        <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 pb-3 border-b border-maritime-steel mb-4">
              <LogIn className="w-5 h-5 text-emerald-600" />
              <div>
                <h4 className="font-bold text-sm text-maritime-navy">Gate-In Entry Terminal</h4>
                <p className="text-[11px] text-slate-500">Record arriving freight trucks into terminal</p>
              </div>
            </div>

            {inError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {inError}
              </div>
            )}

            <form onSubmit={handleGateIn} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Truck License Plate Number *
                </label>
                <input
                  type="text"
                  required
                  value={inTruckNum}
                  onChange={(e) => setInTruckNum(e.target.value)}
                  placeholder="e.g. TRK-5520-NJ"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono font-bold uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Driver Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={inDriverName}
                    onChange={(e) => setInDriverName(e.target.value)}
                    placeholder="e.g. Samuel Green"
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Freight Carrier Company
                  </label>
                  <input
                    type="text"
                    value={inCompany}
                    onChange={(e) => setInCompany(e.target.value)}
                    placeholder="e.g. Apex Intermodal"
                    className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Designated Container to Pickup (Optional)
                </label>
                <input
                  type="text"
                  value={inContainerNum}
                  onChange={(e) => setInContainerNum(e.target.value)}
                  placeholder="e.g. MSCU-9021841 (Optional at entry)"
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono uppercase"
                />
              </div>

              <button
                type="submit"
                disabled={inSubmitting}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                <span>{inSubmitting ? 'Recording Entry...' : 'Authorize Gate-In Entry'}</span>
              </button>
            </form>
          </div>

          <div className="mt-4 pt-3 border-t border-maritime-steel/60 text-[11px] text-slate-500">
            Enforces <strong>BRD Rule 10</strong>: Establishes the mandatory open entry transaction required before any subsequent exit can be approved.
          </div>
        </div>

        {/* PANEL 2: Gate-Out & Pickup Validation Terminal */}
        <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 pb-3 border-b border-maritime-steel mb-4">
              <LogOut className="w-5 h-5 text-maritime-sky" />
              <div>
                <h4 className="font-bold text-sm text-maritime-navy">Gate-Out Clearance Terminal</h4>
                <p className="text-[11px] text-slate-500">Enforce Rules 5, 6, and 10 before vehicle exit</p>
              </div>
            </div>

            {outError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {outError}
              </div>
            )}

            <form onSubmit={handleGateOut} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Active Inside Vehicle (Rule 10 Verified) *
                </label>
                <select
                  value={selectedTxId}
                  onChange={(e) => handleSelectActiveTruck(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono font-medium"
                >
                  <option value="">-- Choose vehicle inside port --</option>
                  {activeInside.map((tx) => (
                    <option key={tx.id} value={tx.id}>
                      {tx.truck_number} ({tx.driver_name}) • In: {new Date(tx.gate_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Container Loaded on Truck *
                </label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={outContainerNum}
                    onChange={(e) => setOutContainerNum(e.target.value)}
                    placeholder="e.g. MSCU-9021841"
                    className="flex-1 px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => triggerValidation(outContainerNum)}
                    disabled={!outContainerNum || validating}
                    className="px-3 py-2 rounded-lg bg-maritime-cloud border border-maritime-steel hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {validating ? 'Verifying...' : 'Verify Clearance'}
                  </button>
                </div>
              </div>

              {/* Real-time Business Rule 6 Validation Badge */}
              {validationResult && (
                <div className={`p-3 rounded-lg border text-xs ${
                  validationResult.is_eligible 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800' 
                    : 'bg-red-50 border-red-300 text-red-800'
                }`}>
                  <div className="flex items-center space-x-2 font-bold mb-1">
                    {validationResult.is_eligible ? (
                      <><ShieldCheck className="w-4 h-4 text-emerald-600" /> <span>BRD Rule 6 Clearance: APPROVED</span></>
                    ) : (
                      <><ShieldAlert className="w-4 h-4 text-red-600" /> <span>BRD Rule 6 Clearance: REJECTED</span></>
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5">{validationResult.message}</p>
                  <div className="mt-2 pt-2 border-t border-black/10 flex justify-between text-[10px]">
                    <span>Current Status: <strong>{validationResult.current_status}</strong></span>
                    <span>Yard Slot: <strong>{validationResult.yard_location}</strong></span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={outSubmitting || !selectedTxId || (validationResult && !validationResult.is_eligible)}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-maritime-sky hover:bg-opacity-90 text-white font-semibold shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                <span>{outSubmitting ? 'Processing Exit...' : 'Authorize Gate-Out & Release Cargo'}</span>
              </button>
            </form>
          </div>

          <div className="mt-4 pt-3 border-t border-maritime-steel/60 text-[11px] text-slate-500">
            Upon gate-out, the container status is set to <strong>DEPARTED</strong> and its yard storage slot is automatically released.
          </div>
        </div>
      </div>

      {/* Gate Activity History Table */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel shadow-sm overflow-hidden">
        <div className="p-4 border-b border-maritime-steel flex items-center justify-between">
          <h4 className="font-bold text-sm text-maritime-navy">Recent Gate Movements & Audit Trail</h4>
          <span className="text-xs text-slate-500">BRD Rule 10 Verification</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-maritime-cloud text-slate-600 border-b border-maritime-steel">
              <tr>
                <th className="py-3 px-4 font-semibold">Truck Number</th>
                <th className="py-3 px-4 font-semibold">Driver Name</th>
                <th className="py-3 px-4 font-semibold">Loaded Container</th>
                <th className="py-3 px-4 font-semibold">Gate-In Timestamp</th>
                <th className="py-3 px-4 font-semibold">Gate-Out Timestamp</th>
                <th className="py-3 px-4 font-semibold">Dwell Duration</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maritime-steel/60">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No gate transactions found.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-maritime-ice/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-maritime-sky">
                      {tx.truck_number}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-maritime-navy">
                      {tx.driver_name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {tx.container_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {new Date(tx.gate_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {tx.gate_out_at ? new Date(tx.gate_out_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-semibold">
                      {tx.dwell_minutes !== null ? `${tx.dwell_minutes} mins` : 'In progress'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        tx.is_completed 
                          ? 'bg-slate-100 text-slate-600 border-slate-200' 
                          : 'bg-amber-100 text-amber-800 border-amber-300 animate-pulse'
                      }`}>
                        {tx.is_completed ? 'Departed' : 'Inside Port'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
