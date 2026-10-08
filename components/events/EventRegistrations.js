"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const STATUS_STYLES = {
  confirmed: "bg-[#EAF5D9] text-[#83C52B]",
  pending_payment: "bg-orange-50 text-orange-500",
  cancelled: "bg-red-50 text-red-400",
};

// Shared registrant-management view — used by both the partner and the
// user-side "manage my events" areas, since either can be an event organizer.
export default function EventRegistrations({ eventId, backTo }) {
  const router = useRouter();
  const [event, setEvent] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  function load() {
    setLoading(true);
    Promise.all([
      fetch(`/api/my/events/${eventId}`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/my/events/${eventId}/registrations`, { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([eventData, regData]) => {
        setEvent(eventData.event || null);
        setRegistrations(regData.registrations || []);
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, [eventId]);

  async function markPaid(regId) {
    setBusyId(regId);
    try {
      const res = await fetch(`/api/my/events/${eventId}/registrations/${regId}/confirm-payment`, { method: "POST" });
      if (res.ok) load();
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-[#0B1F33]/50 text-sm">Loading…</p>;

  return (
    <div>
      <button onClick={() => router.push(backTo)} className="flex items-center gap-2 text-[#0B1F33]/50 hover:text-[#0B1F33] text-sm font-medium mb-6">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
        Back to Events
      </button>

      <h1 className="text-[#0B1F33] font-black text-2xl mb-1">{event?.name || "Event"} — Registrations</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-6">
        {event?.capacity_type === "unlimited" ? "Unlimited capacity" : `${event?.booked_slots ?? 0}/${event?.total_slots ?? 0} person-slots filled`} · ₹{Number(event?.price || 0).toLocaleString()}/person
      </p>

      {registrations.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <p className="text-[#0B1F33]/50">No one has registered for this event yet.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[#0B1F33]/50 text-xs border-b border-gray-100">
                <th className="px-4 py-3 font-semibold">Registrant</th>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Persons</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Checked in</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((r) => (
                <tr key={r.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-3 text-[#0B1F33] font-medium">{r.user_name || r.user_email}</td>
                  <td className="px-4 py-3 text-[#0B1F33]/60 font-mono text-xs">{r.registration_code}</td>
                  <td className="px-4 py-3 text-[#0B1F33]">{r.persons}</td>
                  <td className="px-4 py-3 text-[#0B1F33]">₹{Number(r.amount).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${STATUS_STYLES[r.status]}`}>
                      {r.status === "pending_payment" ? "Pending payment" : r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#0B1F33]/50 text-xs">{r.checked_in_at ? new Date(r.checked_in_at).toLocaleString() : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {r.status === "pending_payment" && (
                      <button
                        onClick={() => markPaid(r.id)}
                        disabled={busyId === r.id}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#83C52B] text-white hover:bg-[#74b024] disabled:opacity-50"
                      >
                        Mark as Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
