import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Status login TIDAK disimpan di localStorage. Sumber kebenarannya adalah sesi di server
// (cookie httpOnly yang tidak bisa dibaca JavaScript). Saat aplikasi dibuka, frontend
// menanyakan ke REST API GET /api/v1/auth/me siapa pengguna yang sedang login.

const AuthContext = createContext(null);

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    const firstError = json.errors ? Object.values(json.errors).flat()[0] : null;
    throw new Error(firstError || json.message || 'Permintaan gagal diproses.');
  }
  return json;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [demoUsers, setDemoUsers] = useState([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('demo');

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/auth/me', { credentials: 'include', headers: { Accept: 'application/json' } });
      const json = await res.json().catch(() => ({}));
      setUser(res.ok && json.success ? json.data : null);
    } catch (e) {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    // Muat daftar akun demo hanya bila server mendukungnya (ENABLE_DEMO_AUTH=true).
    // Bila endpoint mengembalikan 404, demoUsers tetap kosong dan tab demo disembunyikan.
    fetch('/api/v1/auth/demo-users')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json?.success && setDemoUsers(json.data || []))
      .catch(() => {});
  }, [refreshUser]);

  // Bila sesi berakhir (API membalas 401), kembalikan tampilan ke status belum login
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('skilloka:session-expired', onExpired);
    return () => window.removeEventListener('skilloka:session-expired', onExpired);
  }, []);

  const login = useCallback(async (loginIdentifier, password) => {
    const json = await postJson('/api/v1/auth/login', { login: loginIdentifier, password });
    setUser(json.data);
    return json.data;
  }, []);

  // Akun demo tetap masuk lewat endpoint login yang sama (server memvalidasi sandi demo).
  // Sandi demo tidak diekspos sebagai konstanta publik; hanya dipakai di dalam konteks ini.
  const switchUser = useCallback(
    (demoUser) => login(demoUser.login_hint || demoUser.email || demoUser.phone, 'password123'),
    [login]
  );

  const register = useCallback(async (data) => {
    const json = await postJson('/api/v1/auth/register', data);
    setUser(json.data);
    return json.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await postJson('/api/v1/auth/logout');
    } catch (e) {
      // sesi mungkin sudah berakhir; tetap bersihkan tampilan
    }
    setUser(null);
  }, []);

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
        authLoading,
        refreshUser,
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
