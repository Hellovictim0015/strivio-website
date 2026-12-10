"use client";

import { useEffect, useState } from "react";

const inputCls = "w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]";

// Admin: discount banner (shown + applied on the pricing page), coupon codes, and referral activity.
export default function AdminOffers() {
  const [promotions, setPromotions] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [refPercent, setRefPercent] = useState(10);
  const [promoForm, setPromoForm] = useState({ title: "", subtitle: "", discountPercent: "", startsAt: "", endsAt: "" });
  const [couponForm, setCouponForm] = useState({ code: "", description: "", discountType: "percent", discountValue: "", maxUses: "", expiresAt: "" });
  const [promoError, setPromoError] = useState("");
  const [couponError, setCouponError] = useState("");

  function load() {
    fetch("/api/admin/promotions", { cache: "no-store" }).then((r) => r.json()).then((d) => setPromotions(d.promotions || []));
    fetch("/api/admin/coupons", { cache: "no-store" }).then((r) => r.json()).then((d) => setCoupons(d.coupons || []));
    fetch("/api/admin/referrals", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      setReferrals(d.referrals || []);
      if (d.discountPercent) setRefPercent(d.discountPercent);
    });
  }

  useEffect(load, []);

  async function createPromo(e) {
    e.preventDefault();
    setPromoError("");
    const res = await fetch("/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(promoForm),
    });
    const data = await res.json();
    if (!res.ok) return setPromoError(data.error || "Could not save banner");
    setPromoForm({ title: "", subtitle: "", discountPercent: "", startsAt: "", endsAt: "" });
    load();
  }

  async function createCoupon(e) {
    e.preventDefault();
    setCouponError("");
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(couponForm),
    });
    const data = await res.json();
    if (!res.ok) return setCouponError(data.error || "Could not save coupon");
    setCouponForm({ code: "", description: "", discountType: "percent", discountValue: "", maxUses: "", expiresAt: "" });
    load();
  }

  async function toggle(kind, row) {
    await fetch(`/api/admin/${kind}/${row.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: row.status === "active" ? "inactive" : "active" }),
    });
    load();
  }

  async function remove(kind, row) {
    if (!confirm("Delete this permanently?")) return;
    await fetch(`/api/admin/${kind}/${row.id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-[#0B1F33] font-black text-2xl">Offers &amp; Coupons</h1>
        <p className="text-[#0B1F33]/50 text-sm mt-0.5">Discounts here change what users pay on the membership / pricing page</p>
      </div>

      {/* Discount banner */}
      <section>
        <h2 className="text-[#0B1F33] font-bold text-lg mb-1">Discount banner</h2>
        <p className="text-[#0B1F33]/50 text-xs mb-4">The highest active banner is shown at the top of the pricing page and its % is taken off every plan automatically.</p>
        <form onSubmit={createPromo} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Banner title</label>
            <input required value={promoForm.title} onChange={(e) => setPromoForm((f) => ({ ...f, title: e.target.value }))} placeholder="New Year Sale" className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Discount %</label>
            <input required type="number" min="1" max="90" step="0.5" value={promoForm.discountPercent} onChange={(e) => setPromoForm((f) => ({ ...f, discountPercent: e.target.value }))} className={inputCls} /></div>
          <div className="sm:col-span-2"><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Subtitle (optional)</label>
            <input value={promoForm.subtitle} onChange={(e) => setPromoForm((f) => ({ ...f, subtitle: e.target.value }))} placeholder="Limited time only" className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Starts (optional)</label>
            <input type="date" value={promoForm.startsAt} onChange={(e) => setPromoForm((f) => ({ ...f, startsAt: e.target.value }))} className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Ends (optional)</label>
            <input type="date" value={promoForm.endsAt} onChange={(e) => setPromoForm((f) => ({ ...f, endsAt: e.target.value }))} className={inputCls} /></div>
          {promoError && <p className="text-red-500 text-xs font-semibold sm:col-span-2">{promoError}</p>}
          <div className="sm:col-span-2"><button className="bg-[#83C52B] text-white font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-[#74b024]">Add banner</button></div>
        </form>
        <div className="space-y-2">
          {promotions.map((p) => (
            <div key={p.id} className="bg-white rounded-xl px-4 py-3 border border-gray-100 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[#0B1F33] font-bold text-sm">{p.title} — {Number(p.discount_percent)}% off</p>
                <p className="text-[#0B1F33]/40 text-xs">{p.starts_at || "now"} → {p.ends_at || "no end date"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.status === "active" ? "bg-[#EAF5D9] text-[#83C52B]" : "bg-gray-100 text-gray-500"}`}>{p.status}</span>
                <button onClick={() => toggle("promotions", p)} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#F5F7F3] text-[#0B1F33]">{p.status === "active" ? "Turn off" : "Turn on"}</button>
                <button onClick={() => remove("promotions", p)} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-50 text-red-400">Delete</button>
              </div>
            </div>
          ))}
          {promotions.length === 0 && <p className="text-[#0B1F33]/40 text-sm">No banners yet.</p>}
        </div>
      </section>

      {/* Coupons */}
      <section>
        <h2 className="text-[#0B1F33] font-bold text-lg mb-4">Coupon codes</h2>
        <form onSubmit={createCoupon} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Code</label>
            <input required value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="WELCOME20" className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Type</label>
            <select value={couponForm.discountType} onChange={(e) => setCouponForm((f) => ({ ...f, discountType: e.target.value }))} className={inputCls}>
              <option value="percent">Percent off</option><option value="flat">Flat ₹ off</option>
            </select></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Value ({couponForm.discountType === "percent" ? "%" : "₹"})</label>
            <input required type="number" min="1" step="0.5" value={couponForm.discountValue} onChange={(e) => setCouponForm((f) => ({ ...f, discountValue: e.target.value }))} className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Max uses (optional)</label>
            <input type="number" min="1" value={couponForm.maxUses} onChange={(e) => setCouponForm((f) => ({ ...f, maxUses: e.target.value }))} className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Expires (optional)</label>
            <input type="date" value={couponForm.expiresAt} onChange={(e) => setCouponForm((f) => ({ ...f, expiresAt: e.target.value }))} className={inputCls} /></div>
          <div><label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Note (optional)</label>
            <input value={couponForm.description} onChange={(e) => setCouponForm((f) => ({ ...f, description: e.target.value }))} className={inputCls} /></div>
          {couponError && <p className="text-red-500 text-xs font-semibold sm:col-span-2">{couponError}</p>}
          <div className="sm:col-span-2"><button className="bg-[#83C52B] text-white font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-[#74b024]">Add coupon</button></div>
        </form>
        <div className="space-y-2">
          {coupons.map((c) => (
            <div key={c.id} className="bg-white rounded-xl px-4 py-3 border border-gray-100 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-[#0B1F33] font-black text-sm tracking-wider">{c.code}
                  <span className="font-semibold text-[#83C52B] ml-2">{c.discount_type === "percent" ? `${Number(c.discount_value)}% off` : `₹${Number(c.discount_value)} off`}</span></p>
                <p className="text-[#0B1F33]/40 text-xs">Used {c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""} times{c.expires_at ? ` · expires ${c.expires_at}` : ""}{c.description ? ` · ${c.description}` : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${c.status === "active" ? "bg-[#EAF5D9] text-[#83C52B]" : "bg-gray-100 text-gray-500"}`}>{c.status}</span>
                <button onClick={() => toggle("coupons", c)} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#F5F7F3] text-[#0B1F33]">{c.status === "active" ? "Deactivate" : "Activate"}</button>
                <button onClick={() => remove("coupons", c)} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-50 text-red-400">Delete</button>
              </div>
            </div>
          ))}
          {coupons.length === 0 && <p className="text-[#0B1F33]/40 text-sm">No coupons yet.</p>}
        </div>
      </section>

      {/* Referrals */}
      <section>
        <h2 className="text-[#0B1F33] font-bold text-lg mb-1">Referrals</h2>
        <p className="text-[#0B1F33]/50 text-xs mb-4">Every user gets their own referral code (shown in their Profile). A friend who uses it on their first membership gets {refPercent}% off.</p>
        <div className="space-y-2">
          {referrals.map((r) => (
            <div key={r.id} className="bg-white rounded-xl px-4 py-3 border border-gray-100 text-sm flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[#0B1F33]"><b>{r.referred_email}</b> joined using <b>{r.referrer_email}</b>&apos;s code ({r.referral_code})</span>
              <span className="text-[#0B1F33]/40 text-xs">₹{Number(r.discount_amount).toLocaleString()} discount · {String(r.created_at).slice(0, 10)}</span>
            </div>
          ))}
          {referrals.length === 0 && <p className="text-[#0B1F33]/40 text-sm">No referrals yet.</p>}
        </div>
      </section>
    </div>
  );
}
