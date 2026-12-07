import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import API_URL from '../config/api';
import PasswordField from '../components/PasswordField';
import './AuthPage.css';

export default function AuthPage({ signup = false, admin = false }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { user, login, loading } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from === '/checkout' || cart.length ? '/checkout' : '/dashboard';
  const count = cart.reduce((n,i) => n+i.quantity,0);
  if (loading) return <p role="status" className="p-8 text-center">Checking your session…</p>;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : from} replace />;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`${API_URL}/api/users/${signup ? 'register' : admin ? 'admin/login' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type':'application/json' },
        body: JSON.stringify(signup ? { name: name.trim(), email: email.trim(), password } : { email: email.trim(), password }),
        signal: AbortSignal.timeout(30000)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.user || !data.token) throw new Error(data.error || 'Could not complete the request. Try again.');
      if (data.user.role !== (admin ? 'admin' : 'customer')) throw new Error('Unexpected account role.');
      login(data.user, data.token);
      navigate(data.user.role === 'admin' ? '/admin' : from, { replace: true });
    } catch (err) { setError(err.name === 'TimeoutError' ? 'The server took too long to respond. Try signing in again.' : err.message); }
    finally { setBusy(false); }
  }
  return <main className="ss-auth">
    <div className="ss-auth-shell">
      <aside className="ss-auth-brand">
        <Link to="/" className="ss-auth-wordmark">SHOESTOP <span>&amp; MORE</span></Link>
        <div><p className="ss-auth-kicker">THE EVERYDAY EDIT</p><h2>Good shoes.<br/>Great days.</h2><p>Find a pair that feels like you. Shop your favourites and track your orders in one place.</p></div>
        <Link to="/shop" className="ss-auth-back">Explore the collection <span aria-hidden="true">↗</span></Link>
      </aside>
      <section className="ss-auth-panel">
        <Link to="/shop" className="ss-auth-backlink">← Back to shop</Link>
        <div className="ss-auth-inner">
          <p className="ss-auth-kicker">{admin ? 'ADMINISTRATION' : signup ? 'YOUR ACCOUNT' : 'WELCOME BACK'}</p>
          <h1>{admin ? 'Administrator sign in' : signup ? 'Create an account' : 'Sign in'}</h1>
          <p className="ss-auth-intro">{admin ? 'Sign in with your authorized administrator account.' : signup ? 'Start shopping and keep track of your orders.' : 'Enter your details to continue shopping.'}</p>
          {!admin && count > 0 && <p className="ss-auth-cart">Your bag is saved · {count} {count === 1 ? 'item' : 'items'}. Continue to checkout after signing in.</p>}
          {error && <p role="alert" className="ss-auth-error">{error}</p>}
          <form onSubmit={submit} className="ss-auth-form">
            {signup && <div><label htmlFor="auth-name">Full name</label><input id="auth-name" autoComplete="name" type="text" required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" disabled={busy}/></div>}
            <div><label htmlFor="auth-email">Email address</label><input id="auth-email" autoComplete="email" type="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" disabled={busy}/></div>
            <div><label htmlFor="auth-password">Password</label><PasswordField id="auth-password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 15 : undefined} disabled={busy}/>{signup && <small>Use at least 15 characters. A longer, unique password is recommended.</small>}</div>
            <button className="ss-auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
          </form>
          {!admin && <p className="ss-auth-switch">{signup ? 'Already have an account?' : 'New to ShoeStop?'} <Link to={signup ? '/login' : '/signup'} state={{ from }}>{signup ? 'Sign in' : 'Create an account'}</Link></p>}
          <p className="ss-auth-switch"><Link to={admin ? '/login' : '/admin/login'}>{admin ? 'Customer sign in' : 'Administrator sign in'}</Link></p>
        </div>
        <p className="ss-auth-foot">ShoeStop &amp; More · Malawi</p>
      </section>
    </div>
  </main>;
}
