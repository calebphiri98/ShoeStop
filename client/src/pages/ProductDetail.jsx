import React, {useEffect,useState,useRef,useMemo} from 'react';
import {Link,useParams} from 'react-router-dom';
import API_URL from '../config/api';
import {useCart} from '../context/CartContext';
import {trackCartAdd,trackWhatsApp} from '../analytics/tracking';
import useProductImpressions from '../analytics/useProductImpressions';
import {whatsappLink} from '../config/contact';
import Footer from '../components/Footer';
import {applyMetadata,productMeta,productShellMeta,privateMeta,imageUrls,productPath} from '../seo/seo';
const format = value => new Intl.NumberFormat('en-MW',{style:'currency',currency:'MWK',minimumFractionDigits:0}).format(value).replace('MWK','MK');
export default function ProductDetail(){
 const {id}=useParams();
 const [result,setResult]=useState(null),[attempt,setAttempt]=useState(0),[active,setActive]=useState(0),[added,setAdded]=useState(false);
 const {cart,addToCart}=useCart();
 const ref=useRef(null);
 const valid=productPath(id)===`/product/${id}`;
 const current=result?.id===id&&result?.attempt===attempt?result:null;
 const product=current?.product;
 const impressions=useMemo(()=>product ? [product] : [],[product]);
 useProductImpressions(ref,impressions);
 useEffect(()=>{
   if(!valid){applyMetadata({...privateMeta,title:'Product not found | ShoeStop & More'});return;}
   const controller=new AbortController();
   applyMetadata(productShellMeta);
   fetch(`${API_URL}/api/products`,{signal:controller.signal}).then(response=>{if(!response.ok)throw new Error('Catalogue unavailable');return response.json();}).then(data=>{
     if(!Array.isArray(data))throw new Error('Invalid catalogue');
     const item=data.find(p=>String(p.id)===id);
     if(!controller.signal.aborted){setResult({id,attempt,product:item});applyMetadata(item?productMeta(item):{...privateMeta,title:'Product not found | ShoeStop & More'});}
   }).catch(()=>{if(!controller.signal.aborted){setResult({id,attempt,error:true});applyMetadata(productShellMeta);}});
   return()=>controller.abort();
 },[id,attempt,valid]);
 useEffect(()=>{setActive(0);setAdded(false);},[id]);
 const images=product?imageUrls(product):[];
 const existing=product?cart.find(i=>i.id===product.id&&(i.size||'')===(product.size||'')&&(i.color||'')===(product.color||'')):null;
 const limit=product?Math.min(100,product.stock_quantity??100):0;
 const unavailable=product&&(limit<1||!Number.isFinite(Number(product.price))||product.price==null||Number(product.price)<0);
 return <><main className="container mx-auto px-4 py-8 md:py-12 min-h-[50vh]">
   <nav aria-label="Breadcrumb" className="text-sm text-gray-600 mb-6"><Link to="/" className="underline">Home</Link> / <Link to="/shop" className="underline">Shop</Link>{product&&<> / {product.name}</>}</nav>
   {!valid || (current&&!current.error&&!product)?<section><h1 className="text-2xl font-bold">Product not found</h1><p className="mt-3">This item is no longer in the catalogue.</p><Link to="/shop" className="inline-block mt-4 underline">Browse other products</Link></section>:current?.error?<section><h1 className="text-2xl font-bold">Catalogue temporarily unavailable</h1><button type="button" onClick={()=>setAttempt(a=>a+1)} className="mt-4 border px-5 py-3">Try again</button></section>:!product?<p role="status">Loading product…</p>:
   <div ref={ref}><article className="grid gap-8 md:grid-cols-2 max-w-6xl mx-auto">
     <section className="min-w-0"><div data-analytics-product={product.id} className="aspect-[4/5] bg-neutralBg border border-gray-200 overflow-hidden">{images.length?<img src={images[active]||images[0]} alt={product.name} className="w-full h-full object-contain"/>:<div className="grid place-items-center h-full text-gray-500">Image unavailable</div>}</div>
      {images.length>1&&<div className="flex gap-2 overflow-x-auto mt-3">{images.map((src,i)=><button key={`${src}-${i}`} type="button" aria-label={`View product photo ${i+1}`} aria-pressed={i===active} onClick={()=>setActive(i)} className={`w-20 h-20 shrink-0 border-2 ${i===active?'border-accent':'border-gray-200'}`}><img src={src} alt="" className="w-full h-full object-cover" loading="lazy"/></button>)}</div>}</section>
     <section className="min-w-0 md:py-6"><p className="text-xs uppercase tracking-widest text-gray-600">{product.gender||product.category||'ShoeStop & More'}</p><h1 className="font-display text-3xl md:text-4xl font-extrabold mt-3 break-words">{product.name}</h1><p className="text-2xl font-bold mt-5">{product.price!=null&&Number.isFinite(Number(product.price))?format(product.price):'Price unavailable'}</p><p className="text-sm mt-2 text-gray-600">{unavailable?'Currently unavailable':product.stock_quantity==null?'Check availability with ShoeStop':'In stock'}</p>
       <p className="mt-6 leading-relaxed text-gray-700 whitespace-pre-wrap">{product.description||`View ${product.name} at ShoeStop & More in Malawi. Explore product photos, price and availability.`}</p>
       <div className="mt-8 flex flex-col gap-3"><button type="button" disabled={unavailable||(existing?.quantity||0)>=limit} onClick={()=>{trackCartAdd(product.id);addToCart(product);setAdded(true);}} className="bg-primary text-secondary px-5 py-4 font-bold uppercase tracking-wider disabled:opacity-50">{unavailable?'Unavailable':(existing?.quantity||0)>=limit?'Bag limit reached':'Add to cart'}</button>
       {added&&<p role="status" className="text-sm">Added to your bag. <Link to="/checkout" className="underline">View shopping bag</Link></p>}
       <a href={whatsappLink(`Hi ShoeStop & More! I'm interested in ${product.name}. Is this available?`)} target="_blank" rel="noopener noreferrer" onClick={()=>trackWhatsApp(product.id)} className="border border-success text-center px-5 py-4 font-semibold">Ask on WhatsApp</a><Link to="/shop" className="underline text-sm text-center mt-2">Continue shopping</Link></div>
     </section></article></div>}
 </main><Footer/></>;
}
