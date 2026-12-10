"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function UserMembershipPage() {
  const router = useRouter();
  const [membership, setMembership] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/memberships/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setMembership(d.membership);
        setHistory(d.history || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="max-w-lg mx-auto px-4 sm:px-8 py-16 text-center text-[#0B1F33]/50">Loading…</div>;

  if (!membership) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-8 py-16 text-center">
        <span className="text-5xl mb-4 block">🎫</span>
        <h1 className="text-[#0B1F33] font-black text-2xl mb-2">No Active Membership</h1>
        <p className="text-[#0B1F33]/50 mb-6">Get a membership to book and check in at any gym on Striveo.</p>
        <button onClick={() => router.push("/pricing")} className="bg-[#83C52B] text-white font-bold rounded-xl px-6 py-3 hover:bg-[#74b024] transition-colors">
          View Membership Plans →
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-8 py-12">
      <h1 className="text-[#0B1F33] font-black text-3xl mb-2">My Membership</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-8">Show this QR code at any gym to check in — no separate booking needed for walk-ins.</p>

      <div className="bg-[#071525] rounded-3xl overflow-hidden shadow-2xl">
        <div className="px-4 sm:px-8 py-6 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#83C52B] text-xs font-semibold uppercase tracking-wider">Striveo Membership</p>
              <p className="text-white font-black text-xl mt-0.5">{membership.plan_name}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-[#83C52B] rounded-full animate-pulse"></div>
              <span className="text-[#83C52B] text-xs font-semibold">Active</span>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-8 py-8 flex flex-col items-center">
          <div className="bg-white rounded-2xl p-6 mb-6 shadow-inner">
            <img src="/api/memberships/me/qr" alt="Membership QR code" width={224} height={224} className="w-56 h-56" />
          </div>

          <span className="bg-[#83C52B] text-[#071525] font-black text-xl px-4 sm:px-8 py-2.5 rounded-full tracking-widest mb-6">{membership.membership_code}</span>

          <div className="w-full grid grid-cols-2 gap-4 text-center">
            <div className="bg-white/5 rounded-xl p-3">
              <p className="text-white/40 text-[10px] font-semibold uppercase mb-1">Valid From</p>
              <p className="text-white font-bold text-sm">{membership.starts_at}</p>
            </div>
            <div className="bg-white/5 rounded-xl p-3">
              <p className="text-white/40 text-[10px] font-semibold uppercase mb-1">Expires</p>
              <p className="text-white font-bold text-sm">{membership.expires_at}</p>
            </div>
          </div>
        </div>

        <div className="px-8 pb-6">
          <div className="bg-[#83C52B]/10 border border-[#83C52B]/30 rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-2 h-2 bg-[#83C52B] rounded-full animate-pulse flex-shrink-0"></div>
            <span className="text-[#83C52B] text-sm font-semibold">Works at any approved gym on Striveo</span>
          </div>
        </div>
      </div>

      <button onClick={() => router.push('/pricing')} className="w-full mt-5 bg-white text-[#0B1F33] font-bold rounded-2xl py-3.5 border border-gray-100 hover:border-[#0B1F33]/20 transition-colors">
        View Other Plans
      </button>

      {history.length > 1 && (
        <div className="mt-8">
          <h2 className="text-[#0B1F33] font-bold text-lg mb-3">Membership History</h2>
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="bg-white rounded-xl px-4 py-3 flex items-center justify-between shadow-sm border border-gray-100">
                <div>
                  <p className="text-[#0B1F33] font-semibold text-sm">{h.plan_name}</p>
                  <p className="text-[#0B1F33]/40 text-xs">{h.starts_at} – {h.expires_at}</p>
                </div>
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${h.status === 'active' ? 'bg-[#EAF5D9] text-[#83C52B]' : 'bg-gray-100 text-gray-500'}`}>{h.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
