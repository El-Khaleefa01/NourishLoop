"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "@/components/theme-toggle";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Clock3, Heart, Leaf, MapPin, Minus, Plus, ShieldCheck, ShoppingBag, Utensils } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Business = { id: string; name: string; address: string; phone: string | null; latitude: number; longitude: number; category: string };
type Listing = {
  id: string; title: string; description: string; category: string; image_urls: string[];
  quantity_available: number; unit: string; original_price: number | null; offer_price: number;
  is_free: boolean; pickup_start: string; pickup_end: string; ingredients: string | null;
  allergens: string[]; handling_notes: string | null; status: string;
  businesses: Business | Business[] | null;
};
function money(value: number) { return value === 0 ? "Free" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value); }
function when(value: string) { return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }
function one<T>(value: T | T[] | null): T | null { return Array.isArray(value) ? value[0] ?? null : value; }

export default function ListingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [listing, setListing] = useState<Listing | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("");
  const [favoriteId, setFavoriteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      if (!supabase) { setError("Marketplace connection is not configured."); setLoading(false); return; }
      const { data, error: listingError } = await supabase.from("food_listings").select("id,title,description,category,image_urls,quantity_available,unit,original_price,offer_price,is_free,pickup_start,pickup_end,ingredients,allergens,handling_notes,status,businesses(id,name,address,phone,latitude,longitude,category)").eq("id", params.id).maybeSingle();
      if (!alive) return;
      if (listingError || !data) { setError(listingError?.message ?? "This food offer is no longer available."); setLoading(false); return; }
      setListing(data as unknown as Listing);
      const { data: authData } = await supabase.auth.getUser();
      if (authData.user) {
        setUserId(authData.user.id);
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
        setRole(profile?.role ?? "");
        if (profile?.role === "consumer") {
          const { data: favorite } = await supabase.from("favorites").select("id").eq("consumer_id", authData.user.id).eq("listing_id", params.id).maybeSingle();
          if (alive) setFavoriteId(favorite?.id ?? null);
        }
      }
      setLoading(false);
    }
    void load();
    return () => { alive = false; };
  }, [params.id, supabase]);

  async function reserve() {
    if (!supabase) return;
    if (!userId) { router.push("/auth?role=consumer"); return; }
    if (role !== "consumer") { setError("Only Consumer accounts can reserve food offers. Sign in with a Consumer account to continue."); return; }
    if (!listing || quantity < 1 || quantity > listing.quantity_available) return;
    setBusy(true); setError(""); setNotice("");
    const { error: rpcError } = await supabase.rpc("reserve_listing", { p_listing_id: listing.id, p_quantity: quantity });
    if (rpcError) setError(rpcError.message);
    else { setNotice("Your portion is reserved. Your collection code is waiting in your Consumer Space."); router.push("/dashboard"); router.refresh(); }
    setBusy(false);
  }

  async function toggleFavorite() {
    if (!supabase) return;
    if (!userId) { router.push("/auth?role=consumer"); return; }
    if (role !== "consumer") { setError("Favorites are available on Consumer accounts."); return; }
    setBusy(true); setError("");
    if (favoriteId) {
      const { error: deleteError } = await supabase.from("favorites").delete().eq("id", favoriteId);
      if (deleteError) setError(deleteError.message); else setFavoriteId(null);
    } else {
      const { data, error: insertError } = await supabase.from("favorites").insert({ consumer_id: userId, listing_id: params.id }).select("id").single();
      if (insertError) setError(insertError.message); else setFavoriteId(data.id);
    }
    setBusy(false);
  }

  const business = one(listing?.businesses ?? null);
  const expired = listing ? new Date(listing.pickup_end) <= new Date() : false;
  const notStarted = listing ? new Date(listing.pickup_start) > new Date() : false;
  const unavailable = !listing || listing.status !== "active" || listing.quantity_available < 1 || expired;

  if (loading) return <main className="detail-shell"><div className="detail-state"><span className="loader"/><p>Loading this food offer…</p></div></main>;
  if (!listing || !business) return <main className="detail-shell"><div className="detail-state"><h1>Offer unavailable</h1><p>{error || "This food offer may have been removed or collected."}</p><Link className="nl-button nl-primary" href="/discover">Back to discovery</Link></div></main>;

  return <main className="detail-shell">
    <header className="workspace-nav"><Link href="/" className="brand"><span className="mark"><Leaf size={18}/></span><span>Nourish<span className="brand-accent">Loop</span></span></Link><div className="workspace-nav-actions"><ThemeToggle/><Link href="/discover" className="workspace-link"><ArrowLeft size={15}/> Back to offers</Link></div></header>
    <div className="detail-wrap">
      <div className="detail-breadcrumb"><Link href="/discover">Discover food</Link><span>/</span><span>{listing.category}</span></div>
      <div className="detail-grid">
        <section className="detail-gallery"><div className="detail-image">{listing.image_urls?.[0] ? <Image src={listing.image_urls[0]} alt={listing.title} width={1200} height={900} unoptimized priority/> : <div className="detail-image-placeholder"><Utensils size={44}/><span>Fresh food, another chance.</span></div>}</div><div className="detail-image-note"><ShieldCheck size={15}/> Food information is supplied by the participating business.</div></section>
        <section className="detail-content">
          <p className="workspace-kicker">{listing.category} · SURPLUS FOOD OFFER</p><h1>{listing.title}</h1><p className="detail-description">{listing.description}</p>
          <div className="detail-price-row"><div><strong>{money(Number(listing.offer_price))}</strong>{listing.original_price !== null && listing.original_price > listing.offer_price && <del>{money(Number(listing.original_price))}</del>}</div>{listing.original_price !== null && listing.original_price > listing.offer_price && <span>{Math.round((1 - listing.offer_price / listing.original_price) * 100)}% less</span>}</div>
          <div className="detail-meta"><div><ShoppingBag size={17}/><span><strong>{listing.quantity_available} {listing.unit}{listing.quantity_available === 1 ? "" : "s"}</strong><small>Available now</small></span></div><div><Clock3 size={17}/><span><strong>Collection window</strong><small>{when(listing.pickup_start)} – {when(listing.pickup_end)}</small></span></div></div>
          {error && <p className="nl-alert nl-error" role="alert">{error}</p>}{notice && <p className="nl-alert nl-success" role="status">{notice}</p>}
          <div className="reserve-panel"><div className="reserve-quantity"><span>How many portions?</span><div><button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={15}/></button><strong>{quantity}</strong><button aria-label="Increase quantity" disabled={quantity >= listing.quantity_available} onClick={() => setQuantity((value) => Math.min(listing.quantity_available, value + 1))}><Plus size={15}/></button></div></div><div className="reserve-total"><span>Total</span><strong>{money(Number(listing.offer_price) * quantity)}</strong></div><button className="nl-button nl-primary reserve-button" disabled={busy || unavailable || notStarted} onClick={() => void reserve()}>{busy ? "Reserving…" : notStarted ? "Collection window has not started" : unavailable ? "No longer available" : userId ? "Reserve this food" : "Sign in to reserve"} <ShoppingBag size={16}/></button><small>Reservation is confirmed only after the marketplace records it. Payment is made directly to the Food Partner at collection.</small></div>
          <button className="favorite-detail" disabled={busy} onClick={() => void toggleFavorite()}><Heart size={16} fill={favoriteId ? "currentColor" : "none"}/>{favoriteId ? "Saved to your favorites" : "Save this offer"}</button>
          <div className="partner-card"><div className="partner-icon"><Utensils size={19}/></div><div><span>OFFERED BY</span><strong>{business.name}</strong><small>{business.category} · {business.address}</small><a href={"https://www.google.com/maps/dir/?api=1&destination=" + business.latitude + "," + business.longitude} target="_blank" rel="noreferrer"><MapPin size={13}/> Get directions</a></div></div>
        </section>
      </div>
      <section className="detail-information"><article><h2>Food information</h2><p><strong>Ingredients</strong><br/>{listing.ingredients || "Not provided by the Food Partner."}</p><p><strong>Allergens</strong><br/>{listing.allergens?.length ? listing.allergens.join(", ") : "No allergen information provided. Please confirm directly with the Food Partner if you have allergies."}</p><p><strong>Handling / collection notes</strong><br/>{listing.handling_notes || "No additional notes provided."}</p></article><article><h2>Collection details</h2><p>Collect directly from <strong>{business.name}</strong> during the stated collection window.</p><p>{business.address}</p>{business.phone && <p>Business phone: {business.phone}</p>}<p>Bring the one-time collection code from your Consumer Space. The Food Partner will confirm collection in Nourish Loop.</p></article></section>
    </div>
  </main>;
}
