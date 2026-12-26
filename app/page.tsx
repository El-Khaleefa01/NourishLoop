"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Clock3, Heart, Leaf, MapPin, Menu, Search, ShieldCheck, ShoppingBag, Sparkles, Store, Utensils, X } from "lucide-react";

type FoodItem = {
  id: number; name: string; business: string; category: string; distance: string;
  pickup: string; price: string; oldPrice: string; discount: string; image: string; tag: string;
};

const foodItems: FoodItem[] = [
  { id: 1, name: "Garden harvest bowl", business: "The Green Table", category: "Meals", distance: "0.8 km", pickup: "Today · 4–6 PM", price: "₦2,400", oldPrice: "₦4,000", discount: "40% OFF", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85", tag: "FRESH TODAY" },
  { id: 2, name: "Golden butter croissants", business: "Sunday Bakehouse", category: "Bakery", distance: "1.2 km", pickup: "Today · 5–7 PM", price: "₦1,800", oldPrice: "₦3,000", discount: "40% OFF", image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=900&q=85", tag: "FEW LEFT" },
  { id: 3, name: "Harvest veggie pizza", business: "Olive & Thyme", category: "Meals", distance: "1.6 km", pickup: "Today · 6–8 PM", price: "₦3,500", oldPrice: "₦5,000", discount: "30% OFF", image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=85", tag: "POPULAR" }
];

const categories = ["All food", "Meals", "Bakery", "Produce"];

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [category, setCategory] = useState("All food");
  const [saved, setSaved] = useState<number[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const reduceMotion = useReducedMotion();

  const visibleItems = useMemo(
    () => category === "All food" ? foodItems : foodItems.filter((item) => item.category === category),
    [category]
  );

  function toggleSaved(id: number) {
    setSaved((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function submitWaitlist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    setMessage("Thanks for your interest. Early-access registration will open soon.");
    setEmail("");
  }

  function closeMenu() { setMenuOpen(false); }

  return (
    <main>
      <div className="announcement">GOOD FOOD DESERVES ANOTHER CHANCE&nbsp; · &nbsp;SAVE FOOD. SAVE MONEY. MAKE AN IMPACT.</div>
      <header className="header">
        <div className="wrap nav">
          <a className="brand" href="#home" aria-label="Nourish Loop home" onClick={closeMenu}>
            <span className="mark"><Leaf size={19} strokeWidth={2.6} /></span>
            <span>Nourish<span style={{ color: "#68b95f" }}>Loop</span></span>
          </a>
          <nav className={"navlinks" + (menuOpen ? " open" : "")} aria-label="Main navigation">
            <a href="#discover" onClick={closeMenu}>Discover food</a>
            <a href="#how" onClick={closeMenu}>How it works</a>
            <a href="#creators" onClick={closeMenu}>For food businesses</a>
            <a href="#impact" onClick={closeMenu}>Our impact</a>
          </nav>
          <div className="navright">
            <a className="btn quiet" href="#creators">List your food</a>
            <a className="btn primary" href="#discover">Explore nearby <ArrowUpRight size={14} /></a>
            <button className="toggle" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      <section className="hero" id="home">
        <div className="wrap hero-grid">
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
            <div className="eyebrow"><span className="dot" /> A smarter way to enjoy good food</div>
            <h1 className="display">Good food.<br /><em>Better prices.</em><br />Less waste.</h1>
            <p className="copy">Your neighbourhood has more good food to offer. Discover fresh meals, bakery treats and surplus food from local businesses — at prices that make everyone smile.</p>
            <div className="actions">
              <a className="btn primary" href="#discover">Find food near you <ArrowUpRight size={15} /></a>
              <a className="btn quiet" href="#how">See how it works <ArrowDownRight size={14} /></a>
            </div>
            <div className="note">
              <div className="avatars">
                <img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80" alt="" />
                <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80" alt="" />
                <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80" alt="" />
              </div>
              Built around local food businesses and everyday people.
            </div>
          </motion.div>
          <motion.div className="visual" initial={reduceMotion ? false : { opacity: 0, scale: .94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .9, delay: .12 }}>
            <div className="orb" />
            <motion.div className="foodhero" animate={reduceMotion ? {} : { y: [0, -8, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
              <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=90" alt="A colorful freshly prepared meal" />
            </motion.div>
            <motion.div className="float top" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .55 }}>
              <span className="pill"><Sparkles size={12} /> A little less waste</span>
              <strong>More value on every plate.</strong><small>Good food, kept in the loop.</small>
            </motion.div>
            <motion.div className="float bottom" animate={reduceMotion ? {} : { y: [0, 7, 0] }} transition={{ duration: 5, repeat: Infinity }}>
              <small>A nearby food find</small><strong>Fresh finds. Fair prices.</strong>
              <small><MapPin size={11} style={{ display: "inline", verticalAlign: "middle" }} /> Discover your neighbourhood</small>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <section className="trust"><div className="wrap trustrow">
        <span>A better loop for everyone</span>
        <div className="trustitem"><Leaf size={17} /> Less food waste</div>
        <div className="trustitem"><ShoppingBag size={17} /> Better everyday value</div>
        <div className="trustitem"><Store size={17} /> Stronger local businesses</div>
      </div></section>

      <section className="section discovery" id="discover">
        <div className="wrap">
          <div className="heading">
            <div><div className="kicker">The neighbourhood food loop</div><h2 className="section-title display">Good finds are <em>closer</em><br />than you think.</h2></div>
            <p className="desc">Explore food made available by nearby restaurants, cafés and bakeries. Find something you love, reserve it and collect it directly from the business.</p>
          </div>
          <div className="toolbar">
            <div className="chips" aria-label="Filter food by category">
              {categories.map((item) => <button key={item} className={"chip" + (category === item ? " active" : "")} onClick={() => setCategory(item)}>{item}</button>)}
            </div>
            <div className="switch" aria-label="Discovery view">
              <button className={view === "list" ? "active" : ""} onClick={() => setView("list")}><Search size={12} style={{ display: "inline", verticalAlign: "middle" }} /> List</button>
              <button className={view === "map" ? "active" : ""} onClick={() => setView("map")}><MapPin size={12} style={{ display: "inline", verticalAlign: "middle" }} /> Map</button>
            </div>
          </div>
          <AnimatePresence mode="wait">
            {view === "list" ? (
              <motion.div key={category} className="cards" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25 }}>
                {visibleItems.length ? visibleItems.map((item) => (
                  <article className="card" key={item.id}>
                    <div className="cardimg">
                      <img src={item.image} alt={item.name} loading="lazy" />
                      <span className="tag">{item.tag}</span>
                      <button className="heart" onClick={() => toggleSaved(item.id)} aria-label={saved.includes(item.id) ? "Remove saved item" : "Save food"} aria-pressed={saved.includes(item.id)}>
                        <Heart size={17} fill={saved.includes(item.id) ? "#e36b65" : "none"} color={saved.includes(item.id) ? "#e36b65" : "currentColor"} />
                      </button>
                    </div>
                    <div className="cardbody">
                      <div className="business"><span className="green-dot" /> {item.business} · {item.distance}</div>
                      <h3>{item.name}</h3>
                      <div className="details"><span><Clock3 size={11} style={{ display: "inline", verticalAlign: "middle" }} /> {item.pickup}</span><span>{item.category}</span></div>
                      <div className="pricerow"><div><span className="price">{item.price}</span><span className="old">{item.oldPrice}</span></div><span className="discount">{item.discount}</span></div>
                    </div>
                  </article>
                )) : <div style={{ gridColumn: "1 / -1", padding: 40, textAlign: "center", color: "#7c877e" }}>More {category.toLowerCase()} finds are coming soon.</div>}
              </motion.div>
            ) : (
              <motion.div key="map" className="map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="road" /><div className="road two" /><div className="road three" />
                <div className="pin one"><Store size={16} /></div><div className="pin two"><Utensils size={16} /></div><div className="pin three"><Store size={16} /></div><div className="pin four"><Leaf size={16} /></div>
                <div className="maplabel"><strong>Food worth finding.</strong><span>Illustrative map preview · Live Google Maps integration comes next</span></div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="center"><a className="btn quiet" href="#how">How reservations work <ArrowRight size={14} /></a></div>
        </div>
      </section>

      <section className="section" id="how"><div className="wrap">
        <div className="heading">
          <div><div className="kicker">Simple by design</div><h2 className="section-title display">A better way to <em>share</em><br />the food around us.</h2></div>
          <p className="desc">A simple loop that connects food businesses with people nearby. No complicated process. Just good food finding a good home.</p>
        </div>
        <div className="steps">
          <motion.article className="step" whileHover={{ y: -5 }}><div className="number">01</div><h3>Discover something good</h3><p>Browse nearby food offers, compare prices and check collection times before choosing what works for you.</p></motion.article>
          <motion.article className="step" whileHover={{ y: -5 }}><div className="number">02</div><h3>Reserve your portion</h3><p>Choose how much you need and reserve it. Your portion is accounted for through a secure reservation process.</p></motion.article>
          <motion.article className="step" whileHover={{ y: -5 }}><div className="number">03</div><h3>Collect. Enjoy. Repeat.</h3><p>Visit the business during its collection window, confirm your reservation and enjoy food that deserves to be enjoyed.</p></motion.article>
        </div>
      </div></section>

      <section className="section" id="creators" style={{ paddingTop: 12 }}><div className="wrap">
        <div className="creator">
          <div>
            <div className="kicker" style={{ color: "#d9f99d" }}>For restaurants, cafés & food makers</div>
            <h2 className="display">Your surplus food<br /><em style={{ color: "#d9f99d" }}>still has value.</em></h2>
            <p>Turn extra portions into an opportunity. Create your food-business profile, share available offers and connect with people around your location.</p>
            <a className="btn" href="#join" style={{ background: "#d9f99d", color: "#123d2b", marginTop: 12 }}>Become a food creator <ArrowUpRight size={14} /></a>
          </div>
          <div className="creatorlist">
            <div><Check size={17} /> Give good food another chance</div>
            <div><Check size={17} /> Reach customers in your neighbourhood</div>
            <div><Check size={17} /> Set your own portions and collection windows</div>
            <div><Check size={17} /> Build trust through customer feedback</div>
            <div><Check size={17} /> See the value of food successfully collected</div>
          </div>
        </div>
      </div></section>

      <section className="section impact" id="impact"><div className="wrap">
        <div className="heading">
          <div><div className="kicker">Impact that means something</div><h2 className="section-title display">Small actions.<br /><em>Real-world</em> difference.</h2></div>
          <p className="desc">We believe impact should be measured honestly. Nourish Loop will count food as rescued when a reservation is actually collected — not just when someone clicks a button.</p>
        </div>
        <div className="impactcards">
          <div className="impactcard"><Leaf size={25} /><span>Food given another chance</span></div>
          <div className="impactcard"><ShoppingBag size={25} /><span>More affordable food choices</span></div>
          <div className="impactcard"><ShieldCheck size={25} /><span>Verified collections, honest impact</span></div>
        </div>
      </div></section>

      <section className="cta" id="join"><div className="wrap">
        <div className="kicker">Be part of a better food system</div>
        <h2 className="display">Let's keep good food <em>in the loop.</em></h2>
        <p>We're preparing to bring Nourish Loop to local communities. Leave your email to register your interest in early access.</p>
        <form className="signup" onSubmit={submitWaitlist}>
          <label htmlFor="waitlist-email" className="sr-only">Email address</label>
          <input id="waitlist-email" type="email" required placeholder="Your email address" value={email} onChange={(event) => setEmail(event.target.value)} />
          <button className="btn primary" type="submit">Join the list <ArrowRight size={14} /></button>
        </form>
        {message && <p className="status" role="status">{message}</p>}
        <p style={{ fontSize: 9, marginTop: 13 }}>No spam. Just a note when we're ready.</p>
      </div></section>

      <footer className="footer"><div className="wrap">
        <div className="footertop">
          <div><a className="brand" href="#home"><span className="mark"><Leaf size={19} /></span><span>Nourish<span style={{ color: "#9ddd83" }}>Loop</span></span></a><p>A better loop between local food businesses, people and the food that deserves another chance.</p></div>
          <div className="footerlinks">
            <div><strong>Explore</strong><a href="#discover">Discover food</a><a href="#how">How it works</a><a href="#impact">Our impact</a></div>
            <div><strong>Join the loop</strong><a href="#creators">For food businesses</a><a href="#join">Early access</a><a href="mailto:hello@nourishloop.app">Contact</a></div>
          </div>
        </div>
        <div className="footerbottom"><span>© {new Date().getFullYear()} Nourish Loop. Made for a better food future.</span><span>Good food. Better prices. Less waste. <Leaf size={11} style={{ display: "inline", verticalAlign: "middle" }} /></span></div>
      </div></footer>
    </main>
  );
}