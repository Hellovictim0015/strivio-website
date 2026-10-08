"use client";

import { useEffect, useState } from "react";

// Shared "how should attendees pay me" settings — used from both the partner
// dashboard and the user profile, since both can organize paid events.
export default function PaymentDetailsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [existingQr, setExistingQr] = useState(null);
  const [qrFile, setQrFile] = useState(null);
  const [form, setForm] = useState({
    bankAccountName: "", bankAccountNumber: "", bankIfsc: "", upiId: "",
  });

  useEffect(() => {
    fetch("/api/my/payment-profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          setForm({
            bankAccountName: d.profile.bank_account_name || "",
            bankAccountNumber: d.profile.bank_account_number || "",
            bankIfsc: d.profile.bank_ifsc || "",
            upiId: d.profile.upi_id || "",
          });
          setExistingQr(d.profile.qr_image);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (qrFile) fd.append("qrImage", qrFile);

      const res = await fetch("/api/my/payment-profile", { method: "PUT", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save payment details");
        return;
      }
      setExistingQr(data.profile?.qr_image || existingQr);
      setQrFile(null);
      setMessage("Payment details saved. New paid events will use these by default.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-[#0B1F33]/50 text-sm">Loading…</p>;

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4 max-w-xl">
      <div>
        <p className="text-[#0B1F33] font-black text-lg mb-1">Payment Details</p>
        <p className="text-[#0B1F33]/50 text-sm">
          Saved here once — auto-filled whenever you create a new paid event (you can still override per event).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <input placeholder="Account holder name" value={form.bankAccountName} onChange={(e) => update("bankAccountName", e.target.value)}
          className="col-span-2 px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        <input placeholder="Bank account number" value={form.bankAccountNumber} onChange={(e) => update("bankAccountNumber", e.target.value)}
          className="px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        <input placeholder="IFSC code" value={form.bankIfsc} onChange={(e) => update("bankIfsc", e.target.value)}
          className="px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        <input placeholder="UPI ID (e.g. name@bank)" value={form.upiId} onChange={(e) => update("upiId", e.target.value)}
          className="col-span-2 px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">UPI QR code image (optional)</label>
          {existingQr && <img src={existingQr} alt="" className="w-24 h-24 object-cover rounded-xl mb-2 border border-gray-100" />}
          <input type="file" accept="image/*" onChange={(e) => setQrFile(e.target.files?.[0] || null)} className="text-sm text-[#0B1F33]" />
        </div>
      </div>

      {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}
      {message && <p className="text-[#83C52B] text-xs font-semibold">{message}</p>}

      <button type="submit" disabled={saving} className="bg-[#83C52B] text-white font-bold rounded-xl px-6 py-2.5 text-sm hover:bg-[#74b024] transition-colors disabled:opacity-60">
        {saving ? "Saving…" : "Save Payment Details"}
      </button>
    </form>
  );
}
