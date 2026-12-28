"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "@/components/theme-toggle";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Clock3, Leaf, LogOut, PackagePlus, Pause, Play, RefreshCw, Store, Utensils, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Business = { id: string; name: string; address: string; category: string };
type Listing = {
  id: string; business_id: string; title: string; description: string; category: string;
  quantity_total: number; quantity_available: number; unit: string; original_price: number | null;
  offer_price: number; is_free: boolean; pickup_start: string; pickup_end: string;
  image_urls: string[]; status: string; ingredients: string | null; allergens: string[];
  handling_notes: string | null;
};
type Reservation = {
  id: string; listing_id: string; quantity: number; reservation_code: string; status: string;
  reserved_at: string; expires_at: string; collected_at: string | null;
  food_listings: { title: string; business_id?: string } | { title: string; business_id?: string }[] | null;
};
type ConsumerReservation = Reservation & {
  food_listings: {
    id: string; title: string; offer_price: number; unit: string;
    businesses: { name: string; address: string } | { name: string; address: string }[] | null;
  } | {
    id: string; title: string; offer_price: number; unit: string;
    businesses: { name: string; address: string } | { name: string; address: string }[] | null;
  }[] | null;
};
type Favorite = {
  id: string;
  food_listings: { id: string; title: string; offer_price: number; unit: string; image_urls: string[] | null; quantity_available: number } | { id: string; title: string; offer_price: number; unit: string; image_urls: string[] | null; quantity_available: number }[] | null;
};
type ListingForm = {
  title: string; description: string; category: string; quantity: string; unit: string;
  originalPrice: string; offerPrice: string; pickupStart: string; pickupEnd: string;
  imageUrl: string; ingredients: string; allergens: string; handlingNotes: string;
};
const blankForm = (): ListingForm => ({
  title: "", description: "", category: "Meals", quantity: "5", unit: "portion",
  originalPrice: "", offerPrice: "", pickupStart: localDateTime(1), pickupEnd: localDateTime(4),
  imageUrl: "", ingredients: "", allergens: "", handlingNotes: ""
});
function localDateTime(hoursAhead: number) {
  const date = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
function money(value: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
}
function one<T>(value: T | T[] | null): T | null { return Array.isArray(value) ? value[0] ?? null : value; }
function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<"consumer" | "vendor" | "">("");
  const [business, setBusiness] = useState<Business | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [consumerReservations, setConsumerReservations] = useState<ConsumerReservation[]>([]);
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Listing | null>(null);
  const [form, setForm] = useState<ListingForm>(blankForm);
  const [collectionCodes, setCollectionCodes] = useState<Record<string, string>>({});
  const [reviewDrafts, setReviewDrafts] = useState<Record<string, { rating: string; body: string }>>({});

  const load = useCallback(async () => {
    if (!supabase) { setError("Supabase is not configured. Add the project URL and publishable key to the environment."); setLoading(false); return; }
    setLoading(true); setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) { router.replace("/auth"); return; }
    const id = authData.user.id;
    setUserId(id);
    const { data: profile, error: profileError } = await supabase.from("profiles").select("role, display_name").eq("id", id).maybeSingle();
    if (profileError || !profile) { setError(profileError?.message ?? "Your account profile could not be found."); setLoading(false); return; }
    const accountRole = profile.role as "consumer" | "vendor";
    setRole(accountRole);

    if (accountRole === "vendor") {
      const { data: businesses, error: businessError } = await supabase.from("businesses").select("id,name,address,category").eq("owner_id", id).order("created_at", { ascending: true });
      if (businessError) { setError(businessError.message); setLoading(false); return; }
      const activeBusiness = (businesses ?? [])[0] as Business | undefined;
      if (!activeBusiness) { router.replace("/onboarding/food-partner"); return; }
      setBusiness(activeBusiness);
      const { data: listingRows, error: listingError } = await supabase.from("food_listings").select("*").eq("business_id", activeBusiness.id).order("created_at", { ascending: false });
      if (listingError) { setError(listingError.message); setLoading(false); return; }
      const ownListings = (listingRows ?? []) as Listing[];
      setListings(ownListings);
      const ids = ownListings.map((item) => item.id);
      if (ids.length) {
        const { data: orderRows, error: orderError } = await supabase.from("reservations").select("id,listing_id,quantity,reservation_code,status,reserved_at,expires_at,collected_at,food_listings(title,business_id)").in("listing_id", ids).order("reserved_at", { ascending: false });
        if (orderError) { setError(orderError.message); setLoading(false); return; }
        setReservations((orderRows ?? []) as unknown as Reservation[]);
      } else setReservations([]);
    } else {
      const { data: orderRows, error: orderError } = await supabase.from("reservations").select("id,listing_id,quantity,reservation_code,status,reserved_at,expires_at,collected_at,food_listings(id,title,offer_price,unit,businesses(id,name,address))").eq("consumer_id", id).order("reserved_at", { ascending: false });
      if (orderError) { setError(orderError.message); setLoading(false); return; }
      const ownOrders = (orderRows ?? []) as unknown as ConsumerReservation[];
      setConsumerReservations(ownOrders);
      if (ownOrders.length) {
        const { data: reviews, error: reviewError } = await supabase.from("reviews").select("reservation_id").eq("consumer_id", id);
        if (reviewError) { setError(reviewError.message); setLoading(false); return; }
        setReviewedIds((reviews ?? []).map((item) => item.reservation_id as string));
      } else setReviewedIds([]);
      const { data: favoriteRows, error: favoriteError } = await supabase.from("favorites").select("id,food_listings(id,title,offer_price,unit,image_urls,quantity_available)").eq("consumer_id", id).not("listing_id", "is", null).order("created_at", { ascending: false });
      if (favoriteError) { setError(favoriteError.message); setLoading(false); return; }
      setFavorites((favoriteRows ?? []) as unknown as Favorite[]);
    }
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  function startCreate() { setEditing(null); setForm(blankForm()); setFormOpen(true); setError(""); setNotice(""); }
  function startEdit(item: Listing) {
    setEditing(item);
    setForm({
      title: item.title, description: item.description, category: item.category, quantity: String(item.quantity_total),
      unit: item.unit, originalPrice: item.original_price == null ? "" : String(item.original_price),
      offerPrice: String(item.offer_price), pickupStart: localDateTimeFromIso(item.pickup_start),
      pickupEnd: localDateTimeFromIso(item.pickup_end), imageUrl: item.image_urls?.[0] ?? "",
      ingredients: item.ingredients ?? "", allergens: (item.allergens ?? []).join(", "), handlingNotes: item.handling_notes ?? ""
    });
    setFormOpen(true); setError(""); setNotice("");
  }
  async function saveListing(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !business) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const start = new Date(form.pickupStart);
      const end = new Date(form.pickupEnd);
      const quantity = Number(form.quantity);
      const offer = Number(form.offerPrice);
      const original = form.originalPrice.trim() === "" ? null : Number(form.originalPrice);
      if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Enter a whole number of available portions.");
      if (!Number.isFinite(offer) || offer < 0) throw new Error("Enter a valid offer price.");
      if (original !== null && (!Number.isFinite(original) || original < offer)) throw new Error("Original price must be greater than or equal to the offer price.");
      const now = new Date();
      if (end <= start || end <= now) throw new Error("Choose a collection window with an end time after its start and in the future.");
      if (!editing && start <= now) throw new Error("New offers must have a future collection start.");
      const payload = {
        title: form.title.trim(), description: form.description.trim(), category: form.category,
        unit: form.unit.trim(), original_price: original, offer_price: offer, is_free: offer === 0,
        pickup_start: start.toISOString(), pickup_end: end.toISOString(),
        image_urls: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
        ingredients: form.ingredients.trim() || null,
        allergens: form.allergens.split(",").map((item) => item.trim()).filter(Boolean),
        handling_notes: form.handlingNotes.trim() || null
      };
      if (editing) {
        const { error: updateError } = await supabase.from("food_listings").update(payload).eq("id", editing.id).eq("business_id", business.id);
        if (updateError) throw updateError;
        setNotice("Your food offer has been updated.");
      } else {
        const { error: insertError } = await supabase.from("food_listings").insert({
          ...payload, business_id: business.id, quantity_total: quantity, quantity_available: quantity, status: "active"
        });
        if (insertError) throw insertError;
        setNotice("Your food offer is now live.");
      }
      setFormOpen(false); setEditing(null); await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "We couldn't save this food offer."); }
    finally { setBusy(false); }
  }

  async function changeListingStatus(item: Listing) {
    if (!supabase) return;
    const next = item.status === "active" ? "paused" : "active";
    if (next === "active" && (item.quantity_available < 1 || new Date(item.pickup_end) <= new Date())) {
      setError("This offer has no available portions or its collection window has ended. Create a new offer instead."); return;
    }
    setBusy(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.from("food_listings").update({ status: next }).eq("id", item.id);
    if (updateError) setError(updateError.message);
    else { setNotice(next === "active" ? "Offer is live again." : "Offer paused."); await load(); }
    setBusy(false);
  }

  async function confirmCollection(order: Reservation) {
    if (!supabase) return;
    const code = collectionCodes[order.id]?.trim();
    if (!code) { setError("Enter the one-time collection code provided by the Consumer."); return; }
    setBusy(true); setError(""); setNotice("");
    const { error: rpcError } = await supabase.rpc("confirm_collection", { p_reservation_id: order.id, p_code: code });
    if (rpcError) setError(rpcError.message);
    else { setNotice("Collection confirmed. This order now counts toward verified food-rescue impact."); await load(); }
    setBusy(false);
  }

  async function cancelReservation(orderId: string) {
    if (!supabase) return;
    if (!window.confirm("Cancel this reservation? Its portions will be returned to available stock when the collection window is still open.")) return;
    setBusy(true); setError(""); setNotice("");
    const { error: rpcError } = await supabase.rpc("cancel_reservation", { p_reservation_id: orderId });
    if (rpcError) setError(rpcError.message);
    else { setNotice("Reservation cancelled."); await load(); }
    setBusy(false);
  }

  async function submitReview(order: ConsumerReservation) {
    if (!supabase) return;
    const draft = reviewDrafts[order.id] ?? { rating: "5", body: "" };
    const listing = one(order.food_listings);
    const businessInfo = one(listing?.businesses ?? null);
    if (!listing || !businessInfo) { setError("We couldn't identify the business for this collection."); return; }
    setBusy(true); setError(""); setNotice("");
    const { error: reviewError } = await supabase.from("reviews").insert({
      consumer_id: userId, business_id: (businessInfo as { id?: string }).id, reservation_id: order.id,
      rating: Number(draft.rating), body: draft.body.trim() || null
    });
    if (reviewError) setError(reviewError.message);
    else { setNotice("Thank you. Your review has been published."); await load(); }
    setBusy(false);
  }

  async function removeFavorite(favoriteId: string) {
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: deleteError } = await supabase.from("favorites").delete().eq("id", favoriteId);
    if (deleteError) setError(deleteError.message);
    else setFavorites((current) => current.filter((item) => item.id !== favoriteId));
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.replace("/");
  }

  const liveCount = listings.filter((item) => item.status === "active").length;
  const availablePortions = listings.filter((item) => item.status === "active").reduce((sum, item) => sum + item.quantity_available, 0);
  const pendingOrders = reservations.filter((item) => item.status === "reserved" || item.status === "confirmed").length;

  return <main className="workspace-shell">
    <header className="workspace-nav"><Link href="/" className="brand"><span className="mark"><Leaf size={18}/></span><span>Nourish<span className="brand-accent">Loop</span></span></Link><div className="workspace-nav-actions"><ThemeToggle/><Link href="/" className="workspace-link"><ArrowLeft size={15}/> Marketplace</Link><button className="workspace-icon-button" onClick={() => void signOut()} aria-label="Sign out"><LogOut size={16}/></button></div></header>
    <div className="workspace-wrap">
      {loading ? <div className="workspace-state"><span className="loader"/><h2>Preparing your Nourish Loop space…</h2><p>Loading your account and live marketplace activity.</p></div> : error && !role ? <div className="workspace-state"><h2>We couldn&apos;t open your workspace.</h2><p>{error}</p><button className="nl-button nl-primary" onClick={() => void load()}>Try again</button></div> : role === "vendor" ? <>
        <div className="workspace-heading"><div><p className="workspace-kicker">FOOD PARTNER WORKSPACE</p><h1>{business?.name ?? "Your food business"}</h1><p>Manage your surplus offers and confirm collections from one place.</p></div><button className="nl-button nl-primary" onClick={startCreate}><PackagePlus size={16}/> Create food offer</button></div>
        {error && <p className="nl-alert nl-error" role="alert">{error}</p>}{notice && <p className="nl-alert nl-success" role="status">{notice}</p>}
        <div className="workspace-stats"><article><span>Live offers</span><strong>{liveCount}</strong><small>Published to consumers</small></article><article><span>Available portions</span><strong>{availablePortions}</strong><small>Across your current offers</small></article><article><span>Awaiting collection</span><strong>{pendingOrders}</strong><small>Reservations to fulfil</small></article></div>
        {formOpen && <section className="workspace-panel"><div className="panel-heading"><div><p className="workspace-kicker">{editing ? "EDIT OFFER" : "NEW OFFER"}</p><h2>{editing ? "Update your food offer" : "Put surplus food back in the loop"}</h2></div><button className="workspace-text-button" onClick={() => setFormOpen(false)}>Close</button></div><form className="listing-form" onSubmit={saveListing}>
          <label>Food title<input required minLength={2} maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Fresh jollof rice and chicken"/></label>
          <label>Description<textarea required minLength={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe what is included and the portion size."/></label>
          <div className="listing-form-grid"><label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Meals</option><option>Bakery</option><option>Produce</option><option>Snacks</option><option>Drinks</option><option>Groceries</option><option>Other</option></select></label><label>Unit<input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="portion, pack, basket…"/></label></div>
          <div className="listing-form-grid"><label>Total portions<input required type="number" min="1" step="1" disabled={Boolean(editing)} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })}/>{editing && <small>Inventory is controlled by reservations and cannot be overwritten while editing.</small>}</label><label>Offer price (₦)<input required type="number" min="0" step="1" value={form.offerPrice} onChange={(e) => setForm({ ...form, offerPrice: e.target.value })}/></label></div>
          <label>Original price (₦) <span className="form-hint">Optional</span><input type="number" min="0" step="1" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}/></label>
          <div className="listing-form-grid"><label>Collection starts<input required type="datetime-local" value={form.pickupStart} onChange={(e) => setForm({ ...form, pickupStart: e.target.value })}/></label><label>Collection ends<input required type="datetime-local" value={form.pickupEnd} onChange={(e) => setForm({ ...form, pickupEnd: e.target.value })}/></label></div>
          <label>Food image URL <span className="form-hint">Optional — use a direct image link</span><input type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…"/></label>
          <label>Ingredients <span className="form-hint">Optional, but helpful for consumers</span><textarea value={form.ingredients} onChange={(e) => setForm({ ...form, ingredients: e.target.value })}/></label>
          <label>Allergens <span className="form-hint">Separate with commas; never leave known allergens undisclosed</span><input value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} placeholder="e.g. peanuts, milk, wheat"/></label>
          <label>Handling / collection notes <span className="form-hint">Optional</span><textarea value={form.handlingNotes} onChange={(e) => setForm({ ...form, handlingNotes: e.target.value })}/></label>
          <div className="listing-form-actions"><button type="button" className="nl-button nl-quiet" onClick={() => setFormOpen(false)}>Discard</button><button className="nl-button nl-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Publish offer"}</button></div>
        </form></section>}
        <section className="workspace-panel"><div className="panel-heading"><div><p className="workspace-kicker">YOUR INVENTORY</p><h2>Food offers</h2></div><span className="panel-count">{listings.length} total</span></div>
          {listings.length ? <div className="workspace-list">{listings.map((item) => <article className="workspace-list-item" key={item.id}><div className="offer-thumb">{item.image_urls?.[0] ? <Image src={item.image_urls[0]} alt="" width={108} height={108} unoptimized/> : <Utensils size={21}/>}</div><div className="offer-main"><div className="offer-title-row"><h3>{item.title}</h3><span className={"status-pill status-"+item.status}>{item.status.replace("_"," ")}</span></div><p>{item.quantity_available} of {item.quantity_total} {item.unit}s left · {money(Number(item.offer_price))}</p><small>Collect {dateLabel(item.pickup_start)} – {dateLabel(item.pickup_end)}</small></div><div className="offer-actions"><button className="workspace-text-button" onClick={() => startEdit(item)}>Edit</button>{item.status === "active" || item.status === "paused" ? <button className="workspace-text-button" disabled={busy} onClick={() => void changeListingStatus(item)}>{item.status === "active" ? <><Pause size={14}/> Pause</> : <><Play size={14}/> Resume</>}</button> : null}</div></article>)}</div> : <div className="workspace-empty"><PackagePlus size={25}/><h3>Your first offer starts here.</h3><p>Publish surplus portions with a clear price and collection window. Consumers will see the offer in live discovery.</p><button className="nl-button nl-primary" onClick={startCreate}>Create your first offer</button></div>}
        </section>
        <section className="workspace-panel"><div className="panel-heading"><div><p className="workspace-kicker">CUSTOMER COLLECTIONS</p><h2>Reservations</h2></div><span className="panel-count">{reservations.length} orders</span></div>
          {reservations.length ? <div className="workspace-list">{reservations.map((order) => { const listing = one(order.food_listings); return <article className="reservation-row" key={order.id}><div className="reservation-icon"><Wallet size={19}/></div><div className="reservation-main"><h3>{listing?.title ?? "Food offer"}</h3><p>{order.quantity} portion(s) · Reserved {dateLabel(order.reserved_at)}</p><small>Order {order.id.slice(0,8).toUpperCase()} · Expires {dateLabel(order.expires_at)}</small></div><div className="reservation-action"><span className={"status-pill status-"+order.status}>{order.status}</span>{(order.status === "reserved" || order.status === "confirmed") && <div className="code-confirm"><input aria-label="Consumer collection code" value={collectionCodes[order.id] ?? ""} onChange={(e) => setCollectionCodes({ ...collectionCodes, [order.id]: e.target.value.toUpperCase() })} placeholder="Collection code"/><button className="nl-button nl-primary" disabled={busy} onClick={() => void confirmCollection(order)}><CheckCircle2 size={14}/> Confirm</button></div>}</div></article>; })}</div> : <div className="workspace-empty"><Clock3 size={24}/><h3>No reservations yet</h3><p>When a Consumer reserves one of your offers, the order and collection confirmation will appear here.</p></div>}
        </section>
      </> : role === "consumer" ? <>
        <div className="workspace-heading"><div><p className="workspace-kicker">CONSUMER SPACE</p><h1>Your food loop.</h1><p>Keep track of your reservations, collection codes and completed pickups.</p></div><Link className="nl-button nl-primary" href="/discover">Explore food <ArrowUpRight size={15}/></Link></div>
        {error && <p className="nl-alert nl-error" role="alert">{error}</p>}{notice && <p className="nl-alert nl-success" role="status">{notice}</p>}
        <div className="workspace-stats"><article><span>Reservations</span><strong>{consumerReservations.length}</strong><small>Your complete order history</small></article><article><span>Awaiting collection</span><strong>{consumerReservations.filter((item) => item.status === "reserved" || item.status === "confirmed").length}</strong><small>Keep your collection code ready</small></article><article><span>Collected</span><strong>{consumerReservations.filter((item) => item.status === "collected").length}</strong><small>Completed food collections</small></article></div>
        <section className="workspace-panel"><div className="panel-heading"><div><p className="workspace-kicker">YOUR ORDERS</p><h2>Reservations & collections</h2></div><button className="workspace-text-button" onClick={() => void load()}><RefreshCw size={14}/> Refresh</button></div>
          {consumerReservations.length ? <div className="workspace-list">{consumerReservations.map((order) => { const listing = one(order.food_listings); const partner = one(listing?.businesses ?? null); const review = reviewDrafts[order.id] ?? { rating: "5", body: "" }; return <article className="consumer-order" key={order.id}><div className="offer-thumb"><Utensils size={21}/></div><div className="consumer-order-main"><div className="offer-title-row"><h3>{listing?.title ?? "Food offer"}</h3><span className={"status-pill status-"+order.status}>{order.status}</span></div><p>{partner?.name ?? "Food Partner"} · {order.quantity} {listing?.unit ?? "portion"}(s)</p><small>{partner?.address ?? "Collection address shown by the Food Partner"}</small>{order.status === "reserved" || order.status === "confirmed" ? <div className="collection-code"><span>YOUR COLLECTION CODE</span><strong>{order.reservation_code}</strong><small>Show this code to the Food Partner when collecting.</small></div> : null}{order.status === "collected" && !reviewedIds.includes(order.id) ? <div className="review-box"><strong>How was your collection?</strong><div className="listing-form-grid"><label>Rating<select value={review.rating} onChange={(e) => setReviewDrafts({ ...reviewDrafts, [order.id]: { ...review, rating: e.target.value } })}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label><label>Feedback<input value={review.body} maxLength={2000} onChange={(e) => setReviewDrafts({ ...reviewDrafts, [order.id]: { ...review, body: e.target.value } })} placeholder="Share a helpful note (optional)"/></label></div><button className="nl-button nl-primary" disabled={busy} onClick={() => void submitReview(order)}>Submit review</button></div> : null}{order.status === "collected" && reviewedIds.includes(order.id) ? <p className="reviewed-note"><CheckCircle2 size={14}/> You reviewed this collection. Thank you.</p> : null}</div>{(order.status === "reserved" || order.status === "confirmed") && <button className="workspace-text-button cancel-order" disabled={busy} onClick={() => void cancelReservation(order.id)}>Cancel reservation</button>}</article>; })}</div> : <div className="workspace-empty"><Store size={25}/><h3>Your next good find is waiting.</h3><p>Browse live surplus-food offers from participating local businesses. Reserve a portion and collect it during the stated window.</p><Link className="nl-button nl-primary" href="/discover">Discover available food</Link></div>}
        </section>
        <section className="workspace-panel"><div className="panel-heading"><div><p className="workspace-kicker">YOUR SHORTLIST</p><h2>Saved food offers</h2></div><span className="panel-count">{favorites.length} saved</span></div>
          {favorites.length ? <div className="workspace-list">{favorites.map((favorite) => { const item = one(favorite.food_listings); return <article className="workspace-list-item" key={favorite.id}><div className="offer-thumb">{item?.image_urls?.[0] ? <Image src={item.image_urls[0]} alt="" width={108} height={108} unoptimized/> : <Utensils size={21}/>}</div><div className="offer-main"><h3>{item?.title ?? "Saved offer"}</h3><p>{item ? money(Number(item.offer_price)) + " · " + item.quantity_available + " " + item.unit + "(s) left" : "This offer is no longer publicly available."}</p></div><div className="offer-actions">{item && <Link className="workspace-text-button" href={"/listing/" + item.id}>View offer <ArrowUpRight size={13}/></Link>}<button className="workspace-text-button" disabled={busy} onClick={() => void removeFavorite(favorite.id)}>Remove</button></div></article>; })}</div> : <div className="workspace-empty"><Leaf size={24}/><h3>Keep good finds close.</h3><p>Save offers from their detail pages and they will be collected here for easy access.</p><Link className="nl-button nl-quiet" href="/discover">Find food to save</Link></div>}
        </section>
      </> : <div className="workspace-state"><h2>Preparing your account…</h2></div>}
      <footer className="workspace-footer"><span>Good food. Better prices. Less waste.</span><span>Food details and collection windows are provided by participating businesses.</span></footer>
    </div>
  </main>;
}
function localDateTimeFromIso(value: string) {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
