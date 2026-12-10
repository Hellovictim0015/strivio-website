"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const PERIOD_LABELS = { day: "/day", month: "/month", quarter: "/quarter", half_year: "/6 months", year: "/year" };
const PERIOD_NAMES = { day: "1 Day", month: "1 Month", quarter: "3 Months", half_year: "6 Months", year: "1 Year" };

function money(n) {
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function PricingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState([]);
  const [promotion, setPromotion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [membership, setMembership] = useState(null);

  // Checkout popup state
  const [selected, setSelected] = useState(null);
  const [codeInput, setCodeInput] = useState("");
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [popupError, setPopupError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetch("/api/membership-plans", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setPlans(d.plans || []);
        setPromotion(d.promotion || null);
      })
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

  async function fetchQuote(plan, code) {
    setQuoting(true);
    try {
      const res = await fetch("/api/memberships/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Could not get price");
        return null;
      }
      setQuote(data.quote);
      return data.quote;
    } catch {
      setPopupError("Network error. Please try again.");
      return null;
    } finally {
      setQuoting(false);
    }
  }

  function openCheckout(plan) {
    if (!user) {
      router.push("/user/login?next=/pricing");
      return;
    }
    setSelected(plan);
    setCodeInput("");
    setQuote(null);
    setPopupError("");
    fetchQuote(plan, "");
  }

  function closeCheckout() {
    if (paying) return;
    setSelected(null);
    setQuote(null);
  }

  async function applyCode() {
    setPopupError("");
    if (!codeInput.trim()) return;
    await fetchQuote(selected, codeInput.trim());
  }

  async function confirmPurchase() {
    setPopupError("");
    setPaying(true);
    try {
      const res = await fetch("/api/memberships/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selected.id, code: quote?.code?.code || "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Could not complete purchase");
        return;
      }
      setMembership(data.membership);
      setSelected(null);
      setQuote(null);
      setSuccess({ membership: data.membership, queued: data.queued });
    } catch {
      setPopupError("Network error. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7F3]">
      <header className="bg-[#0B1F33] px-4 sm:px-6 py-4 flex items-center justify-between">
        <button onClick={() => router.push("/")} className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#83C52B] rounded-lg flex items-center justify-center">
            <span className="text-[#0B1F33] font-black text-sm">S</span>
          </div>
          <span className="text-white font-black text-xl tracking-wide">STRIVEO</span>
        </button>
        {user ? (
          <button onClick={() => router.push("/user")} className="bg-[#83C52B] text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-[#74b024] transition-colors">
            Go to App
          </button>
        ) : (
          <button onClick={() => router.push("/user/login?next=/pricing")} className="bg-[#83C52B] text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-[#74b024] transition-colors">
            Login
          </button>
        )}
      </header>

      {promotion && (
        <div className="bg-gradient-to-r from-[#83C52B] to-[#5fa01c] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-4 text-center">
            <span className="font-black text-lg">🎉 {promotion.title}</span>
            <span className="bg-white text-[#0B1F33] font-black text-xs px-3 py-1 rounded-full">{Number(promotion.discount_percent)}% OFF</span>
            {promotion.subtitle && <span className="text-sm text-white/90">{promotion.subtitle}</span>}
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center">
        <p className="text-[#83C52B] font-semibold tracking-[0.2em] text-sm mb-3 uppercase">One Membership, Every Gym</p>
        <h1 className="text-[#0B1F33] font-black text-3xl sm:text-4xl mb-4">Simple, Universal Pricing</h1>
        <p className="text-[#0B1F33]/50 text-base sm:text-lg max-w-xl mx-auto mb-10">
          Get a Striveo membership once, then book and check in at ANY approved gym on the platform — no per-gym payment.
        </p>

        {membership && (
          <div className="bg-[#EAF5D9] rounded-2xl px-6 py-4 max-w-md mx-auto mb-10 text-left flex items-center justify-between gap-3">
            <div>
              <p className="text-[#0B1F33] font-bold text-sm">You have an active {membership.plan_name} membership</p>
              <p className="text-[#0B1F33]/50 text-xs">Valid until {membership.expires_at}. A new plan you buy starts after it ends.</p>
            </div>
            <button onClick={() => router.push("/user/membership")} className="text-[#83C52B] text-xs font-bold hover:underline flex-shrink-0">View →</button>
          </div>
        )}

        {!loading && plans.length === 0 && (
          <p className="text-[#0B1F33]/40">No membership plans are available right now. Please check back soon.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
          {plans.map((p) => {
            const discounted = Number(p.final_price) < Number(p.price);
            const popular = p.period === "half_year";
            return (
              <div key={p.id} className={`bg-white rounded-2xl p-6 text-left border-2 flex flex-col ${popular ? "border-[#83C52B] shadow-lg" : "border-gray-100"}`}>
                {popular && <span className="bg-[#83C52B] text-white text-[9px] font-black px-3 py-1 rounded-full mb-3 inline-block self-start">BEST VALUE</span>}
                <p className="text-[#0B1F33] font-bold text-lg mb-1">{p.name}</p>
                <p className="text-[#0B1F33]/40 text-xs mb-2">{PERIOD_NAMES[p.period]}</p>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-[#0B1F33] font-black text-3xl">{money(p.final_price)}</span>
                  {discounted && <span className="text-[#0B1F33]/30 line-through text-sm">{money(p.price)}</span>}
                </div>
                <span className="text-[#0B1F33]/50 text-sm">{PERIOD_LABELS[p.period]}</span>
                <p className="text-[#83C52B] font-bold text-sm mt-2 mb-4">≈ {money(p.per_day)} per day</p>
                {p.description && <p className="text-[#0B1F33]/50 text-sm mb-5">{p.description}</p>}
                <button
                  onClick={() => openCheckout(p)}
                  className="mt-auto w-full bg-[#83C52B] text-white font-bold rounded-xl py-3 text-sm hover:bg-[#74b024] transition-colors"
                >
                  Get This Plan
                </button>
              </div>
            );
          })}
        </div>

        {/* QR code of this subscription page */}
        <div className="mt-14 bg-white rounded-2xl p-6 sm:p-8 max-w-xl mx-auto border border-gray-100 flex flex-col sm:flex-row items-center gap-6 text-left">
          <img src="/api/qr/subscribe" alt="QR code for the Striveo subscription page" width={144} height={144} className="w-36 h-36 rounded-xl border border-gray-100" />
          <div>
            <p className="text-[#0B1F33] font-black text-lg mb-1">Scan to subscribe</p>
            <p className="text-[#0B1F33]/50 text-sm mb-3">Scan this QR code with your phone camera to open this page and pick a membership plan.</p>
            <a href="/api/qr/subscribe" download="striveo-subscription-qr.png" className="text-[#83C52B] text-sm font-bold hover:underline">Download QR</a>
          </div>
        </div>
      </div>

      {/* Checkout popup */}
      {selected && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={closeCheckout}>
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-[#83C52B] text-xs font-bold uppercase tracking-wider">Confirm membership</p>
                <h2 className="text-[#0B1F33] font-black text-xl mt-0.5">{selected.name}</h2>
                <p className="text-[#0B1F33]/40 text-xs">{PERIOD_NAMES[selected.period]} · works at every approved gym</p>
              </div>
              <button onClick={closeCheckout} className="text-[#0B1F33]/40 hover:text-[#0B1F33] text-xl leading-none p-1" aria-label="Close">✕</button>
            </div>

            <div className="bg-[#F5F7F3] rounded-2xl p-4 space-y-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-[#0B1F33]/60">Plan price</span>
                <span className="text-[#0B1F33] font-semibold">{money(selected.price)}</span>
              </div>
              {quote?.promotion && (
                <div className="flex justify-between text-[#83C52B]">
                  <span>{quote.promotion.title} ({quote.promotion.percent}% off)</span>
                  <span className="font-semibold">− {money(quote.promotion.amount)}</span>
                </div>
              )}
              {quote?.code && (
                <div className="flex justify-between text-[#83C52B]">
                  <span>{quote.code.kind === "referral" ? "Referral" : "Coupon"} {quote.code.code} ({quote.code.label})</span>
                  <span className="font-semibold">− {money(quote.code.amount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-200 pt-2">
                <span className="text-[#0B1F33] font-bold">You pay</span>
                <span className="text-[#0B1F33] font-black text-lg">{quoting && !quote ? "…" : money(quote ? quote.finalPrice : selected.final_price)}</span>
              </div>
            </div>

            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Coupon or referral code</label>
            <div className="flex gap-2 mb-1">
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="flex-1 px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33] uppercase"
              />
              <button onClick={applyCode} disabled={quoting || !codeInput.trim()} className="bg-[#0B1F33] text-white font-bold px-4 rounded-xl text-sm disabled:opacity-50">
                Apply
              </button>
            </div>
            {quote?.codeError && <p className="text-red-500 text-xs font-semibold mb-1">{quote.codeError}</p>}
            {quote?.code && <p className="text-[#83C52B] text-xs font-semibold mb-1">Code applied ✓</p>}

            {membership && (
              <p className="text-[#0B1F33]/50 text-xs mt-3">You already have a plan until {membership.expires_at} — this one will start right after it ends.</p>
            )}
            {popupError && <p className="text-red-500 text-xs font-semibold mt-3">{popupError}</p>}

            <button
              onClick={confirmPurchase}
              disabled={paying || quoting || !!quote?.codeError}
              className="w-full mt-5 bg-[#83C52B] text-white font-bold rounded-xl py-3.5 hover:bg-[#74b024] transition-colors disabled:opacity-60"
            >
              {paying ? "Processing…" : `Confirm & Pay ${money(quote ? quote.finalPrice : selected.final_price)}`}
            </button>
          </div>
        </div>
      )}

      {/* Success popup */}
      {success && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-8 text-center">
            <div className="w-16 h-16 bg-[#EAF5D9] rounded-full flex items-center justify-center text-3xl mx-auto mb-4">✅</div>
            <h2 className="text-[#0B1F33] font-black text-xl mb-1">Membership {success.queued ? "scheduled" : "activated"}!</h2>
            <p className="text-[#0B1F33]/60 text-sm mb-1">{success.membership.plan_name}</p>
            <p className="text-[#0B1F33]/40 text-xs mb-5">
              {success.queued ? `Starts ${success.membership.starts_at}` : `Valid until ${success.membership.expires_at}`} · {success.membership.membership_code}
            </p>
            <button onClick={() => router.push("/user/membership")} className="w-full bg-[#83C52B] text-white font-bold rounded-xl py-3 mb-2">View my membership</button>
            <button onClick={() => setSuccess(null)} className="w-full text-[#0B1F33]/50 text-sm font-semibold py-2">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
