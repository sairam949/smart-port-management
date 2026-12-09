import React, { useState, useEffect } from 'react';
import {
  Ship,
  Package,
  Grid,
  Clock,
  CheckCircle2,
  Download,
  RefreshCw,
  ArrowRight,
  FileSpreadsheet,
  Search,
  MapPin,
  X,
} from 'lucide-react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { validateCode, extractApiError } from '../utils/validation';

export default function CommandDashboard({ onNavigate }) {
  const toast = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [quickTrackNum, setQuickTrackNum] = useState('');
  const [quickTrackData, setQuickTrackData] = useState(null);
  const [quickTracking, setQuickTracking] = useState(false);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await api.get(API_ENDPOINTS.ANALYTICS.DASHBOARD);
      setAnalytics(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      toast.error('Failed to load terminal analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchAnalytics, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const handleExportJson = () => {
    if (!analytics) return;
    const blob = new Blob([JSON.stringify(analytics, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terminal-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Operations JSON report exported');
  };

  const handleExportPickupsCsv = () => {
    const rows = analytics?.pending_pickups || [];
    if (!rows.length) {
      toast.info('No pending pickups to export');
      return;
    }
    const headers = ['Container Number', 'Vessel', 'Yard Slot', 'Type', 'Weight (T)', 'Cargo'];
    const csvLines = [
      headers.join(','),
      ...rows.map((p) =>
        [
          p.container_number,
          `"${(p.vessel_name || 'Shore-side').replace(/"/g, '""')}"`,
          p.yard_location,
          p.container_type,
          p.weight_tons,
          `"${(p.cargo_description || 'General Cargo').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pending-pickups-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Pending pickups CSV exported');
  };

  const handleQuickTrack = async (e) => {
    e.preventDefault();
    const errMsg = validateCode(quickTrackNum, 'Container number', 4);
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    setQuickTracking(true);
    try {
      const res = await api.get(
        API_ENDPOINTS.CONTAINERS.TRACK_BY_NUMBER(quickTrackNum.trim().toUpperCase())
      );
      setQuickTrackData(res.data);
    } catch (err) {
      toast.error(extractApiError(err, 'Container not found'));
    } finally {
      setQuickTracking(false);
    }
  };

  const kpis = analytics?.kpis;

  const getStatusBarColor = (status) => {
    switch (status) {
      case 'READY_FOR_PICKUP':
        return 'bg-emerald-500';
      case 'IN_YARD':
        return 'bg-amber-500';
      case 'DISCHARGED':
        return 'bg-cyan-500';
      case 'INBOUND':
        return 'bg-blue-600';
      case 'DEPARTED':
        return 'bg-slate-400';
      default:
        return 'bg-slate-500';
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Terminal Overview</h2>
          <p className="text-xs text-slate-500">
            {lastUpdated
              ? `Last synced at ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
              : 'Live vessel, container, yard, and gate metrics'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleQuickTrack} className="flex items-center gap-1.5">
            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={50}
                value={quickTrackNum}
                onChange={(e) => setQuickTrackNum(e.target.value)}
                placeholder="Track container #"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
              />
            </div>
            <button
              type="submit"
              disabled={quickTracking}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
            >
              {quickTracking ? '...' : 'Track'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              autoRefresh
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span>Auto-sync {autoRefresh ? 'On' : 'Off'}</span>
          </button>

          <button
            onClick={handleExportPickupsCsv}
            disabled={loading || !analytics}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleExportJson}
            disabled={loading || !analytics}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export JSON</span>
          </button>

          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => onNavigate?.('/vessels')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Active Vessels</span>
            <Ship className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {kpis?.active_vessels ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Berths & anchorage</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('/containers')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>In-Yard Units</span>
            <Package className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {kpis?.containers_in_yard ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {kpis?.total_containers ?? 0} total manifests
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('/gate')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Ready for Pickup</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-emerald-600 tabular-nums">
            {kpis?.ready_for_pickup ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Cleared for dispatch</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('/yard')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Yard Utilization</span>
            <Grid className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {kpis?.yard_occupancy_rate ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Active slot occupancy</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate?.('/gate')}
          className="text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 transition-colors col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Avg Truck Dwell</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
            {kpis?.avg_dwell_minutes ?? '—'}m
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {kpis?.trucks_inside_terminal ?? 0} trucks inside gate
          </div>
        </button>
      </div>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Container Lifecycle Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Container Status Breakdown
            </h3>
            <span className="text-[11px] text-slate-400">Live inventory</span>
          </div>

          <div className="space-y-3.5">
            {analytics?.container_status_breakdown?.length ? (
              analytics.container_status_breakdown.map((st) => (
                <div key={st.status} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {st.status.replace(/_/g, ' ')}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      <strong className="text-slate-900">{st.count}</strong> ({st.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getStatusBarColor(
                        st.status
                      )}`}
                      style={{ width: `${Math.max(4, st.percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                No container data available.
              </div>
            )}
          </div>
        </div>

        {/* Yard Zone Occupancy */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Yard Block Occupancy
            </h3>
            <button
              type="button"
              onClick={() => onNavigate?.('/yard')}
              className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
            >
              Open Yard Grid →
            </button>
          </div>

          <div className="space-y-3">
            {analytics?.yard_zones?.length ? (
              analytics.yard_zones.map((z) => (
                <div
                  key={z.zone}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80"
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="font-medium text-xs text-slate-900">{z.zone}</span>
                    <span className="text-xs font-semibold text-slate-900 tabular-nums">
                      {z.rate}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden mb-2">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-500"
                      style={{ width: `${z.rate}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Occupied: {z.occupied}</span>
                    <span>Vacant: {z.vacant}</span>
                    <span>Total: {z.total}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                No yard blocks configured.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pending Pickups Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Pending Pickups</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cleared containers awaiting truck gate dispatch
            </p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
            {analytics?.pending_pickups?.length || 0} Ready
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-medium">Container</th>
                <th className="py-2.5 px-4 font-medium">Vessel</th>
                <th className="py-2.5 px-4 font-medium">Yard Slot</th>
                <th className="py-2.5 px-4 font-medium">Type & Weight</th>
                <th className="py-2.5 px-4 font-medium">Cargo</th>
                <th className="py-2.5 px-4 font-medium text-right">Dispatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!analytics?.pending_pickups?.length ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No containers currently pending pickup.
                  </td>
                </tr>
              ) : (
                analytics.pending_pickups.map((p) => (
                  <tr key={p.container_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {p.container_number}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {p.vessel_name || 'Shore-side'}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-700">
                      {p.yard_location}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {p.container_type} · {p.weight_tons}T
                    </td>
                    <td className="py-3 px-4 text-slate-600 truncate max-w-xs">
                      {p.cargo_description || 'General Cargo'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate?.(`/gate?container=${encodeURIComponent(p.container_number)}`)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      >
                        <span>Dispatch</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Container Track Result Modal */}
      {quickTrackData && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-lg w-full shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 font-mono">
                  {quickTrackData.container.container_number}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {quickTrackData.container.cargo_description || 'General Cargo'} ·{' '}
                  {quickTrackData.container.container_type} · {quickTrackData.container.weight_tons}T
                </p>
              </div>
              <button
                onClick={() => setQuickTrackData(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  Current Location
                </span>
                <span className="font-semibold text-slate-900">
                  {quickTrackData.container.current_location}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Status</span>
                  <span className="font-semibold text-slate-900">
                    {quickTrackData.container.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Vessel</span>
                  <span className="font-semibold text-slate-900">
                    {quickTrackData.vessel?.vessel_name || 'Shore-side'}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Yard Slot</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {quickTrackData.active_allocation?.slot_code || '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-between">
              <button
                type="button"
                onClick={() => {
                  setQuickTrackData(null);
                  onNavigate?.('/containers');
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                View full manifest →
              </button>
              <button
                type="button"
                onClick={() => setQuickTrackData(null)}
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
