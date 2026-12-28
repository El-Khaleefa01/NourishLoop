"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Clock3, Heart, Leaf, MapPin, Menu, Moon, Search, ShieldCheck, ShoppingBag, Sparkles, Store, Sun, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FoodMap from "@/components/food-map";
import { createClient } from "@/lib/supabase/client";

type FoodItem = {
  id:string; name:string; business:string; category:string; distance:string;
  pickup:string; price:number; oldPrice:number|null; image:string; quantity:number;
  unit:string; latitude:number; longitude:number; address:string; businessId:string;
};
type Business = { id:string; name:string; address:string; latitude:number; longitude:number; category:string };
type DbBusiness = { id:string; name:string; category:string; address:string; latitude:number; longitude:number };
type DbListing = { id:string; title:string; category:string|null; image_urls:string[]|null; quantity_available:number; unit:string; original_price:number|null; offer_price:number; pickup_start:string; pickup_end:string; businesses:DbBusiness|DbBusiness[]|null };
type ImpactSummary = { completed_reservations:number; portions_collected:number; businesses_participating:number };
const categories=["All food","Meals","Bakery","Produce"];

function money(value:number){return new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);}
function distanceBetween(a:number,b:number,c:number,d:number){const rad=(n:number)=>n*Math.PI/180;const x=rad(c-a),y=rad(d-b);const h=Math.sin(x/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(y/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));}
function timeWindow(start:string,end:string){const fmt=new Intl.DateTimeFormat("en-NG",{hour:"numeric",minute:"2-digit"});return `${fmt.format(new Date(start))} – ${fmt.format(new Date(end))}`;}

