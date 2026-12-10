"use client";

import { useEffect, useState } from "react";

// One place for every pending approval: gym listings and events.
export default function AdminApprovals() {
  const [data, setData] = useState({ listings: [], events: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null); // `${kind}-${id}`
  const [reason, setReason] = useState("");
  const [tab, setTab] = useState("all");

  function load() {
    setLoading(true);
    fetch("/api/admin/approvals", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData({ listings: d.listings || [], events: d.events || [] }))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function act(kind, id, action) {
    const key = `${kind}-${id}`;
    setBusy(key);
    try {
      await fetch(`/api/admin/${kind}/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      setRejecting(null);
      setReason("");
      load();
    } finally {
      setBusy(null);
    }
  }

  const total = data.listings.length + data.events.length;

  function renderActions(kind, id) {
    const key = `${kind}-${id}`;
    if (rejecting === key) {
      return (
        <div className="flex flex-col gap-2 w-full sm:w-64">
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)"
            className="px-3 py-2 text-xs bg-[#F5F7F3] rounded-lg border border-transparent focus:outline-none text-[#0B1F33]" />
          <div className="flex gap-2">
            <button onClick={() => act(kind, id, "reject")} disabled={busy === key} className="flex-1 bg-red-500 text-white text-xs font-bold py-2 rounded-lg disabled:opacity-60">Confirm reject</button>
            <button onClick={() => { setRejecting(null); setReason(""); }} className="flex-1 bg-[#F5F7F3] text-[#0B1F33] text-xs font-bold py-2 rounded-lg">Cancel</button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex gap-2">
        <button onClick={() => act(kind, id, "approve")} disabled={busy === key} className="bg-[#83C52B] text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-[#74b024] disabled:opacity-60">Approve</button>
        <button onClick={() => setRejecting(key)} className="bg-red-50 text-red-400 text-xs font-bold px-4 py-2 rounded-lg hover:bg-red-100">Reject</button>
      </div>
    );
  }

  const showListings = tab === "all" || tab === "listings";
  const showEvents = tab === "all" || tab === "events";

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[#0B1F33] font-black text-2xl">All Approvals</h1>
        <p className="text-[#0B1F33]/50 text-sm mt-0.5">{loading ? "Loading…" : `${total} item(s) waiting for your decision`}</p>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {[
          { id: "all", label: `All (${total})` },
          { id: "listings", label: `Gym listings (${data.listings.length})` },
          { id: "events", label: `Events (${data.events.length})` },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${tab === t.id ? "bg-[#83C52B] text-white" : "bg-white text-[#0B1F33] border border-gray-100"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {!loading && total === 0 && (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <p className="text-[#0B1F33]/50">Nothing pending — you&apos;re all caught up 🎉</p>
        </div>
      )}

      {showListings && data.listings.length > 0 && (
        <section className="mb-8">
          <h2 className="text-[#0B1F33] font-bold text-lg mb-3">Gym listings</h2>
          <div className="space-y-3">
            {data.listings.map((l) => (
              <div key={l.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center gap-4">
                <img src={l.images?.[0] || "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=200&h=140&fit=crop&auto=format"} alt="" className="w-full sm:w-24 h-32 sm:h-16 object-cover rounded-xl bg-gray-100" />
                <div className="flex-1 min-w-0">
                  <p className="text-[#0B1F33] font-bold text-sm">{l.name} <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF5D9] text-[#83C52B] ml-1">{l.category_name}</span></p>
                  <p className="text-[#0B1F33]/50 text-xs mt-0.5">{l.partner_name} · {l.partner_email}</p>
                  <p className="text-[#0B1F33]/40 text-xs mt-0.5">{[l.address, l.city].filter(Boolean).join(", ") || "—"}{l.total_capacity ? ` · capacity ${l.total_capacity}` : ""}</p>
                </div>
                {renderActions("listings", l.id)}
              </div>
            ))}
          </div>
        </section>
      )}

      {showEvents && data.events.length > 0 && (
        <section>
          <h2 className="text-[#0B1F33] font-bold text-lg mb-3">Events</h2>
          <div className="space-y-3">
            {data.events.map((e) => (
              <div key={e.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center gap-4">
                {e.image ? (
                  <img src={e.image} alt="" className="w-full sm:w-24 h-32 sm:h-16 object-cover rounded-xl bg-gray-100" />
                ) : (
                  <div className="w-full sm:w-24 h-16 rounded-xl bg-[#F5F7F3] flex items-center justify-center text-2xl">🎉</div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[#0B1F33] font-bold text-sm">{e.name} <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 ml-1">{e.creator_type}</span></p>
                  <p className="text-[#0B1F33]/50 text-xs mt-0.5">By {e.organizer_name || "—"}</p>
                  <p className="text-[#0B1F33]/40 text-xs mt-0.5">{new Date(e.event_time).toLocaleString()} · {e.location || "—"} · ₹{Number(e.price).toLocaleString()}/person</p>
                </div>
                {renderActions("events", e.id)}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
