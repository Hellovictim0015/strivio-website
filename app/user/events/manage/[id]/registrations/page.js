"use client";

import { useParams } from "next/navigation";
import EventRegistrations from "@/components/events/EventRegistrations";

export default function MyEventRegistrations() {
  const params = useParams();
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
      <EventRegistrations eventId={params.id} backTo="/user/events/manage" />
    </div>
  );
}
