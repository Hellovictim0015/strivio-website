"use client";

import { useEffect, useState } from "react";

const emptyForm = { name: "", period: "month", price: "", description: "", status: "active" };

export default function AdminMemberships() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    fetch("/api/admin/membership-plans", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setPlans(d.plans || []))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  }

  function startEdit(p) {
    setEditingId(p.id);
    setForm({ name: p.name, period: p.period, price: p.price, description: p.description || "", status: p.status });
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/membership-plans/${editingId}` : "/api/admin/membership-plans";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save plan");
        return;
      }
      setShowForm(false);
      load();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(p) {
    await fetch(`/api/admin/membership-plans/${p.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: p.status === "active" ? "inactive" : "active" }),
    });
    load();
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
        <div>
          <h1 className="text-[#0B1F33] font-black text-2xl">Membership Plans</h1>
          <p className="text-[#0B1F33]/50 text-sm mt-0.5">These plans show on the public /pricing page and act as a universal pass across all gyms</p>
        </div>
        <button onClick={startCreate} className="bg-[#83C52B] text-white font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-[#74b024] transition-colors">
          + New Plan
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
          <h2 className="text-[#0B1F33] font-bold text-lg mb-4">{editingId ? "Edit Plan" : "New Plan"}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Name</label>
                <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
              </div>
              <div>
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Period</label>
                <select value={form.period} onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]">
                  <option value="day">Per Day</option>
                  <option value="month">Per Month</option>
                  <option value="quarter">Per Quarter (3 months)</option>
                  <option value="half_year">Per 6 Months</option>
                  <option value="year">Per Year</option>
                </select>
              </div>
              <div>
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Price (₹)</label>
                <input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
              </div>
              <div>
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Status</label>
                <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Description (optional)</label>
                <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
              </div>
            </div>
            {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}
            <div className="flex gap-3">
              <button type="submit" disabled={saving} className="bg-[#83C52B] text-white font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-[#74b024] disabled:opacity-60">
                {saving ? "Saving…" : "Save"}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="bg-[#F5F7F3] text-[#0B1F33] font-bold px-5 py-2.5 rounded-xl text-sm">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-6 flex flex-col sm:flex-row items-center gap-5">
        <img src="/api/qr/subscribe" alt="Subscription page QR code" width={112} height={112} className="w-28 h-28 rounded-xl border border-gray-100" />
        <div className="text-center sm:text-left">
          <p className="text-[#0B1F33] font-bold">Subscription page QR code</p>
          <p className="text-[#0B1F33]/50 text-xs mb-2">Print or share this — scanning it opens the public membership page.</p>
          <a href="/api/qr/subscribe" download="striveo-subscription-qr.png" className="text-[#83C52B] text-xs font-bold hover:underline">Download QR (PNG)</a>
        </div>
      </div>

      {!loading && plans.length === 0 && (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <p className="text-[#0B1F33]/50">No membership plans yet. Create one to get started.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[#0B1F33] font-bold text-sm">{p.name}</p>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.status === 'active' ? 'bg-[#EAF5D9] text-[#83C52B]' : 'bg-gray-100 text-gray-500'}`}>{p.status}</span>
            </div>
            <p className="text-[#0B1F33] font-black text-2xl mb-1">₹{Number(p.price).toLocaleString()}<span className="text-xs font-medium text-[#0B1F33]/50">/{p.period === 'half_year' ? '6 months' : p.period}</span></p>
            {p.description && <p className="text-[#0B1F33]/50 text-xs mb-3">{p.description}</p>}
            <p className="text-[#0B1F33]/40 text-xs mb-3">{p.subscriber_count} subscriber(s)</p>
            <div className="flex gap-2">
              <button onClick={() => startEdit(p)} className="flex-1 text-xs font-bold px-3 py-2 rounded-xl bg-[#F5F7F3] text-[#0B1F33] hover:bg-[#EAF5D9]">Edit</button>
              <button onClick={() => toggleStatus(p)} className={`flex-1 text-xs font-bold px-3 py-2 rounded-xl ${p.status === 'active' ? 'bg-red-50 text-red-400 hover:bg-red-100' : 'bg-[#EAF5D9] text-[#83C52B]'}`}>
                {p.status === 'active' ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
