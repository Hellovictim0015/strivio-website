"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const inputCls = "w-full px-4 py-3 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]";
const GOALS = ["Weight loss", "Muscle gain", "General fitness", "Yoga / flexibility", "Sports training", "Stay active"];

// Collects the user's full details after their first login (and lets them edit later).
function OnboardingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/user";

  const [form, setForm] = useState({ name: "", phone: "", gender: "", dob: "", city: "", pincode: "", fitnessGoal: "" });
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/user/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.user) return;
        const u = d.user;
        setEmail(u.email);
        setForm({
          name: u.name || "",
          phone: u.phone || "",
          gender: u.gender || "",
          dob: u.dob ? String(u.dob).slice(0, 10) : "",
          city: u.city || "",
          pincode: u.pincode || "",
          fitnessGoal: u.fitness_goal || "",
        });
      })
      .finally(() => setLoading(false));
  }, []);

  function update(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/auth/user/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save your details");
        return;
      }
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="max-w-lg mx-auto px-4 py-16 text-center text-[#0B1F33]/50">Loading…</div>;

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-[#0B1F33] font-black text-2xl sm:text-3xl mb-1">Tell us about you</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-6">A few quick details so we can personalise Striveo for you{email ? ` (${email})` : ""}.</p>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100 space-y-4">
        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Full name *</label>
          <input required value={form.name} onChange={(e) => update("name", e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Phone number *</label>
          <input required type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+91 98765 43210" className={inputCls} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Gender</label>
            <select value={form.gender} onChange={(e) => update("gender", e.target.value)} className={inputCls}>
              <option value="">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Date of birth</label>
            <input type="date" value={form.dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => update("dob", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">City</label>
            <input value={form.city} onChange={(e) => update("city", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">PIN code</label>
            <input value={form.pincode} onChange={(e) => update("pincode", e.target.value)} inputMode="numeric" maxLength={10} className={inputCls} />
          </div>
        </div>
        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Fitness goal</label>
          <select value={form.fitnessGoal} onChange={(e) => update("fitnessGoal", e.target.value)} className={inputCls}>
            <option value="">Select a goal</option>
            {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}
        <button type="submit" disabled={saving} className="w-full bg-[#83C52B] text-white font-bold rounded-xl py-3 hover:bg-[#74b024] transition-colors disabled:opacity-60">
          {saving ? "Saving…" : "Save & Continue"}
        </button>
      </form>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingInner />
    </Suspense>
  );
}
