import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { extractApiError } from '../utils/validation';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('smartport_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('smartport_token'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const updateProfile = async (payload) => {
    const response = await api.patch(API_ENDPOINTS.AUTH.UPDATE_ME, payload);
    setUser(response.data);
    localStorage.setItem('smartport_user', JSON.stringify(response.data));
    return response.data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('smartport_token');
    localStorage.removeItem('smartport_user');
  };

  // Verify token on mount and listen for 401 expiration events
  useEffect(() => {
    const handleAuthExpired = () => {
      logout();
    };
    window.addEventListener('smartport:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('smartport:auth-expired', handleAuthExpired);
  }, []);

  useEffect(() => {
    if (token) {
      api.get(API_ENDPOINTS.AUTH.ME)
        .then((res) => {
          setUser(res.data);
          localStorage.setItem('smartport_user', JSON.stringify(res.data));
        })
        .catch(() => {
          logout();
        });
    }
  }, [token]);

  const login = async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(API_ENDPOINTS.AUTH.LOGIN, { email, password });
      const { access_token, user: userData } = response.data;
      
      setToken(access_token);
      setUser(userData);
      localStorage.setItem('smartport_token', access_token);
      localStorage.setItem('smartport_user', JSON.stringify(userData));
      return { success: true };
    } catch (err) {
      const msg = extractApiError(err, 'Invalid email or password');
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setLoading(false);
    }
  };

  const registerAdmin = async (fullName, email, password, employeeId = '') => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(API_ENDPOINTS.AUTH.REGISTER_ADMIN, {
        full_name: fullName,
        email,
        employee_id: employeeId || null,
        password,
      });
      const { access_token, user: userData } = response.data;

      setToken(access_token);
      setUser(userData);
      localStorage.setItem('smartport_token', access_token);
      localStorage.setItem('smartport_user', JSON.stringify(userData));
      return { success: true };
    } catch (err) {
      const msg = extractApiError(err, 'Failed to register admin profile');
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setLoading(false);
    }
  };

  const hasRole = (roleName) => {
    if (!user || !user.roles) return false;
    if (user.roles.includes('ADMIN')) return true; // Admins bypass
    return user.roles.includes(roleName);
  };

  const hasAnyRole = (roleNames = []) => {
    if (!user || !user.roles) return false;
    if (user.roles.includes('ADMIN')) return true;
    return roleNames.some((r) => user.roles.includes(r));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, error, login, registerAdmin, updateProfile, logout, hasRole, hasAnyRole, setError }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
