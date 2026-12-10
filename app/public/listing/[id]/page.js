"use client";

import Reviews from "@/components/Reviews";

import { formatTime12 } from "@/lib/time";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";

const FALLBACK_IMG = "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&h=500&fit=crop&auto=format";

export default function PublicListingPage() {
  const router = useRouter();
  const params = useParams();
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/listings/${params.id}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((d) => setListing(d.listing))
      .catch(() => setError("This listing is not available."))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return <div className="min-h-screen bg-[#F5F7F3] flex items-center justify-center text-[#0B1F33]/50">Loading…</div>;
  }

  if (error || !listing) {
    return (
      <div className="min-h-screen bg-[#F5F7F3] flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-[#0B1F33]/50 mb-4">{error || "Listing not found."}</p>
          <button onClick={() => router.push('/')} className="text-[#83C52B] font-semibold">← Back to STRIVEO</button>
        </div>
      </div>
    );
  }

  const images = listing.images?.length ? listing.images : [FALLBACK_IMG];
  const services = listing.services ? listing.services.split(/\n|,/).map((s) => s.trim()).filter(Boolean) : [];

  return (
    <div className="min-h-screen bg-[#F5F7F3]">
      <header className="bg-[#0B1F33] px-6 py-4 flex items-center justify-between">
        <button onClick={() => router.push('/')} className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#83C52B] rounded-lg flex items-center justify-center">
            <span className="text-[#0B1F33] font-black text-sm">S</span>
          </div>
          <span className="text-white font-black text-xl tracking-wide">STRIVEO</span>
        </button>
        <button onClick={() => router.push('/user/login')} className="bg-[#83C52B] text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-[#74b024] transition-colors">
          Login to Book
        </button>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="rounded-2xl overflow-hidden h-64 mb-6">
          <img src={images[0]} alt={listing.name} className="w-full h-full object-cover" />
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <h1 className="text-[#0B1F33] font-black text-2xl">{listing.name}</h1>
            <span className="bg-[#EAF5D9] text-[#83C52B] text-xs font-bold px-3 py-1 rounded-full">{listing.category_name}</span>
          </div>
          <p className="text-[#0B1F33]/50 text-sm mb-4">{[listing.address, listing.city].filter(Boolean).join(", ") || "Address not provided"}</p>

          <p className="text-[#0B1F33]/70 leading-relaxed mb-6">{listing.description || "No description provided."}</p>

          {services.length > 0 && (
            <div className="mb-6">
              <h3 className="text-[#0B1F33] font-bold text-sm mb-3">Services</h3>
              <div className="grid grid-cols-2 gap-2">
                {services.map((s) => (
                  <div key={s} className="flex items-center gap-2 bg-[#F5F7F3] rounded-xl px-3 py-2">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#83C52B" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                    <span className="text-[#0B1F33] text-xs font-medium">{s}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
            {listing.phone && <div><p className="text-[#0B1F33]/40 text-xs font-semibold uppercase">Phone</p><p className="text-[#0B1F33] font-bold mt-1">{listing.phone}</p></div>}
            {(listing.opening_time || listing.closing_time) && (
              <div><p className="text-[#0B1F33]/40 text-xs font-semibold uppercase">Hours</p><p className="text-[#0B1F33] font-bold mt-1">{listing.opening_time ? formatTime12(listing.opening_time) : "—"} – {listing.closing_time ? formatTime12(listing.closing_time) : "—"}</p></div>
            )}
          </div>

          {listing.occupancy?.totalCapacity != null && (
            <div className="mb-6 bg-[#F5F7F3] rounded-xl px-4 py-3 flex items-center justify-between">
              <span className="text-[#0B1F33]/60 text-sm font-semibold">Today&apos;s Occupancy</span>
              <span className={`text-sm font-bold ${listing.occupancy.isFull ? 'text-red-400' : 'text-[#83C52B]'}`}>
                {listing.occupancy.occupied} / {listing.occupancy.totalCapacity}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between bg-[#0B1F33] rounded-2xl px-6 py-4">
            <div>
              <p className="text-white/50 text-xs">Access</p>
              <p className="text-white font-black text-xl">Included with any Striveo membership</p>
            </div>
            <button onClick={() => router.push('/user/login')} className="bg-[#83C52B] text-white font-bold px-6 py-3 rounded-xl hover:bg-[#74b024] transition-colors flex-shrink-0">
              Login to Book
            </button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pb-10"><Reviews listingId={listing.id} readOnly /></div>
    </div>
  );
}
