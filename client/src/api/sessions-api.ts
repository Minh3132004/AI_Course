import type { SessionPayload, SessionStatus, StudySession } from "../types/session";

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body && typeof body.error === "string") return body.error;
  } catch {
    // ignore non-JSON body
  }
  return `Request failed (${res.status})`;
}

export async function fetchSessions(filter?: {
  course?: string;
  status?: SessionStatus | "";
}): Promise<StudySession[]> {
  const params = new URLSearchParams();
  if (filter?.course?.trim()) params.set("course", filter.course.trim());
  if (filter?.status) params.set("status", filter.status);
  const query = params.toString();
  const res = await fetch(query ? `/api/sessions?${query}` : "/api/sessions");
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as StudySession[];
}

export async function createSession(payload: SessionPayload): Promise<StudySession> {
  const res = await fetch("/api/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as StudySession;
}

export async function updateSession(
  id: string,
  payload: Partial<SessionPayload>,
): Promise<StudySession> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as StudySession;
}

export async function deleteSession(id: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

