import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import useProductImpressions from '../analytics/useProductImpressions';
import {trackCartAdd,trackWhatsApp} from '../analytics/tracking';
import API_URL from '../config/api';
import Footer from '../components/Footer';
import {applyMetadata,shopMeta,categoryFromPath,categoryPath,productPath} from '../seo/seo';
import { whatsappLink } from '../config/contact';
import { CartIcon, ChatIcon, CloseIcon, ArrowRightIcon } from '../components/Icons';

const Shop = () => {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const selectedGender = categoryFromPath(location.pathname);
  const isHome = location.pathname === '/';
  const filteredProducts = useMemo(() => selectedGender === 'All' ? products : products.filter(p => p.gender?.toLowerCase() === selectedGender.toLowerCase()), [selectedGender, products]);
  const [failed,setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const { cart, addToCart, clearCart } = useCart();
  const navigate = useNavigate();
  const gridRef = useRef(null);
  useProductImpressions(gridRef,filteredProducts);

  useEffect(() => {
    fetch(`${API_URL}/api/products`)
      .then((res) => { if (!res.ok) throw new Error('Catalogue unavailable'); return res.json(); })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error('Invalid product response');
        setProducts(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching products:', err);
        setFailed(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!isHome) applyMetadata(shopMeta(selectedGender, !loading && !failed && selectedGender !== 'All' && !products.some(p => p.gender?.toLowerCase() === selectedGender.toLowerCase())));
  }, [isHome,selectedGender,loading,failed,products]);

  const formatCurrency = (priceValue) => {
    return new Intl.NumberFormat('en-MW', {
      style: 'currency',
      currency: 'MWK',
      minimumFractionDigits: 0
    })
      .format(priceValue)
      .replace('MWK', 'MK');
  };

  const totalItemsInCart = cart.reduce((total, item) => total + item.quantity, 0);
  const filterTabs = ['All', 'Men', 'Women', 'Unisex'];

  const handleProceedToCart = () => navigate('/checkout');

  return (
    <div className="flex flex-col min-h-screen justify-between bg-neutralBg/30">
      <div id="products" className="container mx-auto px-3 sm:px-4 py-6 md:py-10 relative pb-36 flex-grow scroll-mt-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-4 border-b border-gray-200">
          <div>
            <p className="text-accent text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] mb-1">
              Curated premium selection
            </p>
            {isHome ? <h2 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wider text-primary">All Styles</h2> : <h1 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wider text-primary">{selectedGender === 'All' ? 'Shop shoes & fashion in Malawi' : `${selectedGender} collection`}</h1>}
          </div>

          <div className="flex overflow-x-auto pb-1 -mx-3 px-3 gap-2 scrollbar-none md:flex-wrap md:overflow-visible md:pb-0 md:mx-0 md:px-0">
            {filterTabs.map((gender) => (
              <Link
                key={gender}
                to={gender === 'All' && isHome ? '/' : categoryPath(gender)}
                className={`px-5 py-2 text-xs uppercase font-bold tracking-wider transition-all duration-200 border shrink-0 ${
                  selectedGender === gender
                    ? 'bg-primary border-primary text-accent'
                    : 'bg-white border-gray-200 text-gray-500 hover:border-primary hover:text-primary'
                }`}
              >
                {gender}
              </Link>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <p className="text-gray-500 font-medium tracking-wide animate-pulse text-sm">Loading premium styles...</p>
          </div>
        ) : failed ? (
          <p role="alert" className="py-12 text-center">The catalogue is temporarily unavailable. Please refresh and try again.</p>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 px-4 border border-dashed border-gray-300 bg-white">
            <p className="text-gray-400 font-medium uppercase tracking-wider text-xs">
              No products available in "{selectedGender}".
            </p>
          </div>
        ) : (
          <div ref={gridRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-6">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                data-analytics-product={product.id}
                className="group flex flex-col bg-white border border-gray-100 hover:border-accent/40 hover:shadow-lg transition-all duration-300"
              >
                <Link to={productPath(product.id) || '/shop'} aria-label={`View ${product.name}`} className="block relative overflow-hidden bg-neutralBg aspect-[4/5]">
                  <img
                    src={product.images?.[0]}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                  {product.gender && (
                    <span className="absolute top-2 left-2 text-[9px] uppercase font-bold tracking-wider bg-primary text-accent px-2 py-1">
                      {product.gender}
                    </span>
                  )}
                </Link>

                <div className="flex flex-col flex-grow p-3">
                  <h3 className="text-textDark font-semibold text-xs md:text-sm line-clamp-2 min-h-[2.25rem] leading-snug">
                    <Link className="hover:underline" to={productPath(product.id) || '/shop'}>{product.name}</Link>
                  </h3>
                  <p className="text-primary font-extrabold text-sm md:text-base mt-2 whitespace-nowrap">
                    {formatCurrency(product.price)}
                  </p>

                  <div className="mt-auto pt-3 flex flex-col gap-2">
                    <button
                      disabled={product.stock_quantity != null && product.stock_quantity < 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        const existing = cart.find(i => i.id === product.id && (i.size || "") === (product.size || "") && (i.color || "") === (product.color || ""));
                        if ((existing?.quantity || 0) < Math.min(100,product.stock_quantity ?? 100)) trackCartAdd(product.id);
                        addToCart(product);
                      }}
                      className="flex items-center justify-center gap-2 w-full bg-primary text-secondary py-2.5 text-[11px] font-bold uppercase tracking-widest hover:bg-accent hover:text-primary active:bg-accent active:text-primary transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CartIcon className="w-4 h-4" />
                      {product.stock_quantity != null && product.stock_quantity < 1 ? 'Out of stock' : 'Add To Cart'}
                    </button>
                    <a
                      href={whatsappLink(
                        `Hi ShoeStop & More! I'm interested in buying: ${product.name} (${formatCurrency(product.price)}). Is this available?`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => { e.stopPropagation(); trackWhatsApp(product.id); }}
                      className="flex items-center justify-center gap-2 w-full border border-success text-success py-2 text-[10px] font-bold uppercase tracking-wider hover:bg-success hover:text-white active:bg-success active:text-white transition-colors duration-150"
                    >
                      <ChatIcon className="w-4 h-4" />
                      Ask On WhatsApp
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalItemsInCart > 0 && (
          <div className="fixed bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-primary text-secondary px-4 py-3 shadow-2xl border border-accent/30 flex justify-between items-center gap-3 z-40 animate-fade-in">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (window.confirm('Clear all items from your shopping bag?')) {
                    clearCart();
                  }
                }}
                className="flex items-center gap-1 text-gray-400 hover:text-red-400 text-[10px] uppercase font-bold border border-gray-700 px-2 py-1.5 transition-colors"
                title="Clear bag"
              >
                <CloseIcon className="w-3 h-3" />
                Clear
              </button>

              <div>
                <p className="font-bold text-[11px] sm:text-xs tracking-wider uppercase">
                  Bag ({totalItemsInCart})
                </p>
                <p className="text-[9px] text-gray-400 tracking-wide uppercase mt-0.5">Secure your premium pair</p>
              </div>
            </div>

            <button
              onClick={handleProceedToCart}
              className="flex items-center gap-1.5 bg-accent text-primary px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-white active:scale-95 transition-all duration-150"
            >
              Checkout
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default Shop;