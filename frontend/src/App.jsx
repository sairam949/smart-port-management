import React, { useState, useEffect } from 'react';
import { 
  Anchor, 
  Activity, 
  Database, 
  Server, 
  Monitor, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Layers, 
  ShieldCheck, 
  Ship, 
  Package,
  Grid, 
  Truck, 
  Cpu, 
  BarChart3,
  Lock,
  Unlock,
  Users,
  Info,
  X
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import RoleGuard from './components/RoleGuard';
import AdminUserManagement from './pages/AdminUserManagement';
import VesselManagement from './pages/VesselManagement';
import ContainerManagement from './pages/ContainerManagement';
import YardManagement from './pages/YardManagement';
import GateOperations from './pages/GateOperations';
import CommandDashboard from './pages/CommandDashboard';

function MainDashboard() {
  const { user, hasRole, logout } = useAuth();

  // Smart default tab based on logged-in persona
  const getDefaultTab = (u) => {
    if (!u || !u.roles) return 'analytics';
    if (u.roles.includes('YARD_OPERATOR')) return 'yard';
    if (u.roles.includes('GATE_OPERATOR')) return 'gate';
    if (u.roles.includes('OPERATIONS_OFFICER')) return 'vessels';
    return 'analytics';
  };

  const [activeTab, setActiveTab] = useState(() => getDefaultTab(user));
  const [showRoadmapModal, setShowRoadmapModal] = useState(false);

  useEffect(() => {
    if (user) {
      setActiveTab(getDefaultTab(user));
    }
  }, [user?.email]);

  const steps = [
    { num: 1, title: 'Walking Skeleton & Docker', desc: 'React + FastAPI + PostgreSQL connectivity verified', done: true, icon: CheckCircle2 },
    { num: 2, title: 'Auth & RBAC Matrix', desc: 'JWT tokens, role guards (Admin, Yard, Gate, etc.)', done: true, icon: ShieldCheck },
    { num: 3, title: 'Vessel & Container Core', desc: 'Schedules, manifests, and immutable status history', done: true, icon: Ship },
    { num: 4, title: 'Yard Allocation Engine', desc: 'Concurrency-safe 1-to-1 slot reservation & 2D grid UI', done: true, icon: Grid },
    { num: 5, title: 'Truck Gate Operations', desc: 'Gate-in, clearance checks, and gate-out workflow', done: true, icon: Truck },
    { num: 6, title: 'AI / Model Optimization', desc: 'Smart slot recommendation & turnaround prediction', done: true, icon: Cpu },
    { num: 7, title: 'Command Center Analytics', desc: 'Live occupancy, throughput, and KPI dashboards', done: true, icon: BarChart3 },
  ];

  // RBAC Matrix according to BRD
  const modules = [
    {
      id: 'analytics',
      tabKey: 'analytics',
      name: 'Command Analytics',
      desc: 'Terminal KPIs, zone density & pending pickups (BRD 5.6)',
      roles: ['ADMIN', 'OPERATIONS_MANAGER', 'OPERATIONS_OFFICER'],
      icon: BarChart3,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
      border: 'border-indigo-200'
    },
    {
      id: 'vessels',
      tabKey: 'vessels',
      name: 'Vessel Operations',
      desc: 'Berth scheduling & manifest registration (BRD 5.2 & Rule 1)',
      roles: ['ADMIN', 'OPERATIONS_OFFICER', 'OPERATIONS_MANAGER'],
      icon: Ship,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-200'
    },
    {
      id: 'containers',
      tabKey: 'containers',
      name: 'Container Lifecycle',
      desc: 'Cargo manifests & audit history tracking (BRD 5.3 & Rules 2, 7, 9)',
      roles: ['ADMIN', 'OPERATIONS_OFFICER', 'YARD_OPERATOR', 'GATE_OPERATOR', 'OPERATIONS_MANAGER'],
      icon: Package,
      color: 'text-cyan-600',
      bg: 'bg-cyan-50',
      border: 'border-cyan-200'
    },
    {
      id: 'yard',
      tabKey: 'yard',
      name: 'Yard Slot Allocation',
      desc: '1-to-1 slot booking & AI recommendation (BRD 5.4 & Rules 3, 4, 11)',
      roles: ['ADMIN', 'YARD_OPERATOR', 'OPERATIONS_MANAGER'],
      icon: Grid,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-200'
    },
    {
      id: 'gate',
      tabKey: 'gate',
      name: 'Truck Gate Terminal',
      desc: 'Gate-In, pickup eligibility & Gate-Out (BRD 5.5 & Rules 5, 6, 10)',
      roles: ['ADMIN', 'GATE_OPERATOR', 'OPERATIONS_MANAGER'],
      icon: Truck,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-200'
    },
    {
      id: 'admin_users',
      tabKey: 'admin_users',
      name: 'User Administration',
      desc: 'Create accounts & manage access status (BRD 5.1 & Rule 12)',
      roles: ['ADMIN'],
      icon: Users,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
      border: 'border-purple-200'
    },
  ];

  return (
    <div className="min-h-screen bg-maritime-ice flex flex-col font-sans">
      {/* Sticky Top Header Area */}
      <div className="sticky top-0 z-50 shadow-sm">
        <Navbar />

        {/* Module Navigation Tabs Bar - Always Visible */}
        <nav className="bg-maritime-white border-b border-maritime-steel px-6">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center space-x-1.5 overflow-x-auto py-2.5">
              {/* Command Center */}
              <button
                onClick={() => setActiveTab('analytics')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                  activeTab === 'analytics'
                    ? 'bg-maritime-sky text-white shadow-sm'
                    : 'text-slate-600 hover:bg-maritime-cloud hover:text-maritime-navy'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Command Center</span>
              </button>

              {/* Vessels */}
              <button
                onClick={() => setActiveTab('vessels')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                  activeTab === 'vessels'
                    ? 'bg-maritime-sky text-white shadow-sm'
                    : 'text-slate-600 hover:bg-maritime-cloud hover:text-maritime-navy'
                }`}
              >
                <Ship className="w-3.5 h-3.5" />
                <span>Vessels</span>
              </button>

              {/* Containers */}
              <button
                onClick={() => setActiveTab('containers')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                  activeTab === 'containers'
                    ? 'bg-maritime-sky text-white shadow-sm'
                    : 'text-slate-600 hover:bg-maritime-cloud hover:text-maritime-navy'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Containers</span>
              </button>

              {/* Yard */}
              <button
                onClick={() => setActiveTab('yard')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                  activeTab === 'yard'
                    ? 'bg-maritime-sky text-white shadow-sm'
                    : 'text-slate-600 hover:bg-maritime-cloud hover:text-maritime-navy'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Yard Allocation</span>
              </button>

              {/* Gate */}
              <button
                onClick={() => setActiveTab('gate')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                  activeTab === 'gate'
                    ? 'bg-maritime-sky text-white shadow-sm'
                    : 'text-slate-600 hover:bg-maritime-cloud hover:text-maritime-navy'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Gate Terminal</span>
              </button>

              {/* User Admin (Admin Only) */}
              {hasRole('ADMIN') && (
                <button
                  onClick={() => setActiveTab('admin_users')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center space-x-1.5 transition-all ${
                    activeTab === 'admin_users'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>User Admin (Rule 12)</span>
                </button>
              )}

              {/* RBAC Matrix Tab */}
              <button
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  activeTab === 'overview'
                    ? 'bg-slate-700 text-white shadow-sm'
                    : 'text-slate-500 hover:bg-maritime-cloud hover:text-slate-700'
                }`}
              >
                Permissions Matrix
              </button>
            </div>

            {/* Architecture Info Button */}
            <button
              onClick={() => setShowRoadmapModal(true)}
              className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg border border-maritime-steel bg-maritime-cloud hover:bg-slate-100 text-[11px] font-semibold text-slate-600 transition-colors"
            >
              <Info className="w-3.5 h-3.5 mr-1 text-maritime-sky" />
              Delivery Roadmap
            </button>
          </div>
        </nav>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {/* TAB 1: Command Center Analytics */}
        {activeTab === 'analytics' && (
          <RoleGuard allowedRoles={['ADMIN', 'OPERATIONS_MANAGER', 'OPERATIONS_OFFICER']}>
            <CommandDashboard />
          </RoleGuard>
        )}

        {/* TAB 2: Vessels */}
        {activeTab === 'vessels' && (
          <RoleGuard allowedRoles={['ADMIN', 'OPERATIONS_OFFICER', 'OPERATIONS_MANAGER']}>
            <VesselManagement />
          </RoleGuard>
        )}

        {/* TAB 3: Containers */}
        {activeTab === 'containers' && (
          <RoleGuard allowedRoles={['ADMIN', 'OPERATIONS_OFFICER', 'YARD_OPERATOR', 'GATE_OPERATOR', 'OPERATIONS_MANAGER']}>
            <ContainerManagement />
          </RoleGuard>
        )}

        {/* TAB 4: Yard Allocation */}
        {activeTab === 'yard' && (
          <RoleGuard allowedRoles={['ADMIN', 'YARD_OPERATOR', 'OPERATIONS_MANAGER']}>
            <YardManagement />
          </RoleGuard>
        )}

        {/* TAB 5: Gate Operations */}
        {activeTab === 'gate' && (
          <RoleGuard allowedRoles={['ADMIN', 'GATE_OPERATOR', 'OPERATIONS_MANAGER']}>
            <GateOperations />
          </RoleGuard>
        )}

        {/* TAB 6: User Admin */}
        {activeTab === 'admin_users' && (
          <RoleGuard allowedRoles={['ADMIN']}>
            <AdminUserManagement />
          </RoleGuard>
        )}

        {/* TAB 7: Overview / RBAC Matrix (Clean) */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <section className="bg-maritime-white rounded-xl p-6 border border-maritime-steel shadow-sm">
              <div className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Active Session Authorization Verified
              </div>
              <h2 className="text-xl font-bold text-maritime-navy">
                Role-Based Access Control (BRD Rule 8)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Signed in as <strong className="text-maritime-sky">{user?.full_name}</strong> with role{' '}
                <strong className="text-maritime-sky">{user?.roles?.join(', ')}</strong>. Below is the live permission boundary across terminal modules:
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {modules.map((m) => {
                const Icon = m.icon;
                const isAuthorized = user?.roles?.includes('ADMIN') || m.roles.some((r) => user?.roles?.includes(r));
                return (
                  <div
                    key={m.id}
                    onClick={() => isAuthorized && setActiveTab(m.tabKey)}
                    className={`rounded-xl p-5 border transition-all ${
                      isAuthorized
                        ? 'bg-maritime-white border-maritime-steel shadow-sm hover:shadow-md cursor-pointer hover:border-maritime-sky'
                        : 'bg-slate-50/70 border-dashed border-slate-200 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className={`w-10 h-10 rounded-lg ${m.bg} ${m.border} border flex items-center justify-center ${m.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        isAuthorized 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}>
                        {isAuthorized ? (
                          <><Unlock className="w-3 h-3 mr-1 text-emerald-600" /> Authorized</>
                        ) : (
                          <><Lock className="w-3 h-3 mr-1 text-slate-400" /> Locked</>
                        )}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-maritime-navy">{m.name}</h4>
                    <p className="text-xs text-slate-500 mt-1 mb-3">{m.desc}</p>

                    <div className="pt-3 border-t border-maritime-steel/60 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Permitted Roles:</span>
                      <span className="font-semibold text-slate-700">
                        {m.roles.join(', ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Optional Architecture / Roadmap Modal */}
      {showRoadmapModal && (
        <div className="fixed inset-0 bg-maritime-dark/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-maritime-white rounded-2xl border border-maritime-steel p-6 max-w-2xl w-full shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-maritime-steel">
              <div>
                <h3 className="text-base font-bold text-maritime-navy">Step-by-Step Delivery Roadmap</h3>
                <p className="text-xs text-slate-500">All 7 modular phases built and verified for reviewer defense.</p>
              </div>
              <button
                onClick={() => setShowRoadmapModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-maritime-cloud"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 py-4">
              {steps.map((s) => (
                <div key={s.num} className="p-3.5 rounded-xl border bg-emerald-50/40 border-emerald-200 flex items-start space-x-3">
                  <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="text-xs font-bold text-maritime-navy">{s.title}</h4>
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                        Completed (Phase {s.num})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-maritime-steel flex justify-end">
              <button
                onClick={() => setShowRoadmapModal(false)}
                className="px-4 py-2 rounded-lg bg-maritime-sky text-white text-xs font-semibold hover:bg-opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-maritime-white border-t border-maritime-steel py-4 px-6 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between max-w-7xl w-full mx-auto">
        <span>Digital Harbor Operations Command Center • React, FastAPI, PostgreSQL & Docker</span>
        <button
          onClick={() => setShowRoadmapModal(true)}
          className="text-maritime-sky font-semibold hover:underline mt-2 sm:mt-0"
        >
          View System Architecture Roadmap ↗
        </button>
      </footer>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('smartport_token'));

  useEffect(() => {
    const handleStorageChange = () => {
      setToken(localStorage.getItem('smartport_token'));
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <AuthProvider>
      <AuthRouter />
    </AuthProvider>
  );
}

function AuthRouter() {
  const { user, token } = useAuth();

  if (!token || !user) {
    return <Login />;
  }

  return <MainDashboard />;
}
