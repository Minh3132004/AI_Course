import type { ClubEvent, EventCategory, EventPayload, EventStatus } from "../types/event";

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body && typeof body.error === "string") return body.error;
  } catch {
    // ignore non-JSON body
  }
  return `Request failed (${res.status})`;
}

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
  const res = await fetch(query ? `/api/events?${query}` : "/api/events");
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ClubEvent[];
}

export async function createEvent(payload: EventPayload): Promise<ClubEvent> {
  const res = await fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ClubEvent;
}

export async function updateEvent(
  id: string,
  payload: Partial<EventPayload>,
): Promise<ClubEvent> {
  const res = await fetch(`/api/events/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as ClubEvent;
}

export async function deleteEvent(id: string): Promise<void> {
  const res = await fetch(`/api/events/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

