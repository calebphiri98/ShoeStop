import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, homeMeta, shopMeta, categories, categoryPath, productPath, websiteData, organizationData, productShellMeta, privateMeta, metaEntries } from '../src/seo/seo.js';

const escape = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeJson = value => JSON.stringify(value).replace(/</g,'\\u003c');
export function renderHead(html, meta) {
  const start='<!-- seo:start -->', end='<!-- seo:end -->';
  // Vite normally preserves these comments. Recover safely if an HTML optimizer removes them.
  if(!html.includes(start)||!html.includes(end)) {
    html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'').replace(/<(?:meta|link)\b[^>]*\bdata-ss-seo\b[^>]*>/gi,'');
    if(!/<\/head>/i.test(html))throw new Error('Missing HTML head in built index.html');
    html=html.replace(/<\/head>/i,`${start}${end}</head>`);
  }
  const tags = [`<title>${escape(meta.title)}</title>`, ...metaEntries(meta).map(([kind,key,content])=>`<meta data-ss-seo ${kind}="${escape(key)}" content="${escape(content)}">`)];
  if(meta.path) tags.push(`<link data-ss-seo rel="canonical" href="${escape(SITE+meta.path)}">`);
  if(meta.structured) tags.push(`<script data-ss-seo type="application/ld+json">${safeJson(meta.structured)}</script>`);
  return html.slice(0,html.indexOf(start)+start.length)+'\n'+tags.join('\n')+'\n'+html.slice(html.indexOf(end));
}
export function sitemap(products=[]) {
  const paths = new Set(['/','/shop']);
  for(const gender of categories) if(products.some(p=>p&&typeof p.gender==='string'&&p.gender.toLowerCase()===gender.toLowerCase())) paths.add(categoryPath(gender));
  for(const p of products){if(!p||typeof p!=='object')continue;const path=productPath(p.id);if(path&&typeof p.name==='string'&&p.name.trim())paths.add(path);}
  if(paths.size>50000)throw new Error('Catalogue requires a sitemap index (over 50,000 URLs)');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...paths].map(path=>`  <url><loc>${escape(SITE+path)}</loc></url>`).join('\n')+'\n</urlset>\n';
}
export async function buildSeo({dist,products=[]}) {
  const html=await readFile(resolve(dist,'index.html'),'utf8');
  const files = [['index.html',{...homeMeta,structured:[websiteData,organizationData]}],['seo-shop.html',shopMeta()],...categories.map(g=>[`seo-${g.toLowerCase()}.html`,shopMeta(g)]),['seo-product.html',productShellMeta],['seo-private.html',privateMeta]];
  await Promise.all(files.map(([name,meta])=>writeFile(resolve(dist,name),renderHead(html,meta))));
  await writeFile(resolve(dist,'sitemap.xml'),sitemap(products));
}
async function main() {
  const dist=resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
  let products=[];
  if(process.env.SEO_SKIP_CATALOG!=='1'){
    try {
      const api=(process.env.VITE_API_URL || 'https://shoestop-backend.onrender.com').replace(/\/$/,'');
      const url=new URL(`${api}/api/products`);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw new Error('Invalid public catalogue URL');
      const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw new Error(`Catalogue HTTP ${response.status}`);
      const data=await response.json();
      if(!Array.isArray(data))throw new Error('Expected a product array');
      products=data;
    }catch(error){console.warn(`SEO: public catalogue not available during build (${error.name}). Publishing homepage/shop sitemap; product links remain discoverable after rendering.`);}
  }
  await buildSeo({dist,products});
  console.log(`SEO: metadata generated; sitemap built from ${products.length} catalogue rows.`);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
