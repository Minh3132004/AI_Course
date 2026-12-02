import type { ClubEvent, EventCategory, EventPayload, EventStatus } from "../types/event";
import { apiFetch } from "./http";

export async function fetchEvents(filter?: {
  club?: string;
  category?: EventCategory | "";
  status?: EventStatus | "";
}): Promise<ClubEvent[]> {
  const params = new URLSearchParams();
  if (filter?.club?.trim()) params.set("club", filter.club.trim());
  if (filter?.category) params.set("category", filter.category);
  if (filter?.status) params.set("status", filter.status);
  const query = params.toString();
  return apiFetch<ClubEvent[]>(query ? `/api/events?${query}` : "/api/events");
}

export async function createEvent(payload: EventPayload): Promise<ClubEvent> {
  return apiFetch<ClubEvent>("/api/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEvent(
  id: string,
  payload: Partial<EventPayload>,
): Promise<ClubEvent> {
  return apiFetch<ClubEvent>(`/api/events/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteEvent(id: string): Promise<void> {
  await apiFetch<void>(`/api/events/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
