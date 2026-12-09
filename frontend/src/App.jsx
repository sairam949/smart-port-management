import React, { useState, useEffect } from 'react';
import {
  Anchor,
  Ship,
  Package,
  Grid,
  Truck,
  BarChart3,
  Users,
  Shield,
  LogOut,
  Menu,
  X,
  Lock,
  Unlock,
  CheckCircle2,
  UserCog,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import api from './api/client';
import { API_ENDPOINTS } from './api/endpoints';
import { validatePersonName, validatePassword, extractApiError } from './utils/validation';
import Login from './pages/Login';
import RoleGuard from './components/RoleGuard';
import AdminUserManagement from './pages/AdminUserManagement';
import VesselManagement from './pages/VesselManagement';
import ContainerManagement from './pages/ContainerManagement';
import YardManagement from './pages/YardManagement';
import GateOperations from './pages/GateOperations';
import CommandDashboard from './pages/CommandDashboard';

const NAV_ITEMS = [
  {
    key: 'analytics',
    path: '/dashboard',
    label: 'Command Center',
    subtitle: 'Executive KPIs, yard density, and pending dispatches',
    icon: BarChart3,
    roles: ['ADMIN', 'OPERATIONS_MANAGER', 'OPERATIONS_OFFICER'],
    group: 'Operations',
  },
  {
    key: 'vessels',
    path: '/vessels',
    label: 'Vessels & Berths',
    subtitle: 'Vessel arrival schedules and berth assignments',
    icon: Ship,
    roles: ['ADMIN', 'OPERATIONS_OFFICER', 'OPERATIONS_MANAGER'],
    group: 'Operations',
  },
  {
    key: 'containers',
    path: '/containers',
    label: 'Containers',
    subtitle: 'Cargo manifest tracking and status audit trail',
    icon: Package,
    roles: ['ADMIN', 'OPERATIONS_OFFICER', 'YARD_OPERATOR', 'GATE_OPERATOR', 'OPERATIONS_MANAGER'],
    group: 'Operations',
  },
  {
    key: 'yard',
    path: '/yard',
    label: 'Yard Allocation',
    subtitle: '2D terminal block grid and container slot assignments',
    icon: Grid,
    roles: ['ADMIN', 'YARD_OPERATOR', 'OPERATIONS_MANAGER'],
    group: 'Operations',
  },
  {
    key: 'gate',
    path: '/gate',
    label: 'Gate Terminal',
    subtitle: 'Truck gate-in, clearance verification, and gate-out',
    icon: Truck,
    roles: ['ADMIN', 'GATE_OPERATOR', 'OPERATIONS_MANAGER'],
    group: 'Operations',
  },
  {
    key: 'admin_users',
    path: '/users',
    label: 'User Directory',
    subtitle: 'Manage terminal personnel accounts and role access',
    icon: Users,
    roles: ['ADMIN'],
    group: 'Administration',
  },
  {
    key: 'overview',
    path: '/access',
    label: 'Access & Roles',
    subtitle: 'Current session permissions across terminal modules',
    icon: Shield,
    roles: ['ADMIN', 'OPERATIONS_OFFICER', 'YARD_OPERATOR', 'GATE_OPERATOR', 'OPERATIONS_MANAGER'],
    group: 'Administration',
  },
];

function getTabFromPath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const match = NAV_ITEMS.find((item) => item.path === clean);
  return match ? match.key : null;
}

