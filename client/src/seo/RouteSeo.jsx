import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applyMetadata, homeMeta, websiteData, organizationData, privateMeta, isProductPath, categoryFromPath } from './seo';
export default function RouteSeo() {
 const {pathname} = useLocation();
 useEffect(()=>{
   const path = pathname.replace(/\/$/,'') || '/';
   if(path === '/') applyMetadata({...homeMeta, structured:[websiteData,organizationData]});
   else if(path === '/shop' || categoryFromPath(path) !== 'All' || isProductPath(path)) return;
   else applyMetadata(privateMeta);
 },[pathname]);
 return null;
}
