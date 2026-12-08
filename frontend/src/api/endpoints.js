export const API_ENDPOINTS = {
  HEALTH: '/api/health',
  AUTH: {
    LOGIN: '/api/auth/login',
    ME: '/api/auth/me',
    ROLES: '/api/auth/roles',
    SEED: '/api/auth/seed',
  },
  USERS: {
    LIST: '/api/users',
    CREATE: '/api/users',
    UPDATE_STATUS: (userId, isActive) => `/api/users/${userId}/status?is_active=${isActive}`,
  },
  VESSELS: {
    LIST: '/api/vessels',
    DETAIL: (vesselId) => `/api/vessels/${vesselId}`,
    CREATE: '/api/vessels',
    UPDATE: (vesselId) => `/api/vessels/${vesselId}`,
    DELETE: (vesselId) => `/api/vessels/${vesselId}`,
  },
  CONTAINERS: {
    LIST: '/api/containers',
    DETAIL: (containerId) => `/api/containers/${containerId}`,
    CREATE: '/api/containers',
    UPDATE_STATUS: (containerId) => `/api/containers/${containerId}/status`,
    HISTORY: (containerId) => `/api/containers/${containerId}/history`,
  },
  YARD: {
    SLOTS: '/api/yard/slots',
    CREATE_SLOT: '/api/yard/slots',
    SUMMARY: '/api/yard/summary',
    ALLOCATE: '/api/yard/allocate',
    RELOCATE: '/api/yard/relocate',
    RELEASE: (containerId) => `/api/yard/release/${containerId}`,
  },
  GATE: {
    TRANSACTIONS: '/api/gate/transactions',
    TRUCKS: '/api/gate/trucks',
    GATE_IN: '/api/gate/in',
    GATE_OUT: '/api/gate/out',
    VALIDATE_PICKUP: (containerNumber) =>
      `/api/gate/validate-pickup/${encodeURIComponent(containerNumber)}`,
  },
  MODELS: {
    RECOMMEND_SLOT: '/api/models/recommend-slot',
    DWELL_PREDICTION: '/api/models/dwell-prediction',
    YARD_EFFICIENCY: '/api/models/yard-efficiency',
  },
  ANALYTICS: {
    DASHBOARD: '/api/analytics/dashboard',
    PENDING_PICKUPS: '/api/analytics/pending-pickups',
  },
};
