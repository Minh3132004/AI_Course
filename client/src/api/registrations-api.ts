import type {
  EventRegistrationItem,
  MyRegistrationItem,
  RegistrationStatus,
} from "../types/event";
import { ApiError, apiFetch, getStoredToken, resolveApiUrl } from "./http";

type EventRegistrationsResponse =
  | EventRegistrationItem[]
  | { registrations: EventRegistrationItem[] };

type MyRegistrationsResponse =
  | MyRegistrationItem[]
  | { registrations: MyRegistrationItem[] };

type RegistrationEnvelope =
  | EventRegistrationItem
  | { registration: EventRegistrationItem };

export async function registerForEvent(
  eventId: string,
  options?: { joinWaitlist?: boolean },
): Promise<EventRegistrationItem> {
  const init: RequestInit = {
    method: "POST",
  };
  if (options?.joinWaitlist !== undefined) {
    init.body = JSON.stringify({ joinWaitlist: options.joinWaitlist });
  }
  const data = await apiFetch<RegistrationEnvelope>(
    `/api/events/${encodeURIComponent(eventId)}/register`,
    init,
  );
  return "registration" in data ? data.registration : data;
}

export async function checkInByQrCode(
  eventId: string,
  ticketCode: string,
): Promise<EventRegistrationItem> {
  const data = await apiFetch<RegistrationEnvelope>(
    `/api/events/${encodeURIComponent(eventId)}/checkin-qr`,
    {
      method: "POST",
      body: JSON.stringify({ ticketCode: ticketCode.trim() }),
    },
  );
  return "registration" in data ? data.registration : data;
}

export async function cancelRegistration(eventId: string): Promise<void> {
  await apiFetch<void>(`/api/events/${encodeURIComponent(eventId)}/register`, {
    method: "DELETE",
  });
}

export async function fetchEventRegistrations(
  eventId: string,
): Promise<EventRegistrationItem[]> {
  const data = await apiFetch<EventRegistrationsResponse>(
    `/api/events/${encodeURIComponent(eventId)}/registrations`,
  );
  return Array.isArray(data) ? data : data.registrations;
}

export async function toggleAttendeeCheckIn(
  eventId: string,
  registrationId: string,
  status: RegistrationStatus,
): Promise<EventRegistrationItem> {
  return apiFetch<EventRegistrationItem>(
    `/api/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}/checkin`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

function extractFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const match = /filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i.exec(contentDisposition);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1].trim());
    } catch {
      return match[1].trim();
    }
  }
  return fallback;
}

export async function downloadAttendeesCsv(
  eventId: string,
  fallbackFileName?: string,
): Promise<void> {
  const headers = new Headers({
    Accept: "text/csv",
  });
  const token = getStoredToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(
    resolveApiUrl(`/api/events/${encodeURIComponent(eventId)}/registrations/export`),
    {
      method: "GET",
      headers,
    },
  );

  if (!res.ok) {
    let message = `Failed to export CSV (${res.status})`;
    try {
      const body = (await res.json()) as { error?: unknown };
      if (body && typeof body.error === "string" && body.error.trim().length > 0) {
        message = body.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(message, res.status);
  }

  const blob = await res.blob();
  const filename = extractFilename(
    res.headers.get("content-disposition"),
    fallbackFileName ?? `attendees-${eventId}.csv`,
  );

  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(objectUrl);
}

export async function fetchMyRegistrations(): Promise<MyRegistrationItem[]> {
  const data = await apiFetch<MyRegistrationsResponse>("/api/me/registrations");
  return Array.isArray(data) ? data : data.registrations;
}
