"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import EventForm from "@/components/events/EventForm";

export default function EditEvent() {
  const router = useRouter();
  const params = useParams();
  const id = params.id;

  const [error, setError] = useState("");
  const [event, setEvent] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/my/events/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.event) setEvent(d.event);
        else setError("Event not found");
      })
      .finally(() => setInitialLoading(false));
  }, [id]);

  if (initialLoading) return <p className="text-[#0B1F33]/50 text-sm">Loading…</p>;
  if (!event) return <p className="text-red-500 text-sm">{error || "Event not found"}</p>;

  return (
    <div className="max-w-3xl">
      <button onClick={() => router.push('/partner/events')} className="flex items-center gap-2 text-[#0B1F33]/50 hover:text-[#0B1F33] text-sm font-medium mb-6">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
        Back to Events
      </button>
      <h1 className="text-[#0B1F33] font-black text-2xl mb-1">Edit Event</h1>
      <p className="text-[#0B1F33]/50 text-sm mb-6">Saving changes sends this event back for admin review.</p>

      <EventForm apiUrl={`/api/my/events/${id}`} method="PUT" redirectTo="/partner/events" initialEvent={event} />
    </div>
  );
}
