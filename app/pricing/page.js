"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const PERIOD_LABELS = { day: "/day", month: "/month", quarter: "/quarter", year: "/year" };

export default function PricingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [membership, setMembership] = useState(null);
  const [subscribing, setSubscribing] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/membership-plans", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setPlans(d.plans || []))
      .finally(() => setLoading(false));

    fetch("/api/auth/user/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setUser(d.user);
          fetch("/api/memberships/me", { cache: "no-store" })
            .then((r) => r.json())
            .then((m) => setMembership(m.membership));
        }
      });
  }, []);

  async function subscribe(planId) {
    if (!user) {
      router.push("/user/login");
      return;
    }
    setSubscribing(planId);
    setMessage("");
    try {
      const res = await fetch("/api/memberships/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Could not subscribe");
        return;
      }
      setMembership(data.membership);
      router.push("/user/membership");
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setSubscribing(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7F3]">
      <header className="bg-[#0B1F33] px-6 py-4 flex items-center justify-between">
        <button onClick={() => router.push('/')} className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#83C52B] rounded-lg flex items-center justify-center">
            <span className="text-[#0B1F33] font-black text-sm">S</span>
          </div>
          <span className="text-white font-black text-xl tracking-wide">STRIVIO</span>
        </button>
        {user ? (
          <button onClick={() => router.push('/user')} className="bg-[#83C52B] text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-[#74b024] transition-colors">
            Go to App
          </button>
        ) : (
          <button onClick={() => router.push('/user/login')} className="bg-[#83C52B] text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-[#74b024] transition-colors">
            Login
          </button>
        )}
      </header>

      <div className="max-w-6xl mx-auto px-6 py-14 text-center">
        <p className="text-[#83C52B] font-semibold tracking-[0.2em] text-sm mb-3 uppercase">One Membership, Every Gym</p>
        <h1 className="text-[#0B1F33] font-black text-4xl mb-4">Simple, Universal Pricing</h1>
        <p className="text-[#0B1F33]/50 text-lg max-w-xl mx-auto mb-12">
          Get a Strivio membership once, then book and check in at ANY approved gym on the platform — no per-gym payment.
        </p>

        {membership && (
          <div className="bg-[#EAF5D9] rounded-2xl px-6 py-4 max-w-md mx-auto mb-10 text-left flex items-center justify-between">
            <div>
              <p className="text-[#0B1F33] font-bold text-sm">You have an active {membership.plan_name} membership</p>
              <p className="text-[#0B1F33]/50 text-xs">Valid until {membership.expires_at}</p>
            </div>
            <button onClick={() => router.push('/user/membership')} className="text-[#83C52B] text-xs font-bold hover:underline flex-shrink-0">View →</button>
          </div>
        )}

        {message && <p className="text-red-500 text-sm font-semibold mb-6">{message}</p>}

        {!loading && plans.length === 0 && (
          <p className="text-[#0B1F33]/40">No membership plans are available right now. Please check back soon.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((p, i) => (
            <div key={p.id} className={`bg-white rounded-2xl p-6 text-left border-2 ${i === 1 ? 'border-[#83C52B] shadow-lg' : 'border-gray-100'}`}>
              {i === 1 && <span className="bg-[#83C52B] text-white text-[9px] font-black px-3 py-1 rounded-full mb-3 inline-block">MOST POPULAR</span>}
              <p className="text-[#0B1F33] font-bold text-lg mb-1">{p.name}</p>
              <div className="flex items-baseline gap-1 mb-4">
                <span className="text-[#0B1F33] font-black text-3xl">₹{Number(p.price).toLocaleString()}</span>
                <span className="text-[#0B1F33]/50 text-sm">{PERIOD_LABELS[p.period]}</span>
              </div>
              {p.description && <p className="text-[#0B1F33]/50 text-sm mb-5">{p.description}</p>}
              <button
                onClick={() => subscribe(p.id)}
                disabled={subscribing === p.id}
                className="w-full bg-[#83C52B] text-white font-bold rounded-xl py-3 text-sm hover:bg-[#74b024] transition-colors disabled:opacity-60"
              >
                {subscribing === p.id ? "Getting Started…" : "Get This Plan"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
