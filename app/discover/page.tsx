"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "@/components/theme-toggle";
import { ArrowLeft, ArrowUpRight, Clock3, Leaf, MapPin, Search, SlidersHorizontal, Utensils } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import FoodMap from "@/components/food-map";

type Business = { id: string; name: string; address: string; latitude: number; longitude: number; category: string };
type Listing = {
  id: string; title: string; description: string; category: string; image_urls: string[] | null;
  quantity_available: number; unit: string; original_price: number | null; offer_price: number;
  pickup_start: string; pickup_end: string; businesses: Business | Business[] | null;
};
function one<T>(value: T | T[] | null): T | null { return Array.isArray(value) ? value[0] ?? null : value; }
function money(value: number) { return value === 0 ? "Free" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value); }
function pickup(value: string) { return new Intl.DateTimeFormat("en-NG", { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value)); }

export default function DiscoverPage() {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All food");
  const [view, setView] = useState<"grid" | "map">("grid");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Live discovery is not connected. Add the Supabase project URL and publishable key to the deployment environment."); setLoading(false); return; }
      setLoading(true); setError("");
      const { data, error: queryError } = await supabase.from("food_listings").select("id,title,description,category,image_urls,quantity_available,unit,original_price,offer_price,pickup_start,pickup_end,businesses(id,name,address,latitude,longitude,category)").eq("status", "active").gt("pickup_end", new Date().toISOString()).gt("quantity_available", 0).order("pickup_start", { ascending: true }).limit(100);
      if (!alive) return;
      if (queryError) setError(queryError.message);
      else setItems((data ?? []) as unknown as Listing[]);
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [supabase]);

  const categories = useMemo(() => ["All food", ...Array.from(new Set(items.map((item) => item.category).filter(Boolean))).sort()], [items]);
  const visible = useMemo(() => items.filter((item) => {
    const business = one(item.businesses);
    const matchesCategory = category === "All food" || item.category === category;
    const haystack = [item.title, item.description, item.category, business?.name, business?.address].join(" ").toLowerCase();
    return matchesCategory && haystack.includes(query.toLowerCase().trim());
  }), [category, items, query]);
  const businesses = useMemo(() => {
    const unique = new Map<string, Business>();
    visible.forEach((item) => { const business = one(item.businesses); if (business && Number.isFinite(business.latitude) && Number.isFinite(business.longitude)) unique.set(business.id, business); });
    return Array.from(unique.values());
  }, [visible]);

  return <main className="discover-shell">
    <header className="workspace-nav"><Link href="/" className="brand"><span className="mark"><Leaf size={18}/></span><span>Nourish<span className="brand-accent">Loop</span></span></Link><div className="workspace-nav-actions"><ThemeToggle/><Link href="/" className="workspace-link"><ArrowLeft size={15}/> Home</Link><Link href="/dashboard" className="nl-button nl-quiet">My space <ArrowUpRight size={14}/></Link></div></header>
    <section className="discover-hero"><div className="discover-hero-inner"><p className="workspace-kicker">LIVE FOOD DISCOVERY</p><h1>Good food is <em>still in the loop.</em></h1><p>Explore surplus portions shared by participating food businesses. Every offer shows live availability, pricing and collection details.</p><div className="discover-search"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search meals, bakeries, businesses or locations…" aria-label="Search food offers"/></div><div className="discover-controls"><div className="discover-categories">{categories.map((item) => <button key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="discover-view"><button className={view === "grid" ? "selected" : ""} onClick={() => setView("grid")}><SlidersHorizontal size={14}/> Offers</button><button className={view === "map" ? "selected" : ""} onClick={() => setView("map")}><MapPin size={14}/> Map</button></div></div></div></section>
    <section className="discover-results">
      <div className="discover-results-heading"><div><span>{loading ? "CHECKING THE MARKETPLACE" : visible.length + " LIVE OFFER" + (visible.length === 1 ? "" : "S")}</span><h2>{query || category !== "All food" ? "Matching your search" : "Available near the community"}</h2></div><p>Offers are published and managed by each Food Partner. Collection is arranged directly with the business.</p></div>
      {error && <div className="workspace-state"><h2>Discovery needs a connection.</h2><p>{error}</p></div>}
      {loading ? <div className="discover-loading"><span className="loader"/>Loading real food offers…</div> : !error && view === "map" ? businesses.length ? <FoodMap businesses={businesses}/> : <div className="discover-empty"><MapPin size={28}/><h3>No mapped offers yet</h3><p>Active offers with valid business coordinates will appear on the map.</p></div> : !error && visible.length ? <div className="discover-grid">{visible.map((item) => { const business = one(item.businesses); const image = item.image_urls?.[0]; return <article className="discover-card" key={item.id}><Link href={"/listing/" + item.id} className="discover-card-image">{image ? <Image src={image} alt={item.title} width={900} height={600} unoptimized loading="lazy"/> : <div className="discover-image-fallback"><Utensils size={32}/><span>Fresh food, another chance.</span></div>}<span className="discover-stock">{item.quantity_available} {item.unit}{item.quantity_available === 1 ? "" : "s"} left</span></Link><div className="discover-card-body"><div className="discover-business"><span className="green-dot"/>{business?.name ?? "Food Partner"}</div><Link href={"/listing/" + item.id}><h3>{item.title}</h3></Link><p className="discover-card-desc">{item.description}</p><div className="discover-card-meta"><span><Clock3 size={13}/> {pickup(item.pickup_start)}</span><span><MapPin size={13}/> {business?.address ?? "Location not listed"}</span></div><div className="discover-card-bottom"><div><strong>{money(Number(item.offer_price))}</strong>{item.original_price !== null && item.original_price > item.offer_price && <del>{money(Number(item.original_price))}</del>}</div><Link href={"/listing/" + item.id} aria-label={"View " + item.title}>View offer <ArrowUpRight size={14}/></Link></div></div></article>; })}</div> : !error ? <div className="discover-empty"><Leaf size={30}/><h3>{query || category !== "All food" ? "No matching offers" : "The loop is getting ready."}</h3><p>{query || category !== "All food" ? "Try another search or category. New offers can appear as Food Partners publish them." : "There are no active offers at the moment. Food Partners can publish their available surplus portions here."}</p><Link href="/auth?role=vendor" className="nl-button nl-primary">Become a Food Partner <ArrowUpRight size={14}/></Link></div> : null}
    </section>
    <footer className="workspace-footer"><span>Good food. Better prices. Less waste.</span><span>Food safety and allergen information must be confirmed with the business.</span></footer>
  </main>;
}
