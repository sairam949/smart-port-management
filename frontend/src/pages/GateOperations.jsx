import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  LogOut,
  LogIn,
  Search,
  FileSpreadsheet,
} from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import {
  validateCode,
  validateOptionalCode,
  validatePersonName,
  validateTextLength,
  extractApiError,
} from '../utils/validation';

export default function GateOperations() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [readyContainers, setReadyContainers] = useState([]);
  const [dwellInfo, setDwellInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [logSearch, setLogSearch] = useState('');
  const [logFilter, setLogFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');

  const [inTruckNum, setInTruckNum] = useState('');
  const [inDriverName, setInDriverName] = useState('');
  const [inCompany, setInCompany] = useState('');
  const [inContainerNum, setInContainerNum] = useState('');
  const [inSubmitting, setInSubmitting] = useState(false);
  const [inError, setInError] = useState(null);
  const [inFieldErrors, setInFieldErrors] = useState({});

  const [selectedTxId, setSelectedTxId] = useState('');
  const [outContainerNum, setOutContainerNum] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('container') || '';
  });
  const [validationResult, setValidationResult] = useState(null);
  const [validating, setValidating] = useState(false);
  const [outSubmitting, setOutSubmitting] = useState(false);
  const [outError, setOutError] = useState(null);
  const [outFieldErrors, setOutFieldErrors] = useState({});

  const fetchGateData = async () => {
    setLoading(true);
    try {
      const [txRes, trucksRes, dwellRes, readyRes] = await Promise.all([
        api.get(API_ENDPOINTS.GATE.TRANSACTIONS, { params: { limit: 50 } }),
        api.get(API_ENDPOINTS.GATE.TRUCKS).catch(() => ({ data: [] })),
        api.get(API_ENDPOINTS.MODELS.DWELL_PREDICTION).catch(() => ({ data: null })),
        api
          .get(API_ENDPOINTS.CONTAINERS.LIST, { params: { status: 'READY_FOR_PICKUP' } })
          .catch(() => ({ data: [] })),
      ]);
      setTransactions(txRes.data);
      setTrucks(trucksRes.data || []);
      setDwellInfo(dwellRes.data || null);
      setReadyContainers(readyRes.data || []);
    } catch (err) {
      toast.error('Failed to load gate transactions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGateData();
    const params = new URLSearchParams(window.location.search);
    const prefillContainer = params.get('container');
    if (prefillContainer) {
      triggerValidation(prefillContainer);
    }
  }, []);

  const activeInside = transactions.filter((t) => !t.is_completed);

  const filteredTransactions = transactions.filter((tx) => {
    if (logFilter === 'active' && tx.is_completed) return false;
    if (logFilter === 'departed' && !tx.is_completed) return false;
    if (dateFilter === 'today') {
      const todayStr = new Date().toDateString();
      if (new Date(tx.gate_in_at).toDateString() !== todayStr) return false;
    }
    if (logSearch.trim()) {
      const q = logSearch.trim().toLowerCase();
      const hit =
        tx.truck_number?.toLowerCase().includes(q) ||
        tx.driver_name?.toLowerCase().includes(q) ||
        tx.container_number?.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const handleExportGateCsv = () => {
    if (!filteredTransactions.length) {
      toast.info('No gate transactions to export');
      return;
    }
    const headers = ['Truck', 'Driver', 'Container', 'Gate-In', 'Gate-Out', 'Dwell (mins)', 'Status'];
    const lines = [
      headers.join(','),
      ...filteredTransactions.map((tx) =>
        [
          tx.truck_number,
          `"${(tx.driver_name || '').replace(/"/g, '""')}"`,
          tx.container_number,
          new Date(tx.gate_in_at).toISOString(),
          tx.gate_out_at ? new Date(tx.gate_out_at).toISOString() : '',
          tx.dwell_minutes ?? '',
          tx.is_completed ? 'Departed' : 'Inside Port',
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gate-activity-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Gate activity report exported');
  };

  const handleTruckPlateChange = (val) => {
    setInTruckNum(val);
    if (inFieldErrors.inTruckNum) setInFieldErrors((p) => ({ ...p, inTruckNum: null }));
    const matched = trucks.find((t) => t.truck_number.toUpperCase() === val.trim().toUpperCase());
    if (matched) {
      setInDriverName(matched.driver_name || '');
      setInCompany(matched.company_name || '');
      setInFieldErrors((p) => ({ ...p, inDriverName: null, inCompany: null }));
    }
  };

  const handleGateIn = async (e) => {
    e.preventDefault();
    const errs = {
      inTruckNum: validateCode(inTruckNum, 'Truck plate number', 3),
      inDriverName: validatePersonName(inDriverName, 'Driver name'),
      inCompany: validateTextLength(inCompany, {
        label: 'Carrier company',
        required: false,
        max: 100,
      }),
      inContainerNum: validateOptionalCode(inContainerNum, 'Container number', 4),
    };
    if (errs.inTruckNum || errs.inDriverName || errs.inCompany || errs.inContainerNum) {
      setInFieldErrors(errs);
      return;
    }
    setInFieldErrors({});
    setInSubmitting(true);
    setInError(null);
    try {
      await api.post(API_ENDPOINTS.GATE.GATE_IN, {
        truck_number: inTruckNum.trim().toUpperCase(),
        driver_name: inDriverName.trim(),
        company_name: inCompany.trim() || undefined,
        container_number: inContainerNum.trim().toUpperCase() || undefined,
      });
      toast.success(`Gate-In recorded for ${inTruckNum.trim().toUpperCase()}`);
      setInTruckNum('');
      setInDriverName('');
      setInCompany('');
      setInContainerNum('');
      fetchGateData();
    } catch (err) {
      setInError(extractApiError(err, 'Gate-In processing failed'));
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
    } else if (!outContainerNum) {
      setOutContainerNum('');
    }
  };

  const triggerValidation = async (cNum) => {
    const errMsg = validateCode(cNum, 'Container number', 4);
    if (errMsg) {
      setOutFieldErrors((p) => ({ ...p, outContainerNum: errMsg }));
      return;
    }
    setOutFieldErrors((p) => ({ ...p, outContainerNum: null }));
    setValidating(true);
    setValidationResult(null);
    setOutError(null);
    try {
      const res = await api.get(API_ENDPOINTS.GATE.VALIDATE_PICKUP(cNum.trim().toUpperCase()));
      setValidationResult(res.data);
    } catch (err) {
      setOutError(extractApiError(err, 'Validation check failed'));
    } finally {
      setValidating(false);
    }
  };

  const handleGateOut = async (e) => {
    e.preventDefault();
    const errs = {
      selectedTxId: !selectedTxId ? 'Select an active vehicle inside the terminal.' : null,
      outContainerNum: validateOptionalCode(outContainerNum, 'Container number', 4),
    };
    if (errs.selectedTxId || errs.outContainerNum) {
      setOutFieldErrors(errs);
      return;
    }
    setOutFieldErrors({});
    setOutSubmitting(true);
    setOutError(null);
    try {
      await api.post(API_ENDPOINTS.GATE.GATE_OUT, {
        transaction_id: selectedTxId,
        container_number: outContainerNum.trim().toUpperCase() || undefined,
      });
      toast.success('Gate-Out completed and cargo released');
      setSelectedTxId('');
      setOutContainerNum('');
      setValidationResult(null);
      if (window.location.search) {
        window.history.replaceState({}, '', '/gate');
      }
      fetchGateData();
    } catch (err) {
      setOutError(extractApiError(err, 'Gate-Out processing failed'));
    } finally {
      setOutSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Datalists for quick operator entry */}
      <datalist id="registered-trucks-list">
        {trucks.map((t) => (
          <option key={t.id} value={t.truck_number}>
            {t.driver_name} {t.company_name ? `(${t.company_name})` : ''}
          </option>
        ))}
      </datalist>
      <datalist id="ready-containers-list">
        {readyContainers.map((c) => (
          <option key={c.id} value={c.container_number}>
            {c.container_type} · {c.cargo_description || 'Cleared'}
          </option>
        ))}
      </datalist>

      {/* KPI Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Inside Terminal</span>
            <span className="text-xl font-semibold text-amber-600 tabular-nums">
              {activeInside.length}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Total Gate-Ins</span>
            <span className="text-xl font-semibold text-slate-900 tabular-nums">
              {transactions.length}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">
              Completed Gate-Outs
            </span>
            <span className="text-xl font-semibold text-emerald-600 tabular-nums">
              {transactions.filter((t) => t.is_completed).length}
            </span>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200">
            <span className="text-[11px] text-slate-500 font-medium block">Est. Turnaround</span>
            <span className="text-xl font-semibold text-slate-900 tabular-nums">
              {dwellInfo?.predicted_gate_turnaround_mins ?? '—'}m
            </span>
          </div>
        </div>

        <button
          onClick={fetchGateData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Dual Gate Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gate-In */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <LogIn className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Gate-In Entry</h3>
                <p className="text-xs text-slate-500">Register arriving carrier trucks</p>
              </div>
            </div>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {trucks.length} known trucks
            </span>
          </div>

          {inError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
              {inError}
            </div>
          )}

          <form onSubmit={handleGateIn} className="space-y-3.5 text-xs" noValidate>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Truck Plate Number *
              </label>
              <input
                type="text"
                list="registered-trucks-list"
                maxLength={50}
                value={inTruckNum}
                onChange={(e) => handleTruckPlateChange(e.target.value)}
                placeholder="Type or select e.g. TRK-5520-NJ"
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                  inFieldErrors.inTruckNum
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-maritime-sky/30'
                }`}
              />
              {inFieldErrors.inTruckNum && (
                <p className="mt-1 text-[11px] text-red-600">{inFieldErrors.inTruckNum}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Driver Name *</label>
                <input
                  type="text"
                  maxLength={100}
                  value={inDriverName}
                  onChange={(e) => {
                    setInDriverName(e.target.value);
                    if (inFieldErrors.inDriverName)
                      setInFieldErrors((p) => ({ ...p, inDriverName: null }));
                  }}
                  placeholder="e.g. Samuel Green"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    inFieldErrors.inDriverName
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {inFieldErrors.inDriverName && (
                  <p className="mt-1 text-[11px] text-red-600">{inFieldErrors.inDriverName}</p>
                )}
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Carrier Company</label>
                <input
                  type="text"
                  maxLength={100}
                  value={inCompany}
                  onChange={(e) => {
                    setInCompany(e.target.value);
                    if (inFieldErrors.inCompany)
                      setInFieldErrors((p) => ({ ...p, inCompany: null }));
                  }}
                  placeholder="e.g. Apex Intermodal"
                  className={`w-full px-3 py-2 rounded-lg border bg-white focus:outline-none focus:ring-2 ${
                    inFieldErrors.inCompany
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                {inFieldErrors.inCompany && (
                  <p className="mt-1 text-[11px] text-red-600">{inFieldErrors.inCompany}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Pickup Container (Optional)
              </label>
              <input
                type="text"
                list="ready-containers-list"
                maxLength={50}
                value={inContainerNum}
                onChange={(e) => {
                  setInContainerNum(e.target.value);
                  if (inFieldErrors.inContainerNum)
                    setInFieldErrors((p) => ({ ...p, inContainerNum: null }));
                }}
                placeholder="e.g. MSCU-9021841"
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                  inFieldErrors.inContainerNum
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-maritime-sky/30'
                }`}
              />
              {inFieldErrors.inContainerNum && (
                <p className="mt-1 text-[11px] text-red-600">{inFieldErrors.inContainerNum}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={inSubmitting}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{inSubmitting ? 'Recording...' : 'Record Gate-In'}</span>
            </button>
          </form>
        </div>

        {/* Gate-Out */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <LogOut className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Gate-Out Clearance</h3>
                <p className="text-xs text-slate-500">Verify cargo release and authorize exit</p>
              </div>
            </div>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {readyContainers.length} ready units
            </span>
          </div>

          {outError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
              {outError}
            </div>
          )}

          <form onSubmit={handleGateOut} className="space-y-3.5 text-xs" noValidate>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Active Vehicle Inside Terminal *
              </label>
              <select
                value={selectedTxId}
                onChange={(e) => {
                  handleSelectActiveTruck(e.target.value);
                  if (outFieldErrors.selectedTxId)
                    setOutFieldErrors((p) => ({ ...p, selectedTxId: null }));
                }}
                className={`w-full px-3 py-2 rounded-lg border bg-white font-mono focus:outline-none focus:ring-2 ${
                  outFieldErrors.selectedTxId
                    ? 'border-red-400 focus:ring-red-200'
                    : 'border-slate-300 focus:ring-maritime-sky/30'
                }`}
              >
                <option value="">Select vehicle inside terminal...</option>
                {activeInside.map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {tx.truck_number} ({tx.driver_name}) · In:{' '}
                    {new Date(tx.gate_in_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </option>
                ))}
              </select>
              {outFieldErrors.selectedTxId && (
                <p className="mt-1 text-[11px] text-red-600">{outFieldErrors.selectedTxId}</p>
              )}
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Loaded Container Number
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  list="ready-containers-list"
                  maxLength={50}
                  value={outContainerNum}
                  onChange={(e) => {
                    setOutContainerNum(e.target.value);
                    if (outFieldErrors.outContainerNum)
                      setOutFieldErrors((p) => ({ ...p, outContainerNum: null }));
                  }}
                  placeholder="e.g. MSCU-9021841"
                  className={`flex-1 px-3 py-2 rounded-lg border bg-white font-mono uppercase focus:outline-none focus:ring-2 ${
                    outFieldErrors.outContainerNum
                      ? 'border-red-400 focus:ring-red-200'
                      : 'border-slate-300 focus:ring-maritime-sky/30'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => triggerValidation(outContainerNum)}
                  disabled={!outContainerNum || validating}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium text-slate-700 disabled:opacity-50"
                >
                  {validating ? 'Checking...' : 'Verify'}
                </button>
              </div>
              {outFieldErrors.outContainerNum && (
                <p className="mt-1 text-[11px] text-red-600">{outFieldErrors.outContainerNum}</p>
              )}
            </div>

            {validationResult && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  validationResult.is_eligible
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold mb-1">
                  {validationResult.is_eligible ? (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>Clearance Approved</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-red-600" />
                      <span>Clearance Blocked</span>
                    </>
                  )}
                </div>
                <p className="text-[11px]">{validationResult.message}</p>
                <div className="mt-2 pt-2 border-t border-black/10 flex justify-between text-[11px]">
                  <span>Status: {validationResult.current_status}</span>
                  <span>Slot: {validationResult.yard_location}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                outSubmitting ||
                !selectedTxId ||
                (validationResult && !validationResult.is_eligible)
              }
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              <span>{outSubmitting ? 'Processing...' : 'Authorize Gate-Out'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Gate Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Gate Movement Log</h3>
            <p className="text-xs text-slate-500">Latest 50 terminal gate transactions</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search truck or container..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
              />
            </div>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
            </select>
            <select
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="all">All</option>
              <option value="active">Inside Port</option>
              <option value="departed">Departed</option>
            </select>
            <button
              type="button"
              onClick={handleExportGateCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Truck</th>
                <th className="py-3 px-4 font-medium">Driver</th>
                <th className="py-3 px-4 font-medium">Container</th>
                <th className="py-3 px-4 font-medium">Gate-In</th>
                <th className="py-3 px-4 font-medium">Gate-Out</th>
                <th className="py-3 px-4 font-medium">Dwell</th>
                <th className="py-3 px-4 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No gate transactions match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {tx.truck_number}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      {tx.driver_name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {tx.container_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                      {new Date(tx.gate_in_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                      {tx.gate_out_at
                        ? new Date(tx.gate_out_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium tabular-nums">
                      {tx.dwell_minutes !== null ? `${tx.dwell_minutes}m` : 'Active'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          tx.is_completed
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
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
