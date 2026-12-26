"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Leaf, Store, UserRound } from "lucide-react";

function AuthContent() {
  const params = useSearchParams();
  const router = useRouter();
  const [role, setRole] = useState<"consumer" | "vendor">(params.get("role") === "vendor" ? "vendor" : "consumer");
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(() => {
    const reason = params.get("error");
    if (reason === "configuration") return "Authentication is not configured yet. Please contact the Nourish Loop team.";
    if (reason === "confirmation") return "Your email confirmation link could not be verified. Please request a fresh confirmation email and try again.";
    if (reason === "profile") return "Your account is confirmed, but we could not load your account profile. Please sign in again or contact support.";
    return "";
  });

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice(""); setError("");
    const supabase = createClient();
    if (!supabase) { setError("Authentication is not configured yet. Add the Supabase project URL and publishable key to the deployment environment."); setBusy(false); return; }
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim(), role }, emailRedirectTo: `${window.location.origin}/auth/callback` }
        });
        if (authError) throw authError;
        if (!data.session) { setNotice("Check your email to confirm your account. Once confirmed, sign in to continue."); return; }
        router.push(role === "vendor" ? "/onboarding/food-partner" : "/discover");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const { data: userData } = await supabase.auth.getUser();
        const { data: profile } = await supabase.from("profiles").select("role").eq("id", userData.user?.id).maybeSingle();
        router.push(profile?.role === "vendor" ? "/onboarding/food-partner" : "/discover");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return <main className="auth-shell"><Link href="/" className="auth-back"><ArrowLeft size={16}/> Back to Nourish Loop</Link><section className="auth-card">
    <Link href="/" className="brand"><span className="mark"><Leaf size={19}/></span><span>Nourish<span style={{color:"#68b95f"}}>Loop</span></span></Link>
    <p className="kicker" style={{marginTop:30}}>WELCOME TO A BETTER FOOD LOOP</p><h1 className="display">{mode === "signup" ? "Join the loop." : "Good to see you."}</h1>
    <p className="auth-sub">{mode === "signup" ? "Choose how you want to take part. You can always explore before you commit." : "Sign in to pick up where you left off."}</p>
    {mode === "signup" && <div className="role-pick"><button type="button" className={role==="consumer"?"chosen":""} onClick={()=>setRole("consumer")}><UserRound/><b>I&apos;m here for food</b><small>Discover, reserve and collect.</small></button><button type="button" className={role==="vendor"?"chosen":""} onClick={()=>setRole("vendor")}><Store/><b>I&apos;m a Food Partner</b><small>List food from my business.</small></button></div>}
    <form onSubmit={submit} className="auth-form">
      {mode === "signup" && <label>Your name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="How should we call you?"/></label>}
      <label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label>Password<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
      {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
      <button className="btn primary" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create my account" : "Sign in"}</button>
    </form>
    <p className="auth-switch">{mode === "signup" ? "Already part of the loop?" : "New to Nourish Loop?"} <button onClick={()=>{setMode(mode==="signup"?"signin":"signup");setError("");setNotice("");}}>{mode==="signup"?"Sign in":"Create an account"}</button></p>
    <small className="auth-legal">By continuing, you agree to use Nourish Loop responsibly. Food details and collection availability are supplied by each participating business.</small>
  </section></main>;
}

export default function AuthPage() { return <Suspense fallback={<main className="auth-shell"><section className="auth-card">Loading secure sign-in…</section></main>}><AuthContent/></Suspense>; }
