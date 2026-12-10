"use client";

import { useEffect, useState } from "react";

const FALLBACK_IMG = "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=1200&h=500&fit=crop&auto=format";

function capacityLabel(e) {
  if (e.capacity_type === "unlimited") return "Open registration";
  const remaining = e.total_slots - e.booked_slots;
  return remaining > 0 ? `${e.booked_slots}/${e.total_slots} registered` : "Full";
}

function isFull(e) {
  return e.capacity_type === "limited" && e.booked_slots >= e.total_slots;
}

function PaymentInstructions({ reg }) {
  if (!reg.bank_account_number && !reg.upi_id && !reg.qr_image) return null;
  return (
    <div className="bg-orange-50 rounded-xl p-3 mt-3 text-xs space-y-1">
      <p className="text-orange-600 font-bold">Pending payment — pay the organizer directly:</p>
      {reg.bank_account_name && <p className="text-[#0B1F33]/70">A/c name: {reg.bank_account_name}</p>}
      {reg.bank_account_number && <p className="text-[#0B1F33]/70">A/c no: {reg.bank_account_number} {reg.bank_ifsc && `(IFSC: ${reg.bank_ifsc})`}</p>}
      {reg.upi_id && <p className="text-[#0B1F33]/70">UPI: {reg.upi_id}</p>}
      {reg.qr_image && <img src={reg.qr_image} alt="Payment QR" className="w-24 h-24 object-cover rounded-lg mt-1 border border-orange-100" />}
      <p className="text-[#0B1F33]/40">The organizer will mark you as paid once they receive the payment.</p>
    </div>
  );
}

