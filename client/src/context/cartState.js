export const CART_KEY = 'shoestop.cart.v1';
export function readCart(storage) {
  try {
    const value = JSON.parse(storage.getItem(CART_KEY) || '[]');
    return Array.isArray(value) ? value.filter(i => i && Number.isSafeInteger(i.id) && i.id > 0 && Number.isSafeInteger(i.quantity) && i.quantity > 0 && i.quantity <= 100 && Number.isFinite(Number(i.price))) : [];
  } catch { return []; }
}
export function saveCart(storage, cart) { try { storage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage may be disabled */ } }
export const itemKey = item => JSON.stringify([item.id,item.size || '',item.color || '']);
export function addProduct(cart, product) {
  const key = itemKey(product), existing = cart.find(i => itemKey(i) === key);
  const limit = Math.min(100, product.stock_quantity ?? 100);
  if (limit < 1) return cart;
  if (existing) return cart.map(i => itemKey(i) === key ? { ...i, quantity: Math.min(limit, i.quantity + 1) } : i);
  return [...cart, { ...product, quantity: 1 }];
}
export const removeProduct = (cart,item) => cart.filter(i => itemKey(i) !== itemKey(item));
export const changeQuantity = (cart,item,quantity) => cart.map(i => itemKey(i) === itemKey(item) ? { ...i,quantity:Math.max(1,Math.min(100,i.stock_quantity ?? 100,quantity)) } : i);
export const cartTotal = cart => cart.reduce((total,item) => total + Number(item.price)*item.quantity,0);
