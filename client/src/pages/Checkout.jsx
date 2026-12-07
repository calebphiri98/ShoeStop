import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import API_URL from '../config/api';
import { whatsappLink } from '../config/contact';
import { formatCurrency, formatOrderDate } from '../config/orderFormat';
import './Checkout.css';
import {trackOrder} from '../analytics/tracking';

const CHECKOUT_KEY = 'shoestop.checkout.v1';
function getCheckoutKey(userId, cart, fallback) {
  const signature = JSON.stringify([userId, cart.map(i => [i.id,i.quantity,i.size || '',i.color || ''])]);
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHECKOUT_KEY) || 'null');
    if (saved?.signature === signature && saved.key) return saved.key;
  } catch { /* Storage unavailable. */ }
  if (fallback.current?.signature === signature) return fallback.current.key;
  const key = crypto.randomUUID();
  fallback.current = { signature, key };
  try { sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(fallback.current)); } catch { /* Keep in memory. */ }
  return key;
}
const Checkout = () => {
  const { cart, getCartTotal, clearCart, removeFromCart, updateQuantity, itemKey } = useCart();
  const { user, expireSession, loading: checkingSession } = useAuth();
  const navigate = useNavigate();
  const [shippingAddress, setShippingAddress] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [payNotice, setPayNotice] = useState(false);
  const [order, setOrder] = useState(null);
  const submission = useRef(false);
  const fallbackKey = useRef(null);
  const subtotal = getCartTotal();
  const shippingFee = cart.length ? 2500 : 0;
  const orderTotal = subtotal + shippingFee;
  const itemCount = cart.reduce((t,i) => t+i.quantity,0);

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (checkingSession) return;
    if (!user) { navigate('/login', { state:{ from:'/checkout' } }); return; }
    if (submission.current || !cart.length) return;
    setErrorMessage('');
    if (!/^\+?\d{9,15}$/.test(whatsappNumber.replace(/[\s()-]/g,''))) { setErrorMessage('Enter a valid phone number (9–15 digits).'); return; }
    submission.current = true; setLoading(true);
    try {
      const checkoutKey = getCheckoutKey(user.id,cart,fallbackKey);
      const response = await fetch(`${API_URL}/api/orders`, {
        method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${user.token}`},
        body:JSON.stringify({ shippingAddress, whatsappNumber, checkoutKey, cartItems:cart.map(({id,quantity,size,color})=>({id,quantity,size,color})) }),
        signal:AbortSignal.timeout(30000)
      });
      const data = await response.json().catch(()=>({}));
      if (response.status === 401) { expireSession(); throw new Error('Your session has expired. Sign in again; your bag is saved.'); }
      if (!response.ok || !data.orderId) throw new Error(data.error || 'Could not place the order. Please try again.');
      trackOrder(data.orderId,checkoutKey);
      setOrder(data);
      clearCart();
      try { sessionStorage.removeItem(CHECKOUT_KEY); } catch { /* noop */ }
    } catch(err) { setErrorMessage(err.name === 'TimeoutError' ? 'The server took too long. Retry with the same bag to check for your existing order.' : err.message); }
    finally { setLoading(false); submission.current = false; }
  }
  const renderItems = () => <ul className="co-items">{cart.map(item=>{
    const img = item.images?.[0] || item.image || item.imageUrl || item.image_url;
    return <li key={itemKey(item)} className="co-item ss-co-item">
      <div className="co-thumb" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy"/> : (item.name || '').charAt(0)}</div>
      <div className="co-item-info"><span className="co-item-name">{item.name}</span>{(item.size || item.color) && <span className="co-item-meta">{[item.size,item.color].filter(Boolean).join(' · ')}</span>}
        <div className="ss-co-quantity"><button type="button" disabled={loading || item.quantity <= 1} aria-label={`Reduce ${item.name} quantity`} onClick={()=>updateQuantity(item,item.quantity-1)}>−</button><span aria-live="polite">{item.quantity}</span><button type="button" disabled={loading || item.quantity >= Math.min(100,item.stock_quantity ?? 100)} aria-label={`Increase ${item.name} quantity`} onClick={()=>updateQuantity(item,item.quantity+1)}>+</button></div>
        <button type="button" disabled={loading} className="ss-co-remove" onClick={()=>removeFromCart(item)}>Remove</button>
      </div><span className="co-item-price">{formatCurrency(Number(item.price)*item.quantity)}</span>
    </li>;
  })}</ul>;
  const renderTotals = () => <div className="co-totals"><div className="co-totals-row"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div><div className="co-totals-row"><span>Delivery</span><span>{formatCurrency(shippingFee)}</span></div><div className="co-totals-row co-totals-row--grand"><span>Estimated total</span><span>{formatCurrency(orderTotal)}</span></div><p className="co-help">Final prices are confirmed by the store server.</p></div>;
  if (order) return <main className="co-page"><div className="co-container"><section className="co-card ss-co-confirm" aria-live="polite"><span className="ss-co-check" aria-hidden="true">✓</span><p className="ss-co-overline">ORDER RECEIVED</p><h1 className="co-title">Thank you for your order.</h1><p>Order <strong>#{order.orderId}</strong> is saved. No payment has been collected.</p><dl><div><dt>Placed</dt><dd>{formatOrderDate(order.created_at)}</dd></div><div><dt>Order total</dt><dd>{formatCurrency(order.total_amount)}</dd></div><div><dt>Status</dt><dd>{order.status || 'pending'}</dd></div></dl><div className="ss-co-actions"><Link to={user?.role === 'admin' ? '/admin' : '/dashboard'} className="co-button">View orders</Link><a className="ss-co-outline" href={whatsappLink(`Hello ShoeStop! I placed order #${order.orderId} for ${formatCurrency(order.total_amount)}. Please help me arrange payment and delivery.`)} target="_blank" rel="noopener noreferrer">Arrange payment on WhatsApp ↗</a><Link to="/shop" className="co-link">Continue shopping</Link></div></section></div></main>;
  return <main className="co-page"><div className="co-container">
    <header className="co-header"><Link to="/shop" className="co-link">← Continue shopping</Link><h1 className="co-title mt-4">Your bag &amp; checkout</h1><p className="co-subtitle">Review your items, enter delivery details and place your order online.</p></header>
    {!cart.length ? <section className="co-card ss-co-confirm"><h2 className="co-title">Your bag is empty</h2><p>Find something you love in our collection.</p><Link to="/shop" className="co-button">Shop now</Link></section> : <div className="co-grid ss-co-grid">
      <aside className="co-card ss-co-summary" aria-label="Order summary"><h2 className="co-card-title">Your bag ({itemCount})</h2><p className="co-card-hint">Review quantities before placing your order.</p>{renderItems()}{renderTotals()}</aside>
      <section className="co-card" aria-labelledby="co-delivery-title"><h2 className="co-card-title" id="co-delivery-title">Delivery &amp; payment</h2><p className="co-card-hint">One simple step to complete your order.</p>
        {checkingSession && <p role="status">Checking your session…</p>}
        {!checkingSession && !user && <div className="co-alert co-alert--notice"><p>Your bag is saved on this device. Sign in or create an account to place your order.</p><div className="ss-co-account"><Link to="/login" state={{from:'/checkout'}}>Sign in</Link><Link to="/signup" state={{from:'/checkout'}}>Create account</Link></div></div>}
        {errorMessage && <div className="co-alert co-alert--error" role="alert">{errorMessage}</div>}
        {!checkingSession && user ? <form onSubmit={handlePlaceOrder} className="co-form">
          <div className="co-field"><label className="co-label" htmlFor="co-address">Delivery address</label><textarea id="co-address" required minLength={5} maxLength={500} rows={3} autoComplete="street-address" disabled={loading} value={shippingAddress} onChange={e=>setShippingAddress(e.target.value)} className="co-textarea" placeholder="Area, street, house number, city"/></div>
          <div className="co-field"><label className="co-label" htmlFor="co-whatsapp">Phone / WhatsApp number</label><input id="co-whatsapp" type="tel" inputMode="tel" autoComplete="tel" required maxLength={24} disabled={loading} value={whatsappNumber} onChange={e=>setWhatsappNumber(e.target.value)} className="co-input" placeholder="+265 99 123 4567"/><p className="co-help">The shop can use this number to contact you about delivery.</p></div>
          <div className="ss-co-payment"><h3>Payment</h3><p>Place your order online now. You can arrange payment with the shop afterwards.</p><button type="button" className="ss-co-outline" disabled={loading} onClick={()=>setPayNotice(v=>!v)} aria-expanded={payNotice}>Pay now <span className="ss-co-coming">Coming soon</span></button>{payNotice && <p role="status" className="co-help">Online payment is not connected yet. No money will be collected. Use Place order below and contact the shop on WhatsApp if needed.</p>}</div>
          <button type="submit" className="co-button" disabled={loading}>{loading && <span className="co-spinner" aria-hidden="true"/>}{loading ? 'Placing your order…' : 'Place order online'}</button>
          <p className="co-help">Your order is saved immediately after successful submission. WhatsApp is optional for arranging payment and delivery.</p>
        </form> : !checkingSession && <p className="co-help">Account creation takes only a few fields. Your bag will still be here when you return.</p>}
      </section>
    </div>}
  </div></main>;
};
export default Checkout;
