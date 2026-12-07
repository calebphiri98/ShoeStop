import React, { createContext, useState, useEffect, useContext } from 'react';
import API_URL from '../config/api';
const AuthContext = createContext();
function readUser() {
  try { const u = JSON.parse(localStorage.getItem('user')); return u?.token && typeof u.token === 'string' ? u : null; } catch { return null; }
}
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readUser);
  const [loading, setLoading] = useState(false);
  const login = (userData, token) => {
    const value = { ...userData, token };
    try { localStorage.setItem('user', JSON.stringify(value)); } catch { /* In-memory session still works. */ }
    setUser(value);
  };
  const expireSession = () => { try { localStorage.removeItem('user'); } catch { /* noop */ } setUser(null); };
  const logout = () => {
    expireSession();
    window.dispatchEvent(new Event('shoestop:logout'));
    try { sessionStorage.removeItem('shoestop.checkout.v1'); } catch { /* noop */ }
  };
  useEffect(() => {
    if (!user?.token) return;
    const controller = new AbortController();
    const token = user.token;
    fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(async res => {
        if (controller.signal.aborted) return;
        if (res.status === 401 || res.status === 403) { expireSession(); return; }
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted) login(data.user, token);
      }).catch(() => {});
    return () => controller.abort();
  }, [user?.token]);
  return <AuthContext.Provider value={{ user, login, logout, expireSession, loading }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => useContext(AuthContext);
