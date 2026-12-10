"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function Stars({ value, size = "text-base" }) {
  const full = Math.round(value || 0);
  return (
    <span className={`${size} text-[#f5a623] tracking-tight`} aria-label={`${value || 0} out of 5`}>
      {"★".repeat(full)}<span className="text-gray-300">{"★".repeat(5 - full)}</span>
    </span>
  );
}

function StarPicker({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} onClick={() => onChange(n)} className={`text-3xl leading-none ${n <= value ? "text-[#f5a623]" : "text-gray-300"}`} aria-label={`${n} star`}>★</button>
      ))}
    </div>
  );
}

// Ratings & reviews for a gym and its owner. Users who have booked can add one.
export default function Reviews({ listingId, readOnly = false }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("gym");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function load() {
    fetch(`/api/reviews?listingId=${listingId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setData);
  }

  useEffect(load, [listingId]);

  // Prefill the form with the user's existing review for the selected tab.
  useEffect(() => {
    const mine = data?.mine?.[tab];
    setRating(mine?.rating || 0);
    setComment(mine?.comment || "");
    setSaved(false);
  }, [data, tab]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!rating) return setError("Please choose a star rating");
    setSaving(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, target: tab, rating, comment }),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || "Could not save review");
      setSaved(true);
      load();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!data || data.error) return null;
  const section = data[tab];

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100">
      <h2 className="text-[#0B1F33] font-black text-xl mb-4">Ratings &amp; Reviews</h2>

      <div className="flex gap-2 mb-5">
        {[["gym", "The gym"], ["owner", "Gym owner"]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex-1 rounded-xl px-3 py-3 text-left border-2 transition-colors ${tab === key ? "border-[#83C52B] bg-[#EAF5D9]" : "border-gray-100"}`}>
            <p className="text-[#0B1F33] font-bold text-sm">{label}</p>
            <div className="flex items-center gap-2">
              <span className="text-[#0B1F33] font-black text-lg">{data[key].avg ?? "–"}</span>
              <Stars value={data[key].avg} size="text-sm" />
              <span className="text-[#0B1F33]/40 text-xs">({data[key].count})</span>
            </div>
          </button>
        ))}
      </div>

      {!readOnly && data.canReview && (
        <form onSubmit={submit} className="bg-[#F5F7F3] rounded-xl p-4 mb-5 space-y-3">
          <p className="text-[#0B1F33] font-bold text-sm">{data.mine?.[tab] ? "Update your review" : `Rate ${tab === "gym" ? "this gym" : "the owner"}`}</p>
          <StarPicker value={rating} onChange={setRating} />
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000} placeholder="Share your experience (optional)"
            className="w-full px-4 py-2.5 text-sm bg-white rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33] resize-none" />
          {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}
          {saved && <p className="text-[#83C52B] text-xs font-semibold">Thanks — your review is saved ✓</p>}
          <button disabled={saving} className="bg-[#83C52B] text-white font-bold px-5 py-2 rounded-xl text-sm hover:bg-[#74b024] disabled:opacity-60">{saving ? "Saving…" : "Submit review"}</button>
        </form>
      )}
      {!readOnly && data.loggedIn && !data.canReview && (
        <p className="text-[#0B1F33]/40 text-xs mb-4">Book this gym to leave a review.</p>
      )}
      {!readOnly && !data.loggedIn && (
        <button onClick={() => router.push("/user/login")} className="text-[#83C52B] text-xs font-bold mb-4">Log in to leave a review →</button>
      )}

      {section.reviews.length === 0 ? (
        <p className="text-[#0B1F33]/40 text-sm">No reviews yet.</p>
      ) : (
        <div className="space-y-3">
          {section.reviews.map((r) => (
            <div key={r.id} className="border-b border-gray-50 pb-3 last:border-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#0B1F33] font-semibold text-sm">{r.user_name}</span>
                <Stars value={r.rating} size="text-sm" />
              </div>
              {r.comment && <p className="text-[#0B1F33]/60 text-sm mt-1">{r.comment}</p>}
              <p className="text-[#0B1F33]/30 text-[11px] mt-1">{String(r.created_at).slice(0, 10)}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