function MainDashboard() {
  const { user, hasAnyRole, updateProfile, logout } = useAuth();
  const toast = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [systemStatus, setSystemStatus] = useState('checking');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [profileError, setProfileError] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const getDefaultTab = (u) => {
    if (!u || !u.roles) return 'analytics';
    if (u.roles.includes('YARD_OPERATOR')) return 'yard';
    if (u.roles.includes('GATE_OPERATOR')) return 'gate';
    if (u.roles.includes('OPERATIONS_OFFICER')) return 'vessels';
    return 'analytics';
  };

  const [activeTab, setActiveTab] = useState(() => {
    return getTabFromPath(window.location.pathname) || getDefaultTab(user);
  });

  // Sync browser URL on initial load, user login, and popstate (Back/Forward)
  useEffect(() => {
    const syncUrlToTab = (tabKey, replace = false) => {
      const target = NAV_ITEMS.find((i) => i.key === tabKey);
      if (target && window.location.pathname !== target.path) {
        if (replace) {
          window.history.replaceState({ tab: tabKey }, '', target.path);
        } else {
          window.history.pushState({ tab: tabKey }, '', target.path);
        }
      }
    };

    const fromPath = getTabFromPath(window.location.pathname);
    if (!fromPath) {
      const fallback = getDefaultTab(user);
      setActiveTab(fallback);
      syncUrlToTab(fallback, true);
    } else {
      setActiveTab(fromPath);
    }

    const handlePopState = () => {
      const tab = getTabFromPath(window.location.pathname) || getDefaultTab(user);
      setActiveTab(tab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user?.email]);

  // Check backend + PostgreSQL health
  useEffect(() => {
    const checkHealth = () => {
      api
        .get(API_ENDPOINTS.HEALTH)
        .then((res) => {
          setSystemStatus(res.data?.status === 'online' ? 'online' : 'degraded');
        })
        .catch(() => setSystemStatus('offline'));
    };
    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => clearInterval(timer);
  }, []);

  const currentNav = NAV_ITEMS.find((item) => item.key === activeTab) || NAV_ITEMS[0];
  const operationsItems = NAV_ITEMS.filter((i) => i.group === 'Operations' && hasAnyRole(i.roles));
  const adminItems = NAV_ITEMS.filter((i) => i.group === 'Administration' && hasAnyRole(i.roles));

  const handleSelectTab = (key, queryString = '') => {
    setActiveTab(key);
    setSidebarOpen(false);
    const target = NAV_ITEMS.find((i) => i.key === key);
    if (target) {
      const nextUrl = `${target.path}${queryString}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.pushState({ tab: key }, '', nextUrl);
      }
    }
  };

  const navigateToPath = (fullPath) => {
    const [pathname, search] = fullPath.split('?');
    const tabKey = getTabFromPath(pathname);
    if (tabKey) {
      handleSelectTab(tabKey, search ? `?${search}` : '');
    }
  };

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const openProfileModal = () => {
    setProfileName(user?.full_name || '');
    setCurrentPw('');
    setNewPw('');
    setProfileError(null);
    setShowProfileModal(true);
    setSidebarOpen(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const nameErr = validatePersonName(profileName, 'Full name');
    if (nameErr) {
      setProfileError(nameErr);
      return;
    }
    if (newPw) {
      const pwErr = validatePassword(newPw, { minLength: 6 });
      if (pwErr) {
        setProfileError(pwErr);
        return;
      }
      if (!currentPw) {
        setProfileError('Enter your current password to set a new password.');
        return;
      }
    }
    setProfileSaving(true);
    setProfileError(null);
    try {
      await updateProfile({
        full_name: profileName.trim(),
        ...(newPw ? { current_password: currentPw, new_password: newPw } : {}),
      });
      toast.success('Profile updated');
      setShowProfileModal(false);
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to update profile'));
    } finally {
      setProfileSaving(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-maritime-navy flex items-center justify-center text-white">
            <Anchor className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 leading-tight">
              Smart Port
            </div>
            <div className="text-[11px] text-slate-500 leading-tight">
              Terminal OS
            </div>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operations
          </div>
          <nav className="space-y-0.5">
            {operationsItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleSelectTab(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-maritime-ice text-maritime-navy font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-maritime-sky' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {adminItems.length > 0 && (
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              System
            </div>
            <nav className="space-y-0.5">
              {adminItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleSelectTab(item.key)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-maritime-ice text-maritime-navy font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-maritime-sky' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-full bg-maritime-navy text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {user?.full_name}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {user?.roles?.map((r) => r.replace(/_/g, ' ')).join(', ')}
            </div>
          </div>
        </div>
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={openProfileModal}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Profile</span>
          </button>
          <button
            onClick={logout}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50/50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 h-full">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 truncate">
                {currentNav.label}
              </h1>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  systemStatus === 'online'
                    ? 'bg-emerald-500'
                    : systemStatus === 'checking'
                    ? 'bg-amber-400'
                    : 'bg-red-500'
                }`}
              />
              <span>
                {systemStatus === 'online'
                  ? 'Connected'
                  : systemStatus === 'checking'
                  ? 'Checking...'
                  : 'Degraded'}
              </span>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-8 py-6">
          {activeTab === 'analytics' && (
            <RoleGuard allowedRoles={['ADMIN', 'OPERATIONS_MANAGER', 'OPERATIONS_OFFICER']}>
              <CommandDashboard onNavigate={navigateToPath} />
            </RoleGuard>
          )}

          {activeTab === 'vessels' && (
            <RoleGuard allowedRoles={['ADMIN', 'OPERATIONS_OFFICER', 'OPERATIONS_MANAGER']}>
              <VesselManagement onNavigate={navigateToPath} />
            </RoleGuard>
          )}

          {activeTab === 'containers' && (
            <RoleGuard
              allowedRoles={[
                'ADMIN',
                'OPERATIONS_OFFICER',
                'YARD_OPERATOR',
                'GATE_OPERATOR',
                'OPERATIONS_MANAGER',
              ]}
            >
              <ContainerManagement onNavigate={navigateToPath} />
            </RoleGuard>
          )}

          {activeTab === 'yard' && (
            <RoleGuard allowedRoles={['ADMIN', 'YARD_OPERATOR', 'OPERATIONS_MANAGER']}>
              <YardManagement onNavigate={navigateToPath} />
            </RoleGuard>
          )}

          {activeTab === 'gate' && (
            <RoleGuard allowedRoles={['ADMIN', 'GATE_OPERATOR', 'OPERATIONS_MANAGER']}>
              <GateOperations onNavigate={navigateToPath} />
            </RoleGuard>
          )}

          {activeTab === 'admin_users' && (
            <RoleGuard allowedRoles={['ADMIN']}>
              <AdminUserManagement />
            </RoleGuard>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Session Access Permissions
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Signed in as <span className="font-medium text-slate-700">{user?.full_name}</span> (
                    {user?.roles?.map((r) => r.replace(/_/g, ' ')).join(', ')})
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md self-start sm:self-auto">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Active Session
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {NAV_ITEMS.filter((m) => m.key !== 'overview').map((m) => {
                  const Icon = m.icon;
                  const isAuthorized = hasAnyRole(m.roles);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      disabled={!isAuthorized}
                      onClick={() => isAuthorized && handleSelectTab(m.key)}
                      className={`text-left rounded-xl p-5 border transition-all ${
                        isAuthorized
                          ? 'bg-white border-slate-200 hover:border-maritime-sky hover:shadow-sm cursor-pointer'
                          : 'bg-slate-100/60 border-slate-200 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 text-maritime-navy flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                            isAuthorized
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {isAuthorized ? (
                            <>
                              <Unlock className="w-3 h-3" /> Authorized
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" /> Restricted
                            </>
                          )}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{m.label}</div>
                      <p className="text-xs text-slate-500 mt-1">{m.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* My Profile Modal (BRD Section 5.1) */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-md w-full shadow-xl">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">My Profile</h4>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{user?.email}</p>
              </div>
              <button
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {profileError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3">
                {profileError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs" noValidate>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  maxLength={100}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                <div>
                  <span className="text-[11px] text-slate-500 block">Role</span>
                  <span className="font-medium text-slate-800">
                    {user?.roles?.map((r) => r.replace(/_/g, ' ')).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Employee ID</span>
                  <span className="font-mono font-medium text-slate-800">
                    {user?.employee_id || '—'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="text-[11px] font-medium text-slate-500">
                  Change Password (Optional)
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Required only if changing password"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-maritime-sky/30"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium disabled:opacity-50"
                >
                  {profileSaving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthRouter />
      </ToastProvider>
    </AuthProvider>
  );
}

function AuthRouter() {
  const { user, token } = useAuth();

  useEffect(() => {
    if (!token || !user) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState({}, '', '/login');
      }
    }
  }, [token, user]);

  if (!token || !user) {
    return <Login />;
  }

  return <MainDashboard />;
}
