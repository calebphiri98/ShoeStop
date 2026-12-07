import React, { useEffect, useRef, useState } from 'react';
import { formatOrderDate, formatCurrency } from '../../config/orderFormat';

const OrderProductImage = ({ images, name }) => {
  const source = Array.isArray(images) ? images.find(image => typeof image === 'string' && image.trim()) : null;
  const [failedSource, setFailedSource] = useState(null);
  return (
    <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 bg-neutralBg border border-gray-200 rounded-md overflow-hidden flex items-center justify-center">
      {source && failedSource !== source ? (
        <img src={source} alt={name} className="w-full h-full object-contain" onError={() => setFailedSource(source)} />
      ) : (
        <span className="text-[10px] text-gray-500 text-center px-2">Image unavailable</span>
      )}
    </div>
  );
};

const OrderDetails = ({ order, onClose }) => {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    closeRef.current?.focus();
  }, []);

  const items = Array.isArray(order.items) ? order.items : [];
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const subtotal = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.price_at_time), 0);
  const orderId = order.id || order._id;
  const difference = Math.round((Number(order.total_amount) - subtotal) * 100) / 100;
  return (
    <dialog ref={dialogRef} onClose={onClose} aria-labelledby="admin-order-title"
      className="fixed inset-0 m-auto w-[calc(100%_-_1.5rem)] sm:w-[calc(100%_-_3rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-lg border border-gray-200 bg-white p-0 text-primary shadow-xl backdrop:bg-black/60">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-200 bg-white px-4 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Order details</p>
          <h2 id="admin-order-title" className="text-xl sm:text-2xl font-bold mt-1">Order #{orderId}</h2>
          <p className="mt-1 text-xs sm:text-sm text-gray-600">{formatOrderDate(order.created_at)}</p>
        </div>
        <button ref={closeRef} type="button" onClick={() => dialogRef.current.close()} aria-label="Close order details" className="shrink-0 h-10 w-10 rounded border border-gray-200 text-xl hover:bg-neutralBg focus-visible:outline-2 focus-visible:outline-offset-2">&times;</button>
      </div>
      <div className="p-4 sm:p-6 space-y-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md bg-neutralBg p-4 text-sm">
          <div><dt className="text-xs text-gray-500">Customer</dt><dd className="font-semibold break-words mt-1">{order.customer_name || `Customer #${order.user_id ?? 'Unknown'}`}</dd></div>
          <div><dt className="text-xs text-gray-500">Order status</dt><dd className="font-semibold capitalize mt-1">{order.status || 'pending'}</dd></div>
          <div><dt className="text-xs text-gray-500">Delivery address</dt><dd className="font-semibold break-words mt-1">{order.shipping_address || 'Not provided'}</dd></div>
          <div><dt className="text-xs text-gray-500">Phone / WhatsApp</dt><dd className="font-semibold break-words mt-1">{order.whatsapp_number || 'Not provided'}</dd></div>
        </dl>
        <section aria-label="Ordered products">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-bold text-base">Ordered products</h3>
            <span className="text-xs text-gray-500">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
          </div>
          {items.length === 0 ? (
            <p className="rounded border border-gray-200 p-4 text-sm text-gray-600">No item details are available for this order. Check whether its items were removed or the order was cancelled.</p>
          ) : (
            <div className="divide-y divide-gray-200 border border-gray-200 rounded-md">
              {items.map((item, index) => {
                const name = item.product_name || `Product #${item.product_id ?? 'Unknown'}`;
                return (
                  <article key={item.item_id ?? index} className="flex gap-3 sm:gap-4 p-3 sm:p-4 items-start">
                    <OrderProductImage images={item.product_images} name={name} />
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-sm sm:text-base break-words">{name}</h4>
                      <p className="text-xs text-gray-500 mt-1 break-words">Size: {item.size || 'Not specified'} · Colour: {item.color || 'Not specified'}</p>
                      <p className="text-sm mt-2">{formatCurrency(item.price_at_time)} × {item.quantity}</p>
                      <p className="text-sm font-bold mt-1">Line total: {formatCurrency(Number(item.price_at_time) * Number(item.quantity))}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <dl className="ml-auto max-w-sm space-y-2 text-sm">
          {items.length > 0 && <>
            <div className="flex justify-between gap-4"><dt className="text-gray-600">Items subtotal</dt><dd className="font-semibold">{formatCurrency(subtotal)}</dd></div>
            {difference !== 0 && <div className="flex justify-between gap-4"><dt className="text-gray-600">Delivery / other adjustments</dt><dd>{formatCurrency(difference)}</dd></div>}
          </>}
          <div className="flex justify-between gap-4 border-t border-gray-200 pt-3 font-bold text-base"><dt>Order total</dt><dd>{formatCurrency(order.total_amount)}</dd></div>
        </dl>
        <p className="text-xs text-gray-500">Product photos and names reflect the current catalogue. Unit prices, sizes, colours and quantities are taken from the recorded order.</p>
      </div>
      <div className="sticky bottom-0 flex justify-end border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
        <button type="button" onClick={() => dialogRef.current.close()} className="w-full sm:w-auto rounded bg-primary text-white px-5 py-2.5 text-sm font-semibold hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2">Close order</button>
      </div>
    </dialog>
  );
};

const AdminOrders = ({ orders, onUpdateStatus }) => {
  // Track loading state per individual order to keep the UI responsive
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const selectedOrder = orders.find(order => (order.id || order._id) === selectedOrderId);

  const handleStatusChange = async (orderId, newStatus) => {
    if (!orderId) {
      console.error("Cannot update status: Order ID is undefined or missing.");
      alert("Error: Missing order tracking reference ID.");
      return;
    }
    setUpdatingOrderId(orderId);
    try {
      // Execute the status patch pass-through handler
      await onUpdateStatus(orderId, newStatus);
    } catch (error) {
      console.error(`Failed to modify order status for #${orderId}:`, error);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="bg-white p-6 shadow-sm border border-gray-100 rounded">
      {orders.length === 0 ? (
        <p className="text-gray-500 py-6 text-center tracking-wide text-sm">
          No orders yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase text-[11px] tracking-wider bg-neutralBg/50">
                <th className="p-3">Order ID</th>
                <th className="p-3">Details</th>
                <th className="p-3">Date &amp; time (CAT)</th>
                <th className="p-3">Delivery address</th>
                <th className="p-3">Phone / WhatsApp</th>
                <th className="p-3">Total (MK)</th>
                <th className="p-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order) => {
                // Safely resolve normalized database identifier syntax
                const currentOrderId = order.id || order._id;
                const isCurrentUpdating = updatingOrderId === currentOrderId;

                return (
                  <tr key={currentOrderId} className="hover:bg-neutralBg/20 transition-colors group">
                    <td className="p-3 font-bold text-primary tracking-tight">#{currentOrderId}</td>
                    <td className="p-3">
                      <button type="button" onClick={() => setSelectedOrderId(currentOrderId)} aria-label={`View order #${currentOrderId}`} className="whitespace-nowrap rounded border border-primary px-3 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2">View order</button>
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs text-gray-700">{formatOrderDate(order.created_at)}</td>
                    <td className="p-3 font-medium text-gray-700 max-w-xs truncate">
                      {order.shipping_address}
                    </td>
                    <td className="p-3">
                      {order.whatsapp_number ? (
                        <a 
                          href={`https://wa.me/${order.whatsapp_number.toString().replace(/\D/g, '')}`} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-emerald-600 font-bold hover:underline inline-flex items-center gap-1 font-mono text-xs"
                        >
                          💬 +{order.whatsapp_number.toString().replace(/\D/g, '')}
                        </a>
                      ) : (
                        <span className="text-xs text-gray-400 tracking-wide uppercase font-semibold">Unlinked</span>
                      )}
                    </td>
                    {/* 🪙 FIXED CURRENCY DISPLAY STRING -> TRANSITIONED FROM '$' TO 'MK' */}
                    <td className="p-3 font-mono font-bold text-primary whitespace-nowrap">
                      MK {Number(order.total_amount).toFixed(2)}
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        {isCurrentUpdating && (
                          <span className="w-3 h-3 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                        )}
                        <select 
                          value={order.status || "pending"} 
                          disabled={isCurrentUpdating}
                          onChange={(e) => handleStatusChange(currentOrderId, e.target.value)}
                          className={`border border-gray-300 p-1.5 text-xs font-bold uppercase bg-white focus:outline-none focus:border-primary text-primary transition-opacity ${
                            isCurrentUpdating ? 'opacity-50 cursor-not-allowed' : 'opacity-100'
                          }`}
                        >
                          <option value="pending">⏳ Pending</option>
                          <option value="processing">⚙️ Processing</option>
                          <option value="shipped">🚚 Shipped</option>
                          <option value="delivered">✅ Delivered</option>
                          <option value="cancelled">❌ Cancelled</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {selectedOrder && <OrderDetails key={selectedOrderId} order={selectedOrder} onClose={() => setSelectedOrderId(null)} />}
    </div>
  );
};

export default AdminOrders;
