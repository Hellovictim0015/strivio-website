"use client";

import { useParams } from "next/navigation";
import EventRegistrations from "@/components/events/EventRegistrations";

export default function PartnerEventRegistrations() {
  const params = useParams();
  return <EventRegistrations eventId={params.id} backTo="/partner/events" />;
}
