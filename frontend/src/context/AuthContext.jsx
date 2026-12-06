import { createContext, useContext, useState, useEffect } from 'react';
import api from '../utils/api';
import { extractRole } from '../utils/rbac';

export { extractRole };

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const token      = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (!token) {
        if (active) setLoading(false);
        return;
      }

      if (storedUser) {
        try {
          if (active) setUser(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem('user');
        }
      }

      // Validasi token & sinkronkan role + foto profil terbaru dari server
      try {
        const res = await api.get('/auth/me');
        const freshUser = res.data?.data || res.data;
        if (freshUser && active) {
          localStorage.setItem('user', JSON.stringify(freshUser));
          setUser(freshUser);
        }
      } catch {
        if (active) {
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user');
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    hydrateSession();
    return () => { active = false; };
  }, []);

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      const payload = res.data?.data || res.data;
      const token = payload?.token;
      const refreshToken = payload?.refresh_token;
      const userData = payload?.user;

      if (!token || !userData) {
        throw new Error('Response autentikasi tidak lengkap');
      }

      localStorage.setItem('token', token);
      if (refreshToken) {
        localStorage.setItem('refresh_token', refreshToken);
      }
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      return { success: true };
    } catch (e) {
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      setUser(null);
      return {
        success: false,
        message: e.response?.data?.message || e.message || 'Login gagal. Periksa email dan password Anda.',
      };
    }
  };

  const updateUser = (partialUser) => {
    setUser(prev => {
      const updated = { ...prev, ...partialUser };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    setUser(null);
    window.location.replace('/login');
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      updateUser,
      loading,
      isAuthenticated: !!user && !!localStorage.getItem('token'),
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
