"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

function toDatetimeLocal(mysqlDatetime) {
  if (!mysqlDatetime) return "";
  return mysqlDatetime.toString().replace(" ", "T").slice(0, 16);
}

// Shared create/edit form for events — used by both partner and user "manage
// events" pages, since either can be the organizer.
export default function EventForm({ apiUrl, method, redirectTo, initialEvent }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);
  const [form, setForm] = useState({
    name: initialEvent?.name || "",
    description: initialEvent?.description || "",
    price: initialEvent?.price ?? "",
    capacityType: initialEvent?.capacity_type || "unlimited",
    totalSlots: initialEvent?.total_slots ?? "",
    location: initialEvent?.location || "",
    latitude: initialEvent?.latitude ?? "",
    longitude: initialEvent?.longitude ?? "",
    contactPhone: initialEvent?.contact_phone || "",
    eventTime: toDatetimeLocal(initialEvent?.event_time),
    visibility: initialEvent?.visibility || "public",
    bankAccountName: initialEvent?.bank_account_name || "",
    bankAccountNumber: initialEvent?.bank_account_number || "",
    bankIfsc: initialEvent?.bank_ifsc || "",
    upiId: initialEvent?.upi_id || "",
  });
  const [file, setFile] = useState(null);
  const [qrFile, setQrFile] = useState(null);
  const [existingImage] = useState(initialEvent?.image || null);
  const [existingQr] = useState(initialEvent?.qr_image || null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    fetch("/api/my/payment-profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSavedProfile(d.profile));
  }, []);

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function useSavedPaymentDetails() {
    if (!savedProfile) return;
    setForm((f) => ({
      ...f,
      bankAccountName: savedProfile.bank_account_name || "",
      bankAccountNumber: savedProfile.bank_account_number || "",
      bankIfsc: savedProfile.bank_ifsc || "",
      upiId: savedProfile.upi_id || "",
    }));
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setError("Location is not supported by this browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        update("latitude", pos.coords.latitude.toFixed(7));
        update("longitude", pos.coords.longitude.toFixed(7));
        setLocating(false);
      },
      () => {
        setError("Could not get your location — please enter it manually");
        setLocating(false);
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!initialEvent && !file) {
      setError("Please add an event image");
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append("image", file);
      if (qrFile) fd.append("qrImage", qrFile);

      const res = await fetch(apiUrl, { method, body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save event");
        return;
      }
      router.push(redirectTo);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Event name</label>
          <input required value={form.name} onChange={(e) => update("name", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        </div>

        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Price per person (₹) — 0 for free</label>
          <input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => update("price", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        </div>

        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Event date & time</label>
          <input required type="datetime-local" value={form.eventTime} onChange={(e) => update("eventTime", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        </div>

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Who can see this event?</label>
          <div className="flex gap-3">
            <button type="button" onClick={() => update("visibility", "public")}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold border-2 transition-colors ${form.visibility === 'public' ? 'border-[#83C52B] bg-[#EAF5D9] text-[#0B1F33]' : 'border-gray-100 bg-white text-[#0B1F33]/60'}`}>
              🌍 Open to All
            </button>
            <button type="button" onClick={() => update("visibility", "locked")}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold border-2 transition-colors ${form.visibility === 'locked' ? 'border-[#83C52B] bg-[#EAF5D9] text-[#0B1F33]' : 'border-gray-100 bg-white text-[#0B1F33]/60'}`}>
              🔒 Locked (invite code)
            </button>
          </div>
          {form.visibility === "locked" && (
            <p className="text-[#0B1F33]/40 text-[11px] mt-1.5">
              A unique event code will be generated once you submit — share it with people you want to invite. Anyone else can see the event but can&apos;t join without the code.
            </p>
          )}
          {initialEvent?.access_code && (
            <p className="text-[#83C52B] text-xs font-bold mt-1.5">Current code: {initialEvent.access_code}</p>
          )}
        </div>

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Capacity</label>
          <div className="flex gap-3 mb-3">
            <button type="button" onClick={() => update("capacityType", "limited")}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold border-2 transition-colors ${form.capacityType === 'limited' ? 'border-[#83C52B] bg-[#EAF5D9] text-[#0B1F33]' : 'border-gray-100 bg-white text-[#0B1F33]/60'}`}>
              Limited
            </button>
            <button type="button" onClick={() => update("capacityType", "unlimited")}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold border-2 transition-colors ${form.capacityType === 'unlimited' ? 'border-[#83C52B] bg-[#EAF5D9] text-[#0B1F33]' : 'border-gray-100 bg-white text-[#0B1F33]/60'}`}>
              Unlimited
            </button>
          </div>
          {form.capacityType === "limited" && (
            <input
              required type="number" min="1" placeholder="Total person-slots (e.g. 50)"
              value={form.totalSlots} onChange={(e) => update("totalSlots", e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]"
            />
          )}
        </div>

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Location / Address</label>
          <input placeholder="e.g. Cubbon Park, Bengaluru" value={form.location} onChange={(e) => update("location", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        </div>

        <div>
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Contact phone (shown to attendees)</label>
          <input value={form.contactPhone} onChange={(e) => update("contactPhone", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        </div>

        <div className="flex items-end">
          <button type="button" onClick={useCurrentLocation} disabled={locating} className="text-[#83C52B] text-xs font-bold hover:underline disabled:opacity-50 mb-3">
            {locating ? "Locating…" : "📍 Use my current location"}
          </button>
        </div>

        <input type="number" step="0.0000001" min="-90" max="90" placeholder="Latitude" value={form.latitude} onChange={(e) => update("latitude", e.target.value)}
          className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />
        <input type="number" step="0.0000001" min="-180" max="180" placeholder="Longitude" value={form.longitude} onChange={(e) => update("longitude", e.target.value)}
          className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33]" />

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Description</label>
          <textarea rows={3} value={form.description} onChange={(e) => update("description", e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F5F7F3] rounded-xl border border-transparent focus:outline-none focus:border-[#83C52B]/40 text-[#0B1F33] resize-none" />
        </div>

        {Number(form.price) > 0 && (
          <div className="col-span-2 bg-[#F5F7F3] rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[#0B1F33] font-bold text-sm">Payment Details (how attendees pay you)</p>
              {savedProfile && (
                <button type="button" onClick={useSavedPaymentDetails} className="text-[#83C52B] text-xs font-bold hover:underline">
                  Use my saved details
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Account holder name" value={form.bankAccountName} onChange={(e) => update("bankAccountName", e.target.value)}
                className="px-3 py-2 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33] col-span-2" />
              <input placeholder="Bank account number" value={form.bankAccountNumber} onChange={(e) => update("bankAccountNumber", e.target.value)}
                className="px-3 py-2 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33]" />
              <input placeholder="IFSC code" value={form.bankIfsc} onChange={(e) => update("bankIfsc", e.target.value)}
                className="px-3 py-2 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33]" />
              <input placeholder="UPI ID (e.g. name@bank)" value={form.upiId} onChange={(e) => update("upiId", e.target.value)}
                className="px-3 py-2 text-xs bg-white rounded-lg border border-gray-200 text-[#0B1F33] col-span-2" />
              <div className="col-span-2">
                <label className="text-[#0B1F33]/50 text-[11px] block mb-1">UPI QR code image (optional)</label>
                {existingQr && <img src={existingQr} alt="" className="w-16 h-16 object-cover rounded-lg mb-1 border border-gray-200" />}
                <input type="file" accept="image/*" onChange={(e) => setQrFile(e.target.files?.[0] || null)} className="text-xs text-[#0B1F33]" />
              </div>
            </div>
            <p className="text-[#0B1F33]/40 text-[11px] mt-2">
              Provide at least a bank account or a UPI ID, or leave blank to use your saved Payment Details.
            </p>
          </div>
        )}

        {existingImage && (
          <div className="col-span-2">
            <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">Current image</label>
            <img src={existingImage} alt="" className="w-32 h-24 object-cover rounded-xl border border-gray-100" />
          </div>
        )}

        <div className="col-span-2">
          <label className="text-[#0B1F33]/60 text-xs font-semibold mb-1.5 block">
            {existingImage ? "Replace image (optional)" : "Event image (JPG/PNG/WEBP, up to 5MB)"}
          </label>
          <input required={!initialEvent} type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-sm text-[#0B1F33]" />
        </div>
      </div>

      {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}

      <button type="submit" disabled={loading} className="w-full bg-[#83C52B] text-white font-bold rounded-xl py-3 hover:bg-[#74b024] transition-colors disabled:opacity-60">
        {loading ? "Submitting…" : initialEvent ? "Save Changes" : "Submit for Review"}
      </button>
    </form>
  );
}
