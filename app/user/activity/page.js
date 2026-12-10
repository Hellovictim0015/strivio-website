"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const ICONS = {
  booking_created: "📅",
  checked_in: "✅",
  booking_cancelled: "✕",
  event_registered: "🎉",
  event_checked_in: "✅",
  membership_purchased: "🎫",
};

export default function UserActivity() {
  const router = useRouter();
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/user/activity", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setActivity(d.activity || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-10">
      <button onClick={() => router.push('/user/profile')} className="flex items-center gap-2 text-[#0B1F33]/50 hover:text-[#0B1F33] text-sm font-medium mb-6">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
        Back to Profile
      </button>
      <h1 className="text-[#0B1F33] font-black text-2xl mb-1">Recent Activity</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-8">Everything you&apos;ve done on Striveo recently</p>

      {!loading && activity.length === 0 && (
        <div className="bg-white rounded-2xl p-10 text-center border border-gray-100">
          <p className="text-[#0B1F33]/50">No activity yet — book a gym or join an event to see it here.</p>
        </div>
      )}

      <div className="space-y-2">
        {activity.map((a, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="w-10 h-10 bg-[#EAF5D9] rounded-xl flex items-center justify-center text-lg flex-shrink-0">{ICONS[a.type] || "•"}</div>
            <div className="flex-1 min-w-0">
              <p className="text-[#0B1F33] font-semibold text-sm truncate">{a.title}</p>
              <p className="text-[#0B1F33]/40 text-xs">{a.subtitle}</p>
            </div>
            <span className="text-[#0B1F33]/30 text-xs flex-shrink-0">{new Date(a.time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
