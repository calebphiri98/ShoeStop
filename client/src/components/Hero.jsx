import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import API_URL from '../config/api';
import {productPath,categoryPath} from '../seo/seo';
import { TruckIcon, ChatIcon, ShieldIcon, ArrowRightIcon } from './Icons';

const trustItems = [
  { Icon: TruckIcon, title: 'Delivery In Malawi', text: 'Fast and reliable' },
  { Icon: ChatIcon, title: 'Order Online', text: 'WhatsApp support available' },
  { Icon: ShieldIcon, title: 'Quality Picks', text: 'Carefully selected pairs' },
];

const categories = ['Men', 'Women', 'Unisex'];

const formatCurrency = (priceValue) =>
  new Intl.NumberFormat('en-MW', {
    style: 'currency',
    currency: 'MWK',
    minimumFractionDigits: 0,
  })
    .format(priceValue)
    .replace('MWK', 'MK');

const Hero = () => {
  const [products, setProducts] = useState([]);
  const [active, setActive] = useState(0);
  const rowRef = useRef(null);

  useEffect(() => {
    fetch(`${API_URL}/api/products`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProducts(data);
      })
      .catch(() => {});
  }, []);

  const withImages = products.filter((p) => p.images && p.images[0]);
  const slides = withImages.slice(0, 5);
  const newest = withImages.slice(0, 8);
  const current = slides[active] || null;

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = setInterval(() => {
      setActive((i) => (i + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const scrollToArrivals = () => {
    const el = document.getElementById('new-arrivals');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollRow = (direction) => {
    if (rowRef.current) {
      rowRef.current.scrollBy({ left: direction * 300, behavior: 'smooth' });
    }
  };

  return (
    <>
      <section className="bg-white">
        <div className="container mx-auto px-3 sm:px-4 pt-3 md:pt-5">
          <div className="grid md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] bg-[#141414] text-white min-w-0">
            <div className="flex flex-col justify-center px-6 py-10 sm:px-10 md:px-12 lg:px-16 md:py-16">
              <span className="text-accent text-[11px] tracking-[0.22em] uppercase font-semibold mb-5">New season collection</span>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase leading-[1.03] tracking-tight mb-5">Step into style.<br/><span className="text-accent">Dress with confidence.</span></h1>
              <p className="text-white/75 text-sm md:text-base leading-relaxed mb-8 max-w-sm">Premium shoes, fashion bags and trendy apparel for men and women in Malawi.</p>
              <div className="flex flex-wrap gap-3">
                <Link to="/shop" className="px-6 py-3.5 bg-accent text-primary text-sm font-bold uppercase tracking-wider hover:bg-hoverAccent">Shop Now</Link>
                <button onClick={scrollToArrivals} className="px-6 py-3.5 border border-white/50 text-white text-sm font-bold uppercase tracking-wider hover:bg-white hover:text-black">New Arrivals</button>
              </div>
            </div>
            <div className="relative min-h-[290px] sm:min-h-[380px] md:min-h-[520px] bg-[#e9e6df] overflow-hidden">
              {slides.map((product,i) => <img key={product.id} src={product.images[0]} alt={i === active ? product.name : ''} aria-hidden={i !== active} className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === active ? 'opacity-100' : 'opacity-0'}`} />)}
              {!current && <div className="absolute inset-0 grid place-items-center text-gray-600 text-sm">Explore the collection in our shop.</div>}
              {slides.length > 1 && <div className="absolute top-4 right-4 flex gap-1 bg-black p-2">{slides.map((product,i) => <button key={product.id} onClick={() => setActive(i)} aria-label={`Show slide ${i+1}`} aria-pressed={i===active} className="w-8 h-8 grid place-items-center"><span className={`h-1.5 w-5 ${i===active ? 'bg-accent' : 'bg-white/60'}`}/></button>)}</div>}
              {current && <Link to={productPath(current.id) || '/shop'} className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white text-black p-4 border border-gray-200 flex items-center gap-6"><div><p className="text-[10px] uppercase tracking-widest text-gray-600 font-bold">Featured</p><p className="font-semibold text-sm">{current.name}</p><p className="font-bold text-sm mt-1">{formatCurrency(current.price)}</p></div><ArrowRightIcon className="w-5 h-5"/></Link>}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border-b border-gray-200 mt-3 md:mt-5 border-t">
        <div className="container mx-auto px-4 py-5 grid grid-cols-3 gap-2">
          {trustItems.map(({ Icon, title, text }) => (
            <div
              key={title}
              className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3 text-center sm:text-left"
            >
              <Icon className="w-6 h-6 text-accent shrink-0" />
              <div>
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-primary">{title}</p>
                <p className="hidden sm:block text-xs text-gray-500">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-10 md:py-14">
        <div className="container mx-auto px-3 sm:px-4">
          <div className="grid grid-cols-3 gap-2 md:gap-5">
            {categories.map((name) => {
              const match = withImages.find((p) => p.gender && p.gender.toLowerCase() === name.toLowerCase());
              return (
                <Link
                  key={name}
                  to={categoryPath(name)}
                  className="group overflow-hidden bg-white border border-gray-200 flex flex-col"
                >
                  <div className="relative aspect-[3/4] bg-[#f0efec] overflow-hidden">
                  {match && (
                    <img
                      src={match.images[0]}
                      alt={name}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  )}
                  </div>
                  <div className="p-2.5 md:p-4 w-full flex items-center justify-between gap-1">
                    <span className="font-display text-primary text-[11px] sm:text-sm md:text-lg font-bold uppercase tracking-wide">
                      {name}
                    </span>
                    <ArrowRightIcon className="hidden sm:block w-5 h-5 text-accent transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {newest.length > 0 && (
        <section id="new-arrivals" className="bg-neutralBg/60 py-10 md:py-14 scroll-mt-16">
          <div className="container mx-auto px-3 sm:px-4">
            <div className="flex items-end justify-between mb-6">
              <div>
                <p className="text-accent text-[10px] md:text-xs font-semibold uppercase tracking-[0.3em] mb-1">
                  Just in
                </p>
                <h2 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wider text-primary">
                  New Arrivals
                </h2>
              </div>
              <div className="hidden md:flex gap-2">
                <button
                  onClick={() => scrollRow(-1)}
                  aria-label="Scroll left"
                  className="w-10 h-10 border border-gray-300 bg-white flex items-center justify-center hover:bg-primary hover:text-accent transition-colors"
                >
                  <ArrowRightIcon className="w-4 h-4 rotate-180" />
                </button>
                <button
                  onClick={() => scrollRow(1)}
                  aria-label="Scroll right"
                  className="w-10 h-10 border border-gray-300 bg-white flex items-center justify-center hover:bg-primary hover:text-accent transition-colors"
                >
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={rowRef}
              className="flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory scrollbar-none -mx-3 px-3 sm:mx-0 sm:px-0 pb-2"
            >
              {newest.map((product) => (
                <Link
                  to={productPath(product.id) || '/shop'}
                  key={product.id}
                  className="group snap-start shrink-0 w-44 md:w-60 bg-white border border-gray-100 hover:border-accent/40 hover:shadow-lg transition-all duration-300"
                >
                  <div className="relative overflow-hidden bg-neutralBg aspect-[4/5]">
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                    <span className="absolute top-2 left-2 text-[9px] uppercase font-bold tracking-wider bg-accent text-primary px-2 py-1">
                      New
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-textDark font-semibold text-xs md:text-sm line-clamp-1">{product.name}</p>
                    <p className="text-primary font-extrabold text-sm mt-1">{formatCurrency(product.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
};

export default Hero;