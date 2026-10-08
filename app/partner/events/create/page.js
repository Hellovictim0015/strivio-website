"use client";

import { useRouter } from "next/navigation";
import EventForm from "@/components/events/EventForm";

export default function CreateEvent() {
  const router = useRouter();

  return (
    <div className="max-w-3xl">
      <button onClick={() => router.push('/partner/events')} className="flex items-center gap-2 text-[#0B1F33]/50 hover:text-[#0B1F33] text-sm font-medium mb-6">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
        Back to Events
      </button>
      <h1 className="text-[#0B1F33] font-black text-2xl mb-1">Create New Event</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-6">Your event will be reviewed by our team before it goes live.</p>

      <EventForm apiUrl="/api/my/events" method="POST" redirectTo="/partner/events" />
    </div>
  );
}