function RegisterPanel({ event, onRegister, busy, error }) {
  const [persons, setPersons] = useState(1);
  const [accessCode, setAccessCode] = useState("");

  return (
    <div className="bg-[#F5F7F3] rounded-xl p-3 mt-3 space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-[#0B1F33]/60 text-xs font-semibold">Persons</label>
        <input type="number" min="1" max="50" value={persons} onChange={(e) => setPersons(e.target.value)}
          className="w-16 px-2 py-1.5 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33]" />
        {Number(event.price) > 0 && <span className="text-[#0B1F33]/50 text-xs ml-auto">Total: ₹{(Number(event.price) * Number(persons || 1)).toLocaleString()}</span>}
      </div>
      {event.visibility === "locked" && (
        <input placeholder="Enter event code" value={accessCode} onChange={(e) => setAccessCode(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33]" />
      )}
      {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}
      <button
        onClick={() => onRegister(event.id, Number(persons) || 1, accessCode)}
        disabled={busy}
        className="w-full bg-[#0B1F33] text-white font-bold rounded-xl py-2 text-xs hover:bg-[#071525] transition-colors disabled:opacity-50"
      >
        {busy ? "Registering…" : "Confirm Registration"}
      </button>
    </div>
  );
}

export default function Events() {
  const [events, setEvents] = useState([]);
  const [myRegs, setMyRegs] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [fieldError, setFieldError] = useState({});

  function load() {
    setLoading(true);
    Promise.all([
      fetch("/api/events", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/events/registrations", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { registrations: [] })),
    ]).then(([eventsData, regData]) => {
      setEvents(eventsData.events || []);
      const map = {};
      (regData.registrations || []).forEach((r) => { map[r.event_id] = r; });
      setMyRegs(map);
    }).finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function register(eventId, persons, accessCode) {
    setBusyId(eventId);
    setFieldError((f) => ({ ...f, [eventId]: "" }));
    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persons, accessCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFieldError((f) => ({ ...f, [eventId]: data.error || "Could not register" }));
        return;
      }
      setOpenId(null);
      load();
    } catch {
      setFieldError((f) => ({ ...f, [eventId]: "Network error. Please try again." }));
    } finally {
      setBusyId(null);
    }
  }

  const [featured, ...rest] = events;

  if (!loading && events.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-20 text-center">
        <h1 className="text-[#0B1F33] font-black text-2xl mb-2">No upcoming events</h1>
        <p className="text-[#0B1F33]/50">Check back soon — no events have been published yet.</p>
      </div>
    );
  }

  function renderAction(e) {
    const reg = myRegs[e.id];
    if (reg) {
      return (
        <div>
          <div className={`text-center font-bold rounded-xl py-2.5 text-xs ${reg.status === 'pending_payment' ? 'bg-orange-50 text-orange-500' : 'bg-[#EAF5D9] text-[#83C52B]'}`}>
            {reg.status === 'pending_payment' ? '⏳ Pending payment' : '✓ Registered'} · {reg.persons} {reg.persons > 1 ? 'persons' : 'person'}
          </div>
          {reg.status === 'pending_payment' && <PaymentInstructions reg={reg} />}
        </div>
      );
    }
    if (openId === e.id) {
      return <RegisterPanel event={e} onRegister={register} busy={busyId === e.id} error={fieldError[e.id]} />;
    }
    return (
      <button
        onClick={() => setOpenId(e.id)}
        disabled={isFull(e)}
        className="w-full bg-[#0B1F33] text-white font-bold rounded-xl py-2.5 text-xs hover:bg-[#071525] transition-colors disabled:opacity-50"
      >
        {isFull(e) ? "Full" : "Register →"}
      </button>
    );
  }

  return (
    <div>
      {featured && (
        <div className="relative h-80 overflow-hidden">
          <img src={featured.image || FALLBACK_IMG} alt={featured.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F33]/90 via-[#0B1F33]/50 to-transparent"></div>
          <div className="absolute inset-0 flex items-center">
            <div className="max-w-7xl mx-auto px-8 w-full">
              <span className="bg-[#83C52B] text-white text-xs font-black px-3 py-1.5 rounded-full mb-4 inline-block">
                {featured.visibility === "locked" ? "🔒 LOCKED EVENT" : "⚡ FEATURED EVENT"}
              </span>
              <h1 className="text-white font-black text-4xl mb-3 max-w-xl">{featured.name}</h1>
              <div className="flex items-center gap-5 text-white/70 text-sm mb-5 flex-wrap">
                <span className="flex items-center gap-1.5">📅 {new Date(featured.event_time).toLocaleString()}</span>
                {featured.location && <span className="flex items-center gap-1.5">📍 {featured.location}</span>}
                <span className="flex items-center gap-1.5">👥 {capacityLabel(featured)}</span>
                <span className="flex items-center gap-1.5">👤 {featured.organizer_name}</span>
                {featured.contact_phone && <span className="flex items-center gap-1.5">📞 {featured.contact_phone}</span>}
              </div>
              <div className="max-w-sm">{renderAction(featured)}</div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[#0B1F33] font-black text-2xl">Upcoming Events</h2>
            <p className="text-[#0B1F33]/50 text-sm mt-1">Find and join fitness events near you — created by centers and by other members</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {rest.map((e) => (
            <div key={e.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-md transition-all">
              <div className="relative overflow-hidden">
                <img src={e.image || FALLBACK_IMG} alt={e.name} className="w-full h-44 object-cover bg-gray-100" />
                <span className={`absolute top-3 right-3 text-[10px] font-bold px-2.5 py-1 rounded-full ${isFull(e) ? 'bg-red-50 text-red-400' : 'bg-[#EAF5D9] text-[#83C52B]'}`}>
                  {isFull(e) ? "Full" : "Open"}
                </span>
                <span className="absolute top-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/90 text-[#0B1F33]">
                  {Number(e.price) > 0 ? `₹${Number(e.price).toLocaleString()}/person` : "Free"}
                </span>
                {e.visibility === "locked" && (
                  <span className="absolute bottom-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-full bg-gray-800/80 text-white">🔒 Locked</span>
                )}
              </div>
              <div className="p-5">
                <h3 className="text-[#0B1F33] font-bold text-sm mb-1">{e.name}</h3>
                <p className="text-[#0B1F33]/40 text-[11px] mb-2">by {e.organizer_name}</p>
                <div className="space-y-1.5 mb-4">
                  <div className="flex items-center gap-2 text-xs text-[#0B1F33]/50">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#83C52B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
                    {new Date(e.event_time).toLocaleString()}
                  </div>
                  {e.location && (
                    <div className="flex items-center gap-2 text-xs text-[#0B1F33]/50">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#83C52B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                      {e.location}
                    </div>
                  )}
                  {e.contact_phone && (
                    <div className="flex items-center gap-2 text-xs text-[#0B1F33]/50">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#83C52B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z"/></svg>
                      {e.contact_phone}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-[#0B1F33]/50">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#83C52B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    {capacityLabel(e)}
                  </div>
                </div>
                {renderAction(e)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
