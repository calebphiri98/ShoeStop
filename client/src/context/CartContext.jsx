import React, { createContext, useState, useContext, useEffect } from 'react';
import { readCart, saveCart, itemKey, addProduct, removeProduct, changeQuantity, cartTotal } from './cartState';
const CartContext = createContext();
function getSavedCart() { try { return readCart(window.localStorage); } catch { return []; } }
export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(getSavedCart);
  useEffect(() => { try { saveCart(window.localStorage, cart); } catch { /* Storage may be blocked. */ } }, [cart]);
  useEffect(() => {
    const clear = () => { setCart([]); try { saveCart(window.localStorage,[]); } catch { /* noop */ } };
    window.addEventListener('shoestop:logout', clear);
    return () => window.removeEventListener('shoestop:logout', clear);
  }, []);
  const addToCart = product => setCart(prev => addProduct(prev,product));
  const removeFromCart = item => setCart(prev => removeProduct(prev,item));
  const updateQuantity = (item,quantity) => setCart(prev => changeQuantity(prev,item,quantity));
  const clearCart = () => { setCart([]); try { saveCart(window.localStorage,[]); } catch { /* noop */ } };
  const getCartTotal = () => cartTotal(cart);
  return <CartContext.Provider value={{ cart, addToCart, removeFromCart, updateQuantity, clearCart, getCartTotal, itemKey }}>{children}</CartContext.Provider>;
};
export const useCart = () => useContext(CartContext);
