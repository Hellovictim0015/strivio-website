"use client";

import { useEffect, useMemo, useState } from "react";
import { distanceKm } from "@/lib/geo";
import { useUserLocation } from "@/components/LocationProvider";

const SPORTS = ["Badminton", "Football", "Cricket", "Tennis", "Table Tennis", "Basketball", "Volleyball", "Swimming", "Running", "Yoga", "Gym workout", "Other"];
const inputCls = "w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]";

const emptyForm = { title: "", sport: "Badminton", venueType: "non_gym", listingId: "", location: "", latitude: "", longitude: "", playTime: "", playersNeeded: "4", description: "" };

// Match-making lobby: find or start a game that needs several players
// (badminton, turf football, ...), at a gym or at any other venue.
export default function LobbyPage() {
  const { location: myLocation } = useUserLocation();
  const [lobbies, setLobbies] = useState([]);
  const [gyms, setGyms] = useState([]);
  const [filter, setFilter] = useState("all"); // all | gym | non_gym
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState("");

  function load() {
    setLoading(true);
    const qs = filter === "all" ? "" : `?venueType=${filter}`;
    fetch(`/api/lobby${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setLobbies(d.lobbies || []))
      .finally(() => setLoading(false));
  }

  useEffect(load, [filter]);

  useEffect(() => {
    fetch("/api/listings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setGyms(d.listings || []));
  }, []);

  function update(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function useMyLocation() {
    if (!myLocation) return setError("Your location isn't available yet — allow location access and try again");
    setForm((f) => ({ ...f, latitude: myLocation.lat.toFixed(7), longitude: myLocation.lng.toFixed(7) }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/lobby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Could not create lobby");
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function act(id, action) {
    setBusyId(id);
    setNotice("");
    try {
      const res = await fetch(`/api/lobby/${id}/${action}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) setNotice(data.error || "Something went wrong");
      load();
    } finally {
      setBusyId(null);
    }
  }

  async function closeLobby(id) {
    if (!confirm("Close this lobby for everyone?")) return;
    await fetch(`/api/lobby/${id}`, { method: "DELETE" });
    load();
  }

  const withDistance = useMemo(
    () =>
      lobbies
        .map((l) => ({
          ...l,
          distance:
            myLocation && l.latitude != null && l.longitude != null
              ? distanceKm(myLocation.lat, myLocation.lng, Number(l.latitude), Number(l.longitude))
              : null,
        }))
        .sort((a, b) => {
          if (a.distance != null && b.distance != null && Math.abs(a.distance - b.distance) > 0.01) return a.distance - b.distance;
          return new Date(a.play_time) - new Date(b.play_time);
        }),
    [lobbies, myLocation]
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-10">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-6">
        <div>
          <h1 className="text-[#0B1F33] font-black text-2xl sm:text-3xl">Match Lobby</h1>
          <p className="text-[#0B1F33]/50 text-sm mt-1">Find players for badminton, football, gym buddies and more — or start your own game.</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="bg-[#83C52B] text-white font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-[#74b024]">
          {showForm ? "Cancel" : "+ Create lobby"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Title *</label>
            <input required value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Sunday morning doubles" className={inputCls} />
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Sport / activity *</label>
            <select value={form.sport} onChange={(e) => update("sport", e.target.value)} className={inputCls}>
              {SPORTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Total players needed (incl. you) *</label>
            <input required type="number" min="2" max="50" value={form.playersNeeded} onChange={(e) => update("playersNeeded", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Date &amp; time *</label>
            <input required type="datetime-local" value={form.playTime} onChange={(e) => update("playTime", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Venue type</label>
            <div className="flex gap-2">
              {[["non_gym", "Non-gym (court / turf / park)"], ["gym", "At a gym"]].map(([v, label]) => (
                <button type="button" key={v} onClick={() => update("venueType", v)}
                  className={`flex-1 rounded-xl py-2.5 text-xs font-bold border-2 ${form.venueType === v ? "border-[#83C52B] bg-[#EAF5D9] text-[#0B1F33]" : "border-gray-100 text-[#0B1F33]/60"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {form.venueType === "gym" ? (
            <div className="sm:col-span-2">
              <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Choose a gym *</label>
              <select required value={form.listingId} onChange={(e) => update("listingId", e.target.value)} className={inputCls}>
                <option value="">Select a gym…</option>
                {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}{g.city ? ` — ${g.city}` : ""}</option>)}
              </select>
            </div>
          ) : (
            <>
              <div className="sm:col-span-2">
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Where will you play? *</label>
                <input required value={form.location} onChange={(e) => update("location", e.target.value)} placeholder="e.g. City Sports Arena, Court 2" className={inputCls} />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3 flex-wrap">
                <button type="button" onClick={useMyLocation} className="text-[#83C52B] text-xs font-bold hover:underline">📍 Use my current location (lets nearby players find this)</button>
                {form.latitude && <span className="text-[#0B1F33]/40 text-xs">{Number(form.latitude).toFixed(4)}, {Number(form.longitude).toFixed(4)}</span>}
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Notes (optional)</label>
            <input value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="Skill level, bring your own racket…" className={inputCls} />
          </div>
          {error && <p className="text-red-500 text-xs font-semibold sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <button disabled={saving} className="bg-[#83C52B] text-white font-bold px-6 py-2.5 rounded-xl text-sm hover:bg-[#74b024] disabled:opacity-60">{saving ? "Creating…" : "Create lobby"}</button>
          </div>
        </form>
      )}

      <div className="flex gap-2 mb-5 flex-wrap">
        {[["all", "All"], ["gym", "Gym"], ["non_gym", "Non-gym"]].map(([v, label]) => (
          <button key={v} onClick={() => setFilter(v)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${filter === v ? "bg-[#83C52B] text-white" : "bg-white text-[#0B1F33] border border-gray-100"}`}>
            {label}
          </button>
        ))}
      </div>

      {notice && <p className="text-red-500 text-sm font-semibold mb-4">{notice}</p>}

      {!loading && withDistance.length === 0 && (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <p className="text-3xl mb-2">🏸</p>
          <p className="text-[#0B1F33]/50">No open lobbies yet — be the first to start one!</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {withDistance.map((l) => {
          const full = l.joined_count >= l.players_needed;
          return (
            <div key={l.id} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="text-[#0B1F33] font-bold text-base">{l.title}</p>
                  <p className="text-[#0B1F33]/50 text-xs mt-0.5">by {l.creator_name}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EAF5D9] text-[#83C52B]">{l.sport}</span>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">{l.venue_type === "gym" ? "Gym" : "Non-gym"}</span>
                </div>
              </div>
              <p className="text-[#0B1F33]/70 text-sm">📅 {new Date(l.play_time).toLocaleString()}</p>
              <p className="text-[#0B1F33]/70 text-sm">📍 {l.location || "—"}{l.distance != null ? ` · ${l.distance.toFixed(1)} km away` : ""}</p>
              {l.description && <p className="text-[#0B1F33]/50 text-xs mt-1">{l.description}</p>}
              <div className="mt-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#0B1F33] font-bold">{l.joined_count}/{l.players_needed} players</span>
                  <span className={full ? "text-red-400 font-bold" : "text-[#83C52B] font-bold"}>{full ? "Full" : `${l.players_needed - l.joined_count} spot(s) left`}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#83C52B]" style={{ width: `${Math.min(100, (l.joined_count / l.players_needed) * 100)}%` }} /></div>
                {l.player_names && <p className="text-[#0B1F33]/40 text-[11px] mt-1.5 truncate">Players: {l.player_names}</p>}
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 flex gap-2">
                {l.is_mine ? (
                  <button onClick={() => closeLobby(l.id)} className="flex-1 bg-red-50 text-red-400 font-bold text-sm rounded-xl py-2.5 hover:bg-red-100">Close lobby</button>
                ) : l.i_joined ? (
                  <button onClick={() => act(l.id, "leave")} disabled={busyId === l.id} className="flex-1 bg-[#F5F7F3] text-[#0B1F33] font-bold text-sm rounded-xl py-2.5 disabled:opacity-60">Leave</button>
                ) : (
                  <button onClick={() => act(l.id, "join")} disabled={busyId === l.id || full} className="flex-1 bg-[#83C52B] text-white font-bold text-sm rounded-xl py-2.5 hover:bg-[#74b024] disabled:opacity-50">{full ? "Full" : "Join game"}</button>
                )}
                {l.is_mine && <span className="self-center text-[10px] font-bold text-[#83C52B]">You&apos;re the organiser</span>}
                {!l.is_mine && l.i_joined && <span className="self-center text-[10px] font-bold text-[#83C52B]">You&apos;re in ✓</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
