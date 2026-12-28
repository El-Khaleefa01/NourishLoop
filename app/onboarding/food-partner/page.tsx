"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, MapPin, Store } from "lucide-react";

export default function FoodPartnerOnboarding() {
  const router = useRouter();
  const [name,setName]=useState(""); const [category,setCategory]=useState("Restaurant");
  const [description,setDescription]=useState(""); const [address,setAddress]=useState("");
  const [latitude,setLatitude]=useState(""); const [longitude,setLongitude]=useState("");
  const [phone,setPhone]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const supabase=createClient();
  useEffect(()=>{ if(!supabase){setError("Supabase is not configured. Add the project URL and publishable key.");return;} supabase.auth.getUser().then(async ({data})=>{if(!data.user){router.replace("/auth?role=vendor");return;} const {data:profile}=await supabase.from("profiles").select("role").eq("id",data.user.id).maybeSingle(); if(profile?.role!=="vendor") router.replace("/discover");}); },[router,supabase]);
  function locate(){if(!navigator.geolocation){setError("Location is not available in this browser.");return;} navigator.geolocation.getCurrentPosition(p=>{setLatitude(String(p.coords.latitude));setLongitude(String(p.coords.longitude));},()=>setError("We couldn't access your location. You can enter coordinates manually."),{enableHighAccuracy:true,timeout:12000});}
  async function submit(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setError("");try{const {data:userData}=await supabase.auth.getUser();if(!userData.user)throw new Error("Please sign in again.");const {error:insertError}=await supabase.from("businesses").insert({owner_id:userData.user.id,name:name.trim(),category,description:description.trim(),address:address.trim(),latitude:Number(latitude),longitude:Number(longitude),phone:phone.trim()||null});if(insertError)throw insertError;router.push("/dashboard");}catch(e){setError(e instanceof Error?e.message:"Could not save your business profile.");}finally{setBusy(false);}}
  return <main className="auth-shell"><Link href="/" className="auth-back"><ArrowLeft size={16}/> Back to Nourish Loop</Link><section className="auth-card auth-wide"><div className="mark"><Store size={20}/></div><p className="kicker" style={{marginTop:22}}>FOOD PARTNER SETUP</p><h1 className="display">Put your business on the map.</h1><p className="auth-sub">Create your public business profile. You can publish your first food offer after this step.</p><form className="auth-form" onSubmit={submit}>
  <label>Business name<input required minLength={2} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. The Green Table"/></label>
  <label>Business type<select value={category} onChange={e=>setCategory(e.target.value)}><option>Restaurant</option><option>Eatery</option><option>Café</option><option>Bakery</option><option>Food vendor</option><option>Grocery / Produce</option><option>Other</option></select></label>
  <label>About your business<textarea required minLength={5} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Tell nearby customers what you serve."/></label>
  <label>Business address<input required value={address} onChange={e=>setAddress(e.target.value)} placeholder="Street, area, city"/></label>
  <button type="button" className="btn quiet" onClick={locate}><MapPin size={15}/> Use my current location</button>
  <div className="coord-grid"><label>Latitude<input required type="number" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)} placeholder="e.g. 9.334"/></label><label>Longitude<input required type="number" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)} placeholder="e.g. 8.742"/></label></div>
  <label>Business phone (optional)<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+234…"/></label>
  {error&&<p className="form-error" role="alert">{error}</p>}<button className="btn primary" disabled={busy}>{busy?"Saving profile…":"Create Food Partner profile"}</button>
  </form></section></main>;
}
