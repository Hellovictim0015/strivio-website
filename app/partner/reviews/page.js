"use client";

import { useEffect, useState } from "react";
import { Stars } from "@/components/Reviews";

export default function PartnerReviews() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch("/api/partner/reviews", { cache: "no-store" }).then((r) => r.json()).then(setData);
  }, []);

  if (!data) return <p className="text-[#0B1F33]/50">Loading…</p>;

  return (
    <div>
      <h1 className="text-[#0B1F33] font-black text-2xl mb-1">Ratings &amp; Reviews</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-6">What customers say about your gym and about you as the owner.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        {[["Your gym", data.gymAvg, data.gymCount], ["You (owner)", data.ownerAvg, data.ownerCount]].map(([label, avg, count]) => (
          <div key={label} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
            <p className="text-[#0B1F33]/50 text-xs font-semibold uppercase">{label}</p>
            <p className="text-[#0B1F33] font-black text-3xl">{avg ?? "–"} <Stars value={avg} /></p>
            <p className="text-[#0B1F33]/40 text-xs">{count} review(s)</p>
          </div>
        ))}
      </div>

      {data.reviews.length === 0 && <div className="bg-white rounded-2xl p-10 text-center border border-gray-100 text-[#0B1F33]/50">No reviews yet.</div>}
      <div className="space-y-3">
        {data.reviews.map((r) => (
          <div key={r.id} className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[#0B1F33] font-semibold text-sm">{r.user_name} <span className="text-[#0B1F33]/40 font-normal">· {r.listing_name}</span></span>
              <span className="flex items-center gap-2"><span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{r.target === "gym" ? "Gym" : "Owner"}</span><Stars value={r.rating} size="text-sm" /></span>
            </div>
            {r.comment && <p className="text-[#0B1F33]/60 text-sm mt-1">{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
