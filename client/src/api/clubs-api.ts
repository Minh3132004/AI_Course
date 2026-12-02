import type { Club, ClubCategory, ClubPayload } from "../types/club";
import { apiFetch } from "./http";

export async function fetchClubs(filter?: {
  search?: string;
  category?: ClubCategory | "";
}): Promise<Club[]> {
  const params = new URLSearchParams();
  if (filter?.search?.trim()) params.set("search", filter.search.trim());
  if (filter?.category) params.set("category", filter.category);
  const query = params.toString();
  return apiFetch<Club[]>(query ? `/api/clubs?${query}` : "/api/clubs");
}

export async function createClub(payload: ClubPayload): Promise<Club> {
  return apiFetch<Club>("/api/clubs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateClub(id: string, payload: Partial<ClubPayload>): Promise<Club> {
  return apiFetch<Club>(`/api/clubs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteClub(id: string): Promise<void> {
  await apiFetch<void>(`/api/clubs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
