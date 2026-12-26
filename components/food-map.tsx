"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, ExternalLink } from "lucide-react";

type MapBusiness = { id:string; name:string; address:string; latitude:number; longitude:number; category:string };

declare global { interface Window { google?: any } }

export default function FoodMap({ businesses }: { businesses: MapBusiness[] }) {
  const node = useRef<HTMLDivElement>(null);
  const [status,setStatus]=useState("Loading Google Maps…");
  useEffect(()=>{
    const key=process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if(!key){setStatus("Google Maps is ready to connect. Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your deployment environment.");return;}
    if(!businesses.length){setStatus("No active food partners with saved map coordinates yet.");return;}
    let cancelled=false;
    const draw=()=>{
      if(cancelled||!node.current||!window.google?.maps)return;
      const center={lat:businesses.reduce((a,b)=>a+b.latitude,0)/businesses.length,lng:businesses.reduce((a,b)=>a+b.longitude,0)/businesses.length};
      const map=new window.google.maps.Map(node.current,{center,zoom:13, mapTypeControl:false,streetViewControl:false,fullscreenControl:true,styles:[{featureType:"poi",elementType:"labels",stylers:[{visibility:"off"}]}]});
      const bounds=new window.google.maps.LatLngBounds();
      businesses.forEach((business)=>{
        if(!Number.isFinite(business.latitude)||!Number.isFinite(business.longitude))return;
        const position={lat:business.latitude,lng:business.longitude};bounds.extend(position);
        const marker=new window.google.maps.Marker({position,map,title:business.name,icon:{path:window.google.maps.SymbolPath.CIRCLE,scale:9,fillColor:"#26734d",fillOpacity:1,strokeColor:"#ffffff",strokeWeight:3}});
        const info=new window.google.maps.InfoWindow({content:`<div style="font-family:Arial,sans-serif;padding:4px 6px;max-width:210px"><strong style="color:#123d2b">${business.name.replace(/[&<>"']/g,"")}</strong><p style="margin:5px 0;color:#657168;font-size:12px">${business.category.replace(/[&<>"']/g,"")} · ${business.address.replace(/[&<>"']/g,"")}</p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}" style="color:#26734d;font-size:12px">Get directions</a></div>`});
        marker.addListener("click",()=>info.open({anchor:marker,map}));
      });
      if(businesses.length>1)map.fitBounds(bounds);
      setStatus("");
    };
    if(window.google?.maps){draw();return ()=>{cancelled=true;};}
    const existing=document.getElementById("google-maps-sdk") as HTMLScriptElement|null;
    if(existing){existing.addEventListener("load",draw);return()=>{cancelled=true;existing.removeEventListener("load",draw);};}
    const script=document.createElement("script");script.id="google-maps-sdk";script.async=true;script.defer=true;script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=initNourishLoopMap`;
    window.initNourishLoopMap=draw;
    script.onerror=()=>setStatus("Google Maps could not load. Check that the Maps JavaScript API is enabled for your key.");
    document.head.appendChild(script);
    return()=>{cancelled=true;};
  },[businesses]);
  return <div className="google-map-wrap"><div ref={node} className="google-map-canvas" aria-label="Google map showing participating food businesses"/>{status&&<div className="map-empty"><MapPin size={23}/><strong>Neighbourhood map</strong><span>{status}</span></div>}<div className="map-caption"><strong>{businesses.length} food partner{businesses.length===1?"":"s"} on the map</strong><span>Locations are provided by participating businesses.</span></div></div>;
}
