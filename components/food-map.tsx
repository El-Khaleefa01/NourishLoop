"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

type MapBusiness = { id:string; name:string; address:string; latitude:number; longitude:number; category:string };
// Google Maps JS API is loaded at runtime and has no local type package in the MVP.\n// eslint-disable-next-line @typescript-eslint/no-explicit-any\ndeclare global { interface Window { google?: any; initNourishLoopMap?: () => void } }

export default function FoodMap({ businesses }: { businesses: MapBusiness[] }) {
  const node=useRef<HTMLDivElement>(null);
  const [status,setStatus]=useState("Loading Google Maps…");
  useEffect(()=>{
    const key=process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if(!key){setStatus("Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable the live map.");return;}
    if(!businesses.length){setStatus("No active food partners with map coordinates yet.");return;}
    let cancelled=false;
    const draw=()=>{
      if(cancelled||!node.current||!window.google?.maps)return;
      const center={lat:businesses.reduce((a,b)=>a+b.latitude,0)/businesses.length,lng:businesses.reduce((a,b)=>a+b.longitude,0)/businesses.length};
      const map=new window.google.maps.Map(node.current,{center,zoom:13,mapTypeControl:false,streetViewControl:false,fullscreenControl:true});
      const bounds=new window.google.maps.LatLngBounds();
      businesses.forEach(b=>{
        if(!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude))return;
        const position={lat:b.latitude,lng:b.longitude};bounds.extend(position);
        const marker=new window.google.maps.Marker({position,map,title:b.name,icon:{path:window.google.maps.SymbolPath.CIRCLE,scale:9,fillColor:"#26734d",fillOpacity:1,strokeColor:"#ffffff",strokeWeight:3}});
        const content=document.createElement("div");content.style.cssText="font-family:Arial,sans-serif;padding:5px;max-width:220px";
        const title=document.createElement("strong");title.textContent=b.name;title.style.color="#123d2b";
        const address=document.createElement("p");address.textContent=b.category+" · "+b.address;address.style.cssText="margin:5px 0;color:#657168;font-size:12px";
        const link=document.createElement("a");link.textContent="Get directions";link.href="https://www.google.com/maps/dir/?api=1&destination="+b.latitude+","+b.longitude;link.target="_blank";link.rel="noopener noreferrer";link.style.color="#26734d";
        content.append(title,address,link);
        const info=new window.google.maps.InfoWindow({content});
        marker.addListener("click",()=>info.open({anchor:marker,map}));
      });
      if(businesses.length>1)map.fitBounds(bounds);
      setStatus("");
    };
    if(window.google?.maps){draw();return()=>{cancelled=true;};}
    const existing=document.getElementById("google-maps-sdk") as HTMLScriptElement|null;
    if(existing){existing.addEventListener("load",draw);return()=>{cancelled=true;existing.removeEventListener("load",draw);};}
    window.initNourishLoopMap=draw;
    const script=document.createElement("script");script.id="google-maps-sdk";script.async=true;script.defer=true;script.src="https://maps.googleapis.com/maps/api/js?key="+encodeURIComponent(key)+"&callback=initNourishLoopMap";script.onerror=()=>setStatus("Google Maps could not load. Check that Maps JavaScript API is enabled for this key.");document.head.appendChild(script);
    return()=>{cancelled=true;};
  },[businesses]);
  return <div className="google-map-wrap"><div ref={node} className="google-map-canvas" aria-label="Google map showing participating food businesses"/>{status&&<div className="map-empty"><MapPin size={23}/><strong>Neighbourhood map</strong><span>{status}</span></div>}<div className="map-caption"><strong>{businesses.length} food partner{businesses.length===1?"":"s"} on the map</strong><span>Locations are provided by participating businesses.</span></div></div>;
}
