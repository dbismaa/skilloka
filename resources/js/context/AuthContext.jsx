import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const defaultUser = {
  id: 1,
  full_name: 'Ahmad Fauzi',
  phone: '081234567890',
  email: 'ahmad.fauzi@example.com',
  roles: ['buyer'],
  primary_role: 'buyer',
  provider_profile: null,
  primary_address: {
    id: 1,
    label: 'Rumah Utama',
    full_address: 'Jl. Pajajaran No. 42, RT 02 / RW 05, Baranangsiang, Bogor Timur',
    area_name: 'Bogor Timur',
  },
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('skilloka_auth_user');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
    }
    return defaultUser;
  });

  const [demoUsers, setDemoUsers] = useState([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('demo');

  const fetchDemoUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/auth/demo-users');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setDemoUsers(json.data);
        }
      }
    } catch (e) {
    }
  }, []);

  useEffect(() => {
    fetchDemoUsers();
  }, [fetchDemoUsers]);

  const switchUser = useCallback((newUser) => {
    setUser(newUser);
    try {
      localStorage.setItem('skilloka_auth_user', JSON.stringify(newUser));
    } catch (e) {
    }
  }, []);

  const login = useCallback(async (loginIdentifier, password) => {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        login: loginIdentifier,
        password,
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal masuk akun.');
    }

    switchUser(json.data);
    return json.data;
  }, [switchUser]);

  const register = useCallback(async (data) => {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Pendaftaran gagal.');
    }

    switchUser(json.data);
    return json.data;
  }, [switchUser]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    } catch (e) {
    }
    switchUser(defaultUser);
  }, [switchUser]);

  const openAuthModal = useCallback((initialTab = 'demo') => {
    setAuthModalTab(initialTab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        demoUsers,
        switchUser,
        login,
        register,
        logout,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        isProvider: user?.primary_role === 'provider',
        isAdmin: user?.primary_role === 'admin',
        isBuyer: user?.primary_role === 'buyer',
      }}
    >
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
