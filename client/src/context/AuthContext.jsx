import React, { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import API_URL from '../config/api';
const AuthContext = createContext();
const KEY = 'shoestop.session.v2';
function readToken() {
  try { return sessionStorage.getItem(KEY) || null; } catch { return null; }
}
function storeToken(token) {
  try { localStorage.removeItem('user'); } catch { /* Old storage may be unavailable. */ }
  try { if (token) sessionStorage.setItem(KEY, token); else sessionStorage.removeItem(KEY); } catch { /* In-memory session still works. */ }
}
function validUser(user) { return Number.isSafeInteger(user?.id) && user.id > 0 && ['customer','admin'].includes(user.role); }
export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(readToken);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const current = useRef(token);
  const login = useCallback((data, nextToken) => {
    if (!validUser(data) || typeof nextToken !== 'string' || !nextToken) throw new Error('Invalid account response.');
    current.current = nextToken;
    storeToken(nextToken); setToken(nextToken); setUser({ ...data, token: nextToken }); setLoading(false);
  }, []);
  const expireSession = useCallback(() => {
    current.current = null; storeToken(null); setToken(null); setUser(null); setLoading(false);
  }, []);
  const logout = useCallback(() => {
    expireSession(); window.dispatchEvent(new Event('shoestop:logout'));
    try { sessionStorage.removeItem('shoestop.checkout.v1'); } catch { /* noop */ }
  }, [expireSession]);
  useEffect(() => { try { localStorage.removeItem('user'); } catch { /* noop */ } }, []);
  useEffect(() => {
    if (!token) return;
    let controller, initial = true, stopped = false;
    async function check() {
      if (stopped || current.current !== token || controller) return;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 20000);
      try {
        const response = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: controller.signal });
        if (stopped || current.current !== token) return;
        if (!response.ok) { if (initial || [401,403].includes(response.status)) expireSession(); return; }
        const data = await response.json();
        if (stopped || current.current !== token) return;
        if (!validUser(data.user)) { expireSession(); return; }
        setUser(old => old?.token === token && old.id === data.user.id && old.role === data.user.role && old.name === data.user.name && old.email === data.user.email ? old : { ...data.user, token });
      } catch { if (!stopped && current.current === token && initial) expireSession(); }
      finally { clearTimeout(timeout); controller = null; if (!stopped && current.current === token) { initial = false; setLoading(false); } }
    }
    void check();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void check(); }, 60000);
    const onFocus = () => { if (document.visibilityState === 'visible') void check(); };
    window.addEventListener('focus', onFocus); document.addEventListener('visibilitychange', onFocus);
    return () => { stopped = true; controller?.abort(); clearInterval(timer); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  }, [token, expireSession]);
  return <AuthContext.Provider value={{ user, login, logout, expireSession, loading }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => useContext(AuthContext);
