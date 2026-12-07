const db = require('../config/db');
const DELIVERY_FEE = 2500;
const statuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const fail = (status, message) => Object.assign(new Error(message), { status });
const validId = (n) => Number.isSafeInteger(n) && n > 0;
const validQty = (n) => Number.isSafeInteger(n) && n > 0 && n <= 100;
const validAddress = (v) => typeof v === 'string' && v.trim().length >= 5 && v.trim().length <= 500;
const cleanPhone = (v) => typeof v === 'string' ? v.replace(/[\s()-]/g, '') : '';
const validPhone = (v) => /^\+?\d{9,15}$/.test(cleanPhone(v));
const variant = (v) => typeof v === 'string' && v.trim().length <= 100 ? v.trim() || null : null;
function handleError(res, error) {
  if (error.status) return res.status(error.status).json({ error: error.message });
  console.error('Order request failed:', error.code || error.message);
  res.status(500).json({ error: 'The order could not be processed. Please try again.' });
}
exports.createOrder = async (req, res) => {
  const { shippingAddress, whatsappNumber, cartItems, checkoutKey } = req.body || {};
  if (!validAddress(shippingAddress) || !validPhone(whatsappNumber)) return res.status(400).json({ error: 'Enter a delivery address and a valid phone number.' });
  if (!Array.isArray(cartItems) || !cartItems.length || cartItems.length > 100 || cartItems.some(i => !i || !validId(i.id) || !validQty(i.quantity))) return res.status(400).json({ error: 'Your cart contains invalid products or quantities.' });
  if (typeof checkoutKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(checkoutKey)) return res.status(400).json({ error: 'Invalid checkout reference. Reload checkout and try again.' });
  try {
    const order = await db.transaction(async client => {
      // One request key per customer; a retry returns the already-created order.
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`checkout:${req.user.id}:${checkoutKey}`]);
      const prior = await client.query('SELECT id,created_at,total_amount,status FROM orders WHERE user_id=$1 AND checkout_key=$2', [req.user.id, checkoutKey]);
      if (prior.rowCount) return { ...prior.rows[0], replayed: true };
      const ids = [...new Set(cartItems.map(i => i.id))];
      const { rows } = await client.query('SELECT id,price,stock_quantity FROM products WHERE id=ANY($1::int[])', [ids]);
      const products = new Map(rows.map(p => [p.id, p]));
      const quantities = new Map();
      let totalCents = DELIVERY_FEE * 100;
      const items = cartItems.map(i => {
        const p = products.get(i.id);
        if (!p) throw fail(409, 'A product in your bag is no longer available. Remove it and try again.');
        const qty = (quantities.get(i.id) || 0) + i.quantity;
        quantities.set(i.id, qty);
        if (p.stock_quantity != null && qty > p.stock_quantity) throw fail(409, 'Requested quantity exceeds available stock. Reduce your quantity and try again.');
        const cents = Math.round(Number(p.price) * 100);
        if (!Number.isSafeInteger(cents) || cents < 0) throw fail(409, 'A product has an invalid price. Contact the shop.');
        totalCents += cents * i.quantity;
        if (!Number.isSafeInteger(totalCents)) throw fail(400, 'Order total is too large.');
        return { ...i, price: (cents / 100).toFixed(2) };
      });
      const { rows: [created] } = await client.query(`INSERT INTO orders (user_id,total_amount,status,shipping_address,whatsapp_number,checkout_key,created_at)
        VALUES ($1,$2,'pending',$3,$4,$5,now()) RETURNING id,created_at,total_amount,status`, [req.user.id, (totalCents / 100).toFixed(2), shippingAddress.trim(), cleanPhone(whatsappNumber), checkoutKey]);
      for (const item of items) await client.query('INSERT INTO order_items (order_id,product_id,quantity,price_at_time,size,color) VALUES ($1,$2,$3,$4,$5,$6)', [created.id,item.id,item.quantity,item.price,variant(item.size),variant(item.color)]);
      return created;
    });
    res.status(order.replayed ? 200 : 201).json({ message: 'Order placed.', orderId: order.id, ...order });
  } catch (error) { handleError(res, error); }
};
exports.getAllOrders = async (req, res) => {
  try {
    const admin = req.user.role === 'admin';
    const { rows } = await db.query(`SELECT o.id,o.user_id,o.total_amount,o.status,o.shipping_address,o.whatsapp_number,o.created_at,u.name AS customer_name,
      COALESCE(json_agg(json_build_object('item_id',oi.id,'product_id',oi.product_id,'product_name',p.name,'product_images',p.images,'quantity',oi.quantity,'price_at_time',oi.price_at_time,'size',oi.size,'color',oi.color) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL),'[]') AS items
      FROM orders o LEFT JOIN users u ON o.user_id=u.id LEFT JOIN order_items oi ON o.id=oi.order_id LEFT JOIN products p ON oi.product_id=p.id
      ${admin ? '' : 'WHERE o.user_id=$1'} GROUP BY o.id,u.name ORDER BY o.created_at DESC NULLS LAST,o.id DESC`, admin ? [] : [req.user.id]);
    res.json(rows);
  } catch (error) { handleError(res, error); }
};
async function lockOrder(client, req) {
  const id = Number(req.params.id);
  if (!validId(id)) throw fail(400, 'Invalid order number.');
  const { rows } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id]);
  const order = rows[0];
  if (!order || (req.user.role !== 'admin' && order.user_id !== req.user.id)) throw fail(404, 'Order not found.');
  return order;
}
exports.updateOrder = async (req, res) => {
  const { shippingAddress, whatsappNumber, items, status } = req.body || {};
  if (status !== undefined) return res.status(400).json({ error: 'Use the administrator status endpoint.' });
  if ((shippingAddress !== undefined && !validAddress(shippingAddress)) || (whatsappNumber !== undefined && !validPhone(whatsappNumber))) return res.status(400).json({ error: 'Invalid delivery address or phone number.' });
  if (items !== undefined && (!Array.isArray(items) || items.length > 100 || items.some(i => !i || !validId(i.item_id) || !Number.isSafeInteger(i.quantity) || i.quantity < 0 || i.quantity > 100) || new Set(items.map(i => i.item_id)).size !== items.length)) return res.status(400).json({ error: 'Invalid item quantities.' });
  try {
    const result = await db.transaction(async client => {
      const order = await lockOrder(client, req);
      if (order.status !== 'pending' && order.status != null) throw fail(409, 'Only pending orders can be edited.');
      if (items) {
        for (const item of items) {
          const changed = await client.query(item.quantity === 0 ? 'DELETE FROM order_items WHERE id=$1 AND order_id=$2' : 'UPDATE order_items SET quantity=$3 WHERE id=$1 AND order_id=$2', item.quantity === 0 ? [item.item_id,order.id] : [item.item_id,order.id,item.quantity]);
          if (!changed.rowCount) throw fail(400, 'An item does not belong to this order.');
        }
        const over = await client.query('SELECT oi.product_id FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=$1 GROUP BY oi.product_id,p.stock_quantity HAVING SUM(oi.quantity)>p.stock_quantity', [order.id]);
        if (over.rowCount) throw fail(409, 'Requested quantity exceeds available stock.');
      }
      const { rows: [summary] } = await client.query('SELECT COUNT(*)::int AS count, COALESCE(SUM(quantity*price_at_time),0) AS subtotal FROM order_items WHERE order_id=$1', [order.id]);
      if (!summary.count) {
        // Keep the order reference and cancellation history.
        await client.query("UPDATE orders SET status='cancelled',total_amount=0 WHERE id=$1", [order.id]);
        return { message: 'Order cancelled because all items were removed.' };
      }
      const { rows: [updated] } = await client.query('UPDATE orders SET shipping_address=COALESCE($1,shipping_address),whatsapp_number=COALESCE($2,whatsapp_number),total_amount=$3::numeric+$4 WHERE id=$5 RETURNING *', [shippingAddress?.trim() || null,whatsappNumber === undefined ? null : cleanPhone(whatsappNumber),summary.subtotal,DELIVERY_FEE,order.id]);
      return { message: 'Order updated.', order: updated };
    });
    res.json(result);
  } catch (error) { handleError(res, error); }
};
exports.deleteOrder = async (req, res) => {
  try {
    await db.transaction(async client => {
      const order = await lockOrder(client, req);
      if (order.status !== 'pending' && order.status != null) throw fail(409, 'Only pending orders can be cancelled here.');
      await client.query("UPDATE orders SET status='cancelled' WHERE id=$1", [order.id]);
    });
    res.json({ message: 'Order cancelled.' });
  } catch (error) { handleError(res, error); }
};
exports.updateOrderStatus = async (req, res) => {
  const id = Number(req.params.id), status = req.body?.status;
  if (!validId(id) || !statuses.includes(status)) return res.status(400).json({ error: 'Invalid order or status.' });
  try {
    const { rows } = await db.query('UPDATE orders SET status=$1 WHERE id=$2 RETURNING *', [status,id]);
    if (!rows[0]) return res.status(404).json({ error: 'Order not found.' });
    res.json({ message: 'Order status updated.', order: rows[0] });
  } catch (error) { handleError(res, error); }
};
