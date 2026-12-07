export const SITE = 'https://shoemaster1.vercel.app';
export const BRAND = 'ShoeStop & More';
export const categories = ['Men', 'Women', 'Unisex'];
export const productPath = id => (typeof id === 'number' || (typeof id === 'string' && /^[1-9]\d*$/.test(id))) && Number.isSafeInteger(Number(id)) && Number(id) > 0 ? `/product/${Number(id)}` : null;
export const categoryPath = gender => categories.includes(gender) ? `/shop/${gender.toLowerCase()}` : '/shop';
export const categoryFromPath = path => categories.find(g => categoryPath(g) === path.replace(/\/$/, '').toLowerCase()) || 'All';
export const absolute = path => `${SITE}${path}`;
export const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
export const truncate = (value, n = 155) => { const s = clean(value); return s.length > n ? `${s.slice(0,n-1).trimEnd()}…` : s; };
export const imageUrls = product => (Array.isArray(product.images) ? product.images : []).filter(value => { try { if (typeof value !== 'string') return false; const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:'; } catch { return false; } });
export const homeMeta = { title: 'ShoeStop & More | Online Shoe Shop in Malawi', description: 'Shop shoes, sneakers, sandals, fashion bags and apparel for men and women at ShoeStop & More. Browse the collection and order online in Malawi.', path: '/', type: 'website' };
export function shopMeta(gender = 'All', empty = false) {
  return { title: gender === 'All' ? 'Shop Shoes & Fashion Online in Malawi | ShoeStop & More' : `${gender === 'Unisex' ? 'Unisex' : gender + "’s"} Shoes & Fashion in Malawi | ShoeStop & More`, description: gender === 'All' ? 'Browse footwear and fashion at ShoeStop & More in Malawi. Explore men’s, women’s and unisex collections, check prices and order online.' : `Browse the ${gender.toLowerCase()} collection at ShoeStop & More in Malawi. Explore available styles, product photos and prices.`, path: categoryPath(gender), type: 'website', noindex: empty };
}
export function productMeta(product) {
  const path = productPath(product.id), name = clean(product.name) || 'Product';
  const description = truncate(clean(product.description) || `View ${name} at ShoeStop & More in Malawi. Explore product photos, price and availability.`);
  const images = imageUrls(product);
  const data = { '@context':'https://schema.org', '@type':'Product', name, url:absolute(path), sku:String(product.id), ...(images.length ? {image:images} : {}), ...(clean(product.description) ? {description:clean(product.description)} : {}) };
  const price = Number(product.price), stock = Number(product.stock_quantity);
  if (product.price != null && clean(String(product.price)) && Number.isFinite(price) && price >= 0) {
    data.offers = { '@type':'Offer', url:absolute(path), priceCurrency:'MWK', price:price.toFixed(2) };
    if (product.stock_quantity != null && Number.isFinite(stock) && stock >= 0) data.offers.availability = `https://schema.org/${stock > 0 ? 'InStock' : 'OutOfStock'}`;
  }
  return { title: `${name} | ShoeStop & More Malawi`, description, path, type:'website', image:images[0], structured:data };
}
export const websiteData = { '@context':'https://schema.org', '@type':'WebSite', name:BRAND, url:SITE+'/', alternateName:'ShoeStop' };
export const organizationData = { '@context':'https://schema.org', '@type':'Organization', name:BRAND, url:SITE+'/' };
export const neutralMeta = { title:BRAND, description:'Explore ShoeStop & More in Malawi.', type:'website' };
export const privateMeta = { ...neutralMeta, noindex:true };
export const productShellMeta = { ...neutralMeta, title:'Product | ShoeStop & More' };
export function metaEntries(meta) {
 const entries = [ ['name','description',meta.description], ['name','robots',meta.noindex?'noindex, follow':'index, follow, max-image-preview:large'], ['property','og:title',meta.title], ['property','og:description',meta.description], ['property','og:type',meta.type || 'website'], ['property','og:site_name',BRAND], ['name','twitter:card',meta.image?'summary_large_image':'summary'], ['name','twitter:title',meta.title], ['name','twitter:description',meta.description] ];
 if(meta.path) entries.push(['property','og:url',absolute(meta.path)]);
 if(meta.image) entries.push(['property','og:image',meta.image],['name','twitter:image',meta.image]);
 return entries;
}
export function applyMetadata(meta) {
 document.title = meta.title;
 document.head.querySelectorAll('[data-ss-seo]').forEach(node=>node.remove());
 const add=(tag,attrs,text)=>{const el=document.createElement(tag);el.setAttribute('data-ss-seo','');for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;document.head.appendChild(el);};
 for(const [kind,key,content] of metaEntries(meta)) add('meta',{[kind]:key,content});
 if(meta.path) add('link',{rel:'canonical',href:absolute(meta.path)});
 if(meta.structured) add('script',{type:'application/ld+json'},JSON.stringify(meta.structured));
}
export const isProductPath = path => /^\/product\/[1-9]\d*\/?$/.test(path);
