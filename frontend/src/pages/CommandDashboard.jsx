import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  Ship, 
  Package, 
  Grid, 
  Truck, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  RefreshCw, 
  TrendingUp, 
  Layers, 
  Activity,
  ArrowUpRight
} from 'lucide-react';
import api from '../api/client';

export default function CommandDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/analytics/dashboard');
      setAnalytics(res.data);
    } catch (err) {
      console.error('Failed to load command analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleExportData = () => {
    if (!analytics) return;
    const blob = new Blob([JSON.stringify(analytics, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartport-operations-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpis = analytics?.kpis;

  const getStatusColor = (status) => {
    switch (status) {
      case 'READY_FOR_PICKUP':
        return 'bg-emerald-500 text-white';
      case 'IN_YARD':
        return 'bg-amber-500 text-white';
      case 'DISCHARGED':
        return 'bg-cyan-500 text-white';
      case 'INBOUND':
        return 'bg-blue-500 text-white';
      case 'DEPARTED':
        return 'bg-slate-400 text-white';
      case 'BERTHED':
        return 'bg-emerald-600 text-white';
      case 'ARRIVED':
        return 'bg-blue-600 text-white';
      case 'SCHEDULED':
        return 'bg-amber-600 text-white';
      default:
        return 'bg-slate-500 text-white';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Refresh */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-maritime-steel gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <BarChart3 className="w-5 h-5 text-maritime-sky" />
              <h3 className="text-lg font-bold text-maritime-navy">
                Digital Harbor Command Center • Executive Telemetry
              </h3>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                BRD Section 5.6
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Consolidated real-time operational dashboard for terminal managers and harbor directors.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportData}
              disabled={loading || !analytics}
              className="inline-flex items-center px-3 py-2 rounded-lg border border-maritime-steel bg-maritime-cloud hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors shadow-sm disabled:opacity-50"
              title="Export Report (BRD Section 12)"
            >
              <Download className="w-3.5 h-3.5 mr-1.5 text-maritime-sky" />
              Export Report (JSON)
            </button>
            <button
              onClick={fetchAnalytics}
              disabled={loading}
              className="p-2 rounded-lg border border-maritime-steel hover:bg-maritime-cloud text-slate-600 text-xs"
              title="Refresh Analytics"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 5-Key Operational KPI Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* Active Vessels */}
          <div className="bg-maritime-cloud p-3.5 rounded-xl border border-maritime-steel">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Active Vessels</span>
              <Ship className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-maritime-navy">{kpis?.active_vessels ?? '—'}</div>
            <div className="text-[10px] text-slate-500 mt-1">Berths & Anchorage</div>
          </div>

          {/* Containers in Terminal */}
          <div className="bg-maritime-cloud p-3.5 rounded-xl border border-maritime-steel">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>In-Yard Containers</span>
              <Package className="w-4 h-4 text-cyan-600" />
            </div>
            <div className="text-2xl font-bold text-maritime-navy">{kpis?.containers_in_yard ?? '—'}</div>
            <div className="text-[10px] text-slate-500 mt-1">Total: {kpis?.total_containers ?? '—'} manifests</div>
          </div>

          {/* Ready for Pickup */}
          <div className="bg-maritime-cloud p-3.5 rounded-xl border border-maritime-steel">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Ready for Pickup</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-600">{kpis?.ready_for_pickup ?? '—'}</div>
            <div className="text-[10px] text-slate-500 mt-1">Customs Cleared</div>
          </div>

          {/* Yard Storage Occupancy */}
          <div className="bg-maritime-cloud p-3.5 rounded-xl border border-maritime-steel">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Yard Utilization</span>
              <Grid className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-600">{kpis?.yard_occupancy_rate ?? 0}%</div>
            <div className="text-[10px] text-slate-500 mt-1">Terminal Saturation</div>
          </div>

          {/* Gate Throughput & Dwell */}
          <div className="bg-maritime-cloud p-3.5 rounded-xl border border-maritime-steel">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Avg Truck Dwell</span>
              <Clock className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-indigo-600">{kpis?.avg_dwell_minutes ?? '—'}m</div>
            <div className="text-[10px] text-slate-500 mt-1">{kpis?.trucks_inside_terminal ?? 0} trucks in gate</div>
          </div>
        </div>
      </div>

      {/* Visual Analytics Grid: Container Lifecycle Pipeline & Zone Saturation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Container Status Breakdown */}
        <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-maritime-steel mb-4">
            <h4 className="font-bold text-sm text-maritime-navy flex items-center space-x-2">
              <Package className="w-4 h-4 text-maritime-sky" />
              <span>Container Lifecycle Volume Breakdown</span>
            </h4>
            <span className="text-[11px] text-slate-500">Live Inventory</span>
          </div>

          <div className="space-y-3">
            {analytics?.container_status_breakdown?.map((st) => (
              <div key={st.status} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-maritime-navy">{st.status.replace('_', ' ')}</span>
                  <span className="text-slate-600">
                    <strong>{st.count}</strong> units ({st.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-maritime-steel/40 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${getStatusColor(st.status)}`}
                    style={{ width: `${Math.max(5, st.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Yard Storage Zone Density Report */}
        <div className="bg-maritime-white rounded-xl border border-maritime-steel p-6 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-maritime-steel mb-4">
            <h4 className="font-bold text-sm text-maritime-navy flex items-center space-x-2">
              <Grid className="w-4 h-4 text-maritime-sky" />
              <span>Yard Occupancy Report (BRD 5.6)</span>
            </h4>
            <span className="text-[11px] text-slate-500">By Spatial Block</span>
          </div>

          <div className="space-y-4">
            {analytics?.yard_zones?.map((z) => (
              <div key={z.zone} className="p-3 rounded-lg bg-maritime-cloud border border-maritime-steel">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-xs text-maritime-navy">{z.zone}</span>
                  <span className="text-xs font-bold text-maritime-sky">{z.rate}% Capacity</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mb-2">
                  <div
                    className="h-full bg-maritime-sky rounded-full transition-all duration-500"
                    style={{ width: `${z.rate}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Occupied: <strong>{z.occupied}</strong> slots</span>
                  <span>Vacant: <strong>{z.vacant}</strong> slots</span>
                  <span>Total: <strong>{z.total}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pending Pickup Report Table (BRD 5.6) */}
      <div className="bg-maritime-white rounded-xl border border-maritime-steel shadow-sm overflow-hidden">
        <div className="p-4 border-b border-maritime-steel flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm text-maritime-navy flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Pending Pickup Report (BRD 5.6)</span>
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Containers cleared by customs and awaiting gate truck collection.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
            {analytics?.pending_pickups?.length || 0} Awaiting Truck
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-maritime-cloud text-slate-600 border-b border-maritime-steel">
              <tr>
                <th className="py-3 px-4 font-semibold">Container Number</th>
                <th className="py-3 px-4 font-semibold">Carrier Vessel</th>
                <th className="py-3 px-4 font-semibold">Yard Slot Coordinate</th>
                <th className="py-3 px-4 font-semibold">Type & Weight</th>
                <th className="py-3 px-4 font-semibold">Cargo Description</th>
                <th className="py-3 px-4 font-semibold text-right">Gate Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maritime-steel/60">
              {analytics?.pending_pickups?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No containers currently pending pickup.
                  </td>
                </tr>
              ) : (
                analytics?.pending_pickups?.map((p) => (
                  <tr key={p.container_id} className="hover:bg-maritime-ice/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-maritime-sky">
                      {p.container_number}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {p.vessel_name || 'Shore-side'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-maritime-navy">
                      {p.yard_location}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <span className="font-semibold">{p.container_type}</span> ({p.weight_tons} T)
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 truncate max-w-xs">
                      {p.cargo_description || 'General Cargo'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3 h-3 mr-1" /> Ready for Gate-Out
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