export default function HomePage() {
  const [menuOpen,setMenuOpen]=useState(false);
  const [category,setCategory]=useState("All food");
  const [saved,setSaved]=useState<string[]>([]);
  const [userId,setUserId]=useState("");
  const [impactSummary,setImpactSummary]=useState<ImpactSummary|null>(null);
  const router=useRouter();
  const [view,setView]=useState<"list"|"map">("list");
  const [foodItems,setFoodItems]=useState<FoodItem[]>([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState("");
  const [theme,setTheme]=useState<"light"|"dark">("light");
  const [userLocation,setUserLocation]=useState<{lat:number;lng:number}|null>(null);
  const [locationMessage,setLocationMessage]=useState("");
  const reduceMotion=useReducedMotion();
  const supabase=createClient();

  useEffect(()=>{const savedTheme=window.localStorage.getItem("nourish-theme");const next=savedTheme==="dark"?"dark":"light";setTheme(next);document.documentElement.dataset.theme=next;},[]);

  useEffect(()=>{let alive=true;async function loadAccount(){if(!supabase)return;const {data}=await supabase.auth.getUser();if(!alive||!data.user)return;setUserId(data.user.id);const {data:rows}=await supabase.from("favorites").select("listing_id").eq("consumer_id",data.user.id).not("listing_id","is",null);if(alive)setSaved((rows??[]).map((row)=>row.listing_id as string));}void loadAccount();return()=>{alive=false;};},[supabase]);

  useEffect(()=>{let alive=true;async function loadImpact(){if(!supabase)return;const {data}=await supabase.rpc("get_impact_summary");if(!alive||!data)return;const row=Array.isArray(data)?data[0]:data;if(row)setImpactSummary(row as ImpactSummary);}void loadImpact();return()=>{alive=false;};},[supabase]);
  function toggleTheme(){const next=theme==="light"?"dark":"light";setTheme(next);document.documentElement.dataset.theme=next;window.localStorage.setItem("nourish-theme",next);}

  useEffect(()=>{
    let alive=true;
    async function load(){
      setLoading(true);setLoadError("");
      if(!supabase){if(alive){setFoodItems([]);setLoadError("Live discovery is not connected yet. Add the Supabase project URL and publishable key to the deployment environment.");setLoading(false);}return;}
      const {data,error}=await supabase.from("food_listings").select("id,title,category,image_urls,quantity_available,unit,original_price,offer_price,pickup_start,pickup_end,businesses(id,name,category,address,latitude,longitude)").eq("status","active").gt("pickup_end",new Date().toISOString()).gt("quantity_available",0).order("pickup_start",{ascending:true}).limit(18);
      if(!alive)return;
      if(error){setLoadError(error.message);setFoodItems([]);setLoading(false);return;}
      const rows=(data??[]) as DbListing[];
      const mapped:FoodItem[]=rows.map((row)=>{
        const b=Array.isArray(row.businesses)?row.businesses[0]:row.businesses;
        return {id:row.id,name:row.title,business:b?.name??"Local food partner",category:row.category??b?.category??"Food",distance:"Nearby",pickup:timeWindow(row.pickup_start,row.pickup_end),price:Number(row.offer_price),oldPrice:row.original_price==null?null:Number(row.original_price),image:row.image_urls?.[0]??"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",quantity:Number(row.quantity_available),unit:row.unit??"portion",latitude:Number(b?.latitude),longitude:Number(b?.longitude),address:b?.address??"",businessId:b?.id??""};
      });
      setFoodItems(mapped);setLoading(false);
    }
    load();
    return()=>{alive=false;};
  },[supabase]);

  const businesses=useMemo(()=>{const unique=new Map<string,Business>();foodItems.forEach(i=>{if(i.businessId&&Number.isFinite(i.latitude)&&Number.isFinite(i.longitude))unique.set(i.businessId,{id:i.businessId,name:i.business,address:i.address,latitude:i.latitude,longitude:i.longitude,category:i.category});});return Array.from(unique.values());},[foodItems]);
  const nearbyItems=useMemo(()=>foodItems.map(item=>({...item,distance:userLocation&&Number.isFinite(item.latitude)&&Number.isFinite(item.longitude)?`${distanceBetween(userLocation.lat,userLocation.lng,item.latitude,item.longitude).toFixed(1)} km`:"Location not shared"})),[foodItems,userLocation]);
  const visibleNearby=useMemo(()=>nearbyItems.filter(item=>category==="All food"||item.category.toLowerCase().includes(category.toLowerCase())),[category,nearbyItems]);

  async function toggleSaved(id:string){if(!supabase)return;if(!userId){router.push("/auth?role=consumer");return;}const existing=saved.includes(id);if(existing){const {data}=await supabase.from("favorites").select("id").eq("consumer_id",userId).eq("listing_id",id).maybeSingle();if(data){const {error}=await supabase.from("favorites").delete().eq("id",data.id);if(!error)setSaved(current=>current.filter(x=>x!==id));}}else{const {error}=await supabase.from("favorites").insert({consumer_id:userId,listing_id:id});if(!error)setSaved(current=>[...current,id]);}}
  function findNearMe(){if(!navigator.geolocation){setLocationMessage("Location services are not available in this browser.");return;}setLocationMessage("Finding your location…");navigator.geolocation.getCurrentPosition(p=>{setUserLocation({lat:p.coords.latitude,lng:p.coords.longitude});setLocationMessage("Showing approximate distances from your location.");},()=>setLocationMessage("Location permission was not granted. You can still browse all available offers."),{enableHighAccuracy:false,timeout:10000});}
  function closeMenu(){setMenuOpen(false);}

  return <main>
    <div className="announcement">GOOD FOOD DESERVES ANOTHER CHANCE&nbsp; · &nbsp;SAVE FOOD. SAVE MONEY. MAKE AN IMPACT.</div>
    <header className="header"><div className="wrap nav">
      <a className="brand" href="#home" aria-label="Nourish Loop home" onClick={closeMenu}><span className="mark"><Leaf size={19} strokeWidth={2.6}/></span><span>Nourish<span style={{color:"#68b95f"}}>Loop</span></span></a>
      <nav className={"navlinks"+(menuOpen?" open":"")} aria-label="Main navigation"><a href="#discover" onClick={closeMenu}>Discover food</a><a href="#how" onClick={closeMenu}>How it works</a><a href="#creators" onClick={closeMenu}>For food businesses</a><a href="#impact" onClick={closeMenu}>Our impact</a></nav>
      <div className="navright"><button className="theme-toggle" onClick={toggleTheme} aria-label={theme==="light"?"Switch to dark theme":"Switch to light theme"}>{theme==="light"?<Moon size={16}/>:<Sun size={16}/>}</button><Link className="btn quiet" href="/auth?role=vendor">List your food</Link><Link className="btn primary" href="/auth?role=consumer">Sign in <ArrowUpRight size={14}/></Link><button className="toggle" aria-label={menuOpen?"Close menu":"Open menu"} onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen?<X size={22}/>:<Menu size={22}/>}</button></div>
    </div></header>

    <section className="hero" id="home"><div className="wrap hero-grid">
      <motion.div initial={reduceMotion?false:{opacity:0,y:24}} animate={{opacity:1,y:0}} transition={{duration:.7}}>
        <div className="eyebrow"><span className="dot"/> A smarter way to enjoy good food</div>
        <h1 className="display">Good food.<br/><em>Better prices.</em><br/>Less waste.</h1>
        <p className="copy">Restaurants and food businesses sometimes make more than they sell. Nourish Loop gives those extra portions a second chance — connecting them with people nearby who want good food at a better price.</p>
        <div className="actions"><Link className="btn primary" href="#discover">Discover food near you <ArrowUpRight size={15}/></Link><a className="btn quiet" href="#how">See how it works <ArrowDownRight size={14}/></a></div>
        <div className="note"><div className="avatars"><img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80" alt="Community member"/><img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80" alt="Community member"/><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80" alt="Community member"/></div>One marketplace. Two sides. A better food loop.</div>
      </motion.div>
      <motion.div className="visual" initial={reduceMotion?false:{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={{duration:.9,delay:.12}}>
        <div className="orb"/><motion.div className="foodhero" animate={reduceMotion?{}:{y:[0,-8,0]}} transition={{duration:6,repeat:Infinity,ease:"easeInOut"}}><img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=90" alt="Freshly prepared colorful food"/><div className="hero-image-credit">Food photography · Unsplash</div></motion.div>
        <motion.div className="float top" initial={{opacity:0,x:-12}} animate={{opacity:1,x:0}} transition={{delay:.55}}><span className="pill"><Sparkles size={12}/> A little less waste</span><strong>More value on every plate.</strong><small>Good food, kept in the loop.</small></motion.div>
        <motion.div className="float bottom" animate={reduceMotion?{}:{y:[0,7,0]}} transition={{duration:5,repeat:Infinity}}><small>One local food loop</small><strong>Extra food → new customers</strong><small><MapPin size={11} style={{display:"inline",verticalAlign:"middle"}}/> Real businesses. Real collection windows.</small></motion.div>
      </motion.div>
    </div></section>

    <section className="trust"><div className="wrap trustrow"><span>A better loop for everyone</span><div className="trustitem"><Leaf size={17}/> Less avoidable food waste</div><div className="trustitem"><ShoppingBag size={17}/> Better everyday value</div><div className="trustitem"><Store size={17}/> Stronger local businesses</div></div></section>

    <section className="section discovery" id="discover"><div className="wrap">
      <div className="heading"><div><div className="kicker">The neighbourhood food loop</div><h2 className="section-title display">Good finds are <em>closer</em><br/>than you think.</h2></div><p className="desc">Browse live offers published by participating restaurants, cafés, bakeries and food vendors. Every listing shows its price, remaining portions and collection window.</p></div>
      <div className="toolbar"><div className="chips" aria-label="Filter food by category">{categories.map(item=><button key={item} className={"chip"+(category===item?" active":"")} onClick={()=>setCategory(item)}>{item}</button>)}</div><div className="discovery-actions"><button className="btn quiet" onClick={findNearMe}><MapPin size={13}/> Find near me</button><div className="switch" aria-label="Discovery view"><button className={view==="list"?"active":""} onClick={()=>setView("list")}><Search size={12} style={{display:"inline",verticalAlign:"middle"}}/> List</button><button className={view==="map"?"active":""} onClick={()=>setView("map")}><MapPin size={12} style={{display:"inline",verticalAlign:"middle"}}/> Map</button></div></div></div>
      {locationMessage&&<p className="location-message" role="status">{locationMessage}</p>}
      <AnimatePresence mode="wait">{view==="list"?<motion.div key={category+"list"} className="cards" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.25}}>
        {loading?<div className="discovery-state"><span className="loader"/><strong>Finding food in the loop…</strong><span>Checking active listings and collection windows.</span></div>:loadError?<div className="discovery-state"><strong>Live discovery is not connected yet.</strong><span>{loadError}</span><small>Once the Supabase environment is configured, real offers will appear here.</small></div>:visibleNearby.length?visibleNearby.map(item=><article className="card" key={item.id}>
          <div className="cardimg"><img src={item.image} alt={item.name} loading="lazy"/><span className="tag">{item.quantity} {item.unit}{item.quantity===1?"":"s"} left</span><button className="heart" onClick={()=>toggleSaved(item.id)} aria-label={saved.includes(item.id)?"Remove saved item":"Save food"} aria-pressed={saved.includes(item.id)}><Heart size={17} fill={saved.includes(item.id)?"#e36b65":"none"} color={saved.includes(item.id)?"#e36b65":"currentColor"}/></button></div>
          <div className="cardbody"><div className="business"><span className="green-dot"/>{item.business} · {item.distance}</div><h3>{item.name}</h3><div className="details"><span><Clock3 size={11} style={{display:"inline",verticalAlign:"middle"}}/> {item.pickup}</span><span>{item.category}</span></div><div className="pricerow"><div><span className="price">{money(item.price)}</span>{item.oldPrice!==null&&item.oldPrice>item.price&&<span className="old">{money(item.oldPrice)}</span>}</div>{item.oldPrice!==null&&item.oldPrice>item.price&&<span className="discount">{Math.round((1-item.price/item.oldPrice)*100)}% OFF</span>}</div><Link className="card-map-link" href={"/listing/"+item.id}>View offer & reserve <ArrowUpRight size={12}/></Link><a className="card-map-link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.address)}`}><MapPin size={12}/> View business location <ArrowUpRight size={12}/></a></div>
        </article>):<div className="discovery-state"><strong>No active offers just yet.</strong><span>When local Food Partners publish available portions, they&apos;ll appear here with live prices and collection times.</span><Link className="btn quiet" href="/auth?role=vendor">Are you a food business? List an offer <ArrowRight size={13}/></Link></div>}
      </motion.div>:<motion.div key="map" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><FoodMap businesses={businesses}/></motion.div>}</AnimatePresence>
      <div className="center"><Link className="btn quiet" href="/auth?role=consumer">Create a free consumer account <ArrowRight size={14}/></Link></div>
    </div></section>

    <section className="section" id="how"><div className="wrap"><div className="heading"><div><div className="kicker">Simple by design</div><h2 className="section-title display">A better way to <em>share</em><br/>the food around us.</h2></div><p className="desc">A simple, transparent process: businesses publish what they have available; customers reserve what they need and collect directly from the source.</p></div>
      <div className="steps"><motion.article className="step" whileHover={{y:-5}}><div className="number">01</div><h3>Discover something good</h3><p>Explore active food offers, compare prices, check how many portions remain and see the collection window before you decide.</p></motion.article><motion.article className="step" whileHover={{y:-5}}><div className="number">02</div><h3>Reserve your portion</h3><p>Choose your quantity. Nourish Loop checks live availability and records your reservation so the same portion cannot be promised twice.</p></motion.article><motion.article className="step" whileHover={{y:-5}}><div className="number">03</div><h3>Collect. Enjoy. Repeat.</h3><p>Visit the business during its stated pickup window. The Food Partner confirms collection, completing the loop.</p></motion.article></div>
    </div></section>

    <section className="section" id="creators" style={{paddingTop:12}}><div className="wrap"><div className="creator"><div><div className="kicker" style={{color:"#d9f99d"}}>For restaurants, cafés & food makers</div><h2 className="display">Your surplus food<br/><em style={{color:"#d9f99d"}}>still has value.</em></h2><p>Some days demand is hard to predict. Instead of letting good, unsold food lose its value, publish available portions, set a fair offer price and collection window, and reach customers nearby.</p><Link className="btn" href="/auth?role=vendor" style={{background:"#d9f99d",color:"#123d2b",marginTop:12}}>Become a Food Partner <ArrowUpRight size={14}/></Link></div><div className="creatorlist"><div><Check size={17}/> Create a profile for your food business</div><div><Check size={17}/> Publish surplus portions in real time</div><div><Check size={17}/> Set prices, quantities and pickup windows</div><div><Check size={17}/> Reach nearby customers on the map</div><div><Check size={17}/> Build trust through verified collections and reviews</div></div></div></div></section>

    <section className="section consumer-section"><div className="wrap consumer-grid"><div className="consumer-photo"><img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85" alt="A table of fresh food ready to share"/><span>GOOD FOOD SHOULD FIND A GOOD HOME.</span></div><div><div className="kicker">For people who love good food</div><h2 className="section-title display">Spend less.<br/><em>Enjoy more.</em></h2><p className="desc">Create a Consumer account to discover food near you, save favorite businesses, reserve portions, keep track of collections and share feedback after your experience.</p><ul className="consumer-benefits"><li><Check size={16}/> See real-time available portions</li><li><Check size={16}/> Compare original and offer prices</li><li><Check size={16}/> Find participating businesses on Google Maps</li><li><Check size={16}/> Review only after a completed collection</li></ul><Link className="btn primary" href="/auth?role=consumer">Join as a Consumer <ArrowUpRight size={14}/></Link></div></div></section>

    <section className="section impact" id="impact"><div className="wrap"><div className="heading"><div><div className="kicker">Impact that means something</div><h2 className="section-title display">Small actions.<br/><em>Real-world</em> difference.</h2></div><p className="desc">We measure impact conservatively. A listing is an opportunity; a reservation is a commitment; only a confirmed collection counts toward food rescued through Nourish Loop.</p></div><div className="impactcards"><div className="impactcard"><Leaf size={25}/><strong>{impactSummary ? Number(impactSummary.portions_collected).toLocaleString("en-NG") : "—"}</strong><span>Food portions actually collected</span></div><div className="impactcard"><ShoppingBag size={25}/><strong>{impactSummary ? Number(impactSummary.completed_reservations).toLocaleString("en-NG") : "—"}</strong><span>Completed collections</span></div><div className="impactcard"><ShieldCheck size={25}/><strong>{impactSummary ? Number(impactSummary.businesses_participating).toLocaleString("en-NG") : "—"}</strong><span>Businesses with confirmed collections</span></div></div></div></section>

    <section className="cta" id="join"><div className="wrap"><div className="kicker">Be part of a better food system</div><h2 className="display">Let&apos;s keep good food <em>in the loop.</em></h2><p>Whether you&apos;re looking for your next meal or running a food business, there&apos;s a place for you here.</p><div className="actions" style={{justifyContent:"center"}}><Link className="btn primary" href="/auth?role=consumer">Join as a Consumer <ArrowRight size={14}/></Link><Link className="btn quiet" href="/auth?role=vendor">Join as a Food Partner <Store size={14}/></Link></div></div></section>

    <footer className="footer"><div className="wrap"><div className="footertop"><div><a className="brand" href="#home"><span className="mark"><Leaf size={19}/></span><span>Nourish<span style={{color:"#9ddd83"}}>Loop</span></span></a><p>A better loop between local food businesses, people and the food that deserves another chance.</p></div><div className="footerlinks"><div><strong>Explore</strong><a href="#discover">Discover food</a><a href="#how">How it works</a><a href="#impact">Our impact</a></div><div><strong>Join the loop</strong><Link href="/auth?role=vendor">For Food Partners</Link><Link href="/auth?role=consumer">For Consumers</Link><a href="mailto:hello@nourishloop.app">Contact</a></div></div></div><div className="footerbottom"><span>© {new Date().getFullYear()} Nourish Loop. Made for a better food future.</span><span>Good food. Better prices. Less waste. <Leaf size={11} style={{display:"inline",verticalAlign:"middle"}}/></span></div></div></footer>
  </main>;
}
