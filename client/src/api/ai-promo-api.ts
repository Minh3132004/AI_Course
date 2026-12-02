import type { AiChecklistItem, AiPromoData, AiPromoProvider, PromoTone } from "../types/event";
import { apiFetch } from "./http";

const DEFAULT_DISCLAIMER = "AI-generated draft - review before publishing.";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPromoProvider(value: unknown): value is AiPromoProvider {
  return value === "anthropic" || value === "openai" || value === "local-template";
}

function normalizeChecklist(raw: unknown): AiChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  const items: AiChecklistItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (typeof entry === "string" && entry.trim()) {
      items.push({
        id: `chk-${i + 1}`,
        task: entry.trim(),
        owner: "Organizer",
        done: false,
      });
    } else if (isRecord(entry)) {
      const taskText =
        typeof entry.task === "string"
          ? entry.task.trim()
          : typeof entry.text === "string"
            ? entry.text.trim()
            : typeof entry.label === "string"
              ? entry.label.trim()
              : "";
      if (taskText) {
        const idText =
          typeof entry.id === "string" && entry.id.trim().length > 0
            ? entry.id.trim()
            : `chk-${i + 1}`;
        const ownerText =
          typeof entry.owner === "string" && entry.owner.trim().length > 0
            ? entry.owner.trim()
            : "Organizer";
        items.push({
          id: idText,
          task: taskText,
          owner: ownerText,
          done: Boolean(entry.done ?? entry.completed ?? false),
        });
      }
    }
  }
  return items;
}

function normalizeHashtags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
    .map((tag) => {
      const trimmed = tag.trim();
      return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
    });
}

export function normalizeAiPromo(raw: unknown): AiPromoData | null {
  if (!isRecord(raw)) return null;

  let candidate: unknown = raw;
  if (isRecord(raw.promo)) {
    candidate = raw.promo;
  } else if (isRecord(raw.aiPromo)) {
    candidate = raw.aiPromo;
  } else if (typeof raw.aiPromoJson === "string") {
    return parseAiPromoJson(raw.aiPromoJson);
  }

  if (!isRecord(candidate) || typeof candidate.socialPost !== "string") {
    return null;
  }

  const disclaimer =
    typeof candidate.disclaimer === "string" && candidate.disclaimer.trim().length > 0
      ? candidate.disclaimer.trim()
      : typeof raw.disclaimer === "string" && raw.disclaimer.trim().length > 0
        ? raw.disclaimer.trim()
        : DEFAULT_DISCLAIMER;

  const provider: AiPromoProvider = isPromoProvider(candidate.provider)
    ? candidate.provider
    : "local-template";

  const generatedAt =
    typeof candidate.generatedAt === "string" && candidate.generatedAt.trim().length > 0
      ? candidate.generatedAt.trim()
      : new Date().toISOString();

  return {
    socialPost: candidate.socialPost,
    hashtags: normalizeHashtags(candidate.hashtags),
    checklist: normalizeChecklist(candidate.checklist),
    disclaimer,
    provider,
    generatedAt,
  };
}

export function parseAiPromoJson(raw: string | null | undefined): AiPromoData | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return normalizeAiPromo(parsed);
  } catch {
    return null;
  }
}

export async function generateAiPromo(
  eventId: string,
  tone: PromoTone = "energetic",
): Promise<AiPromoData> {
  const data = await apiFetch<unknown>(
    `/api/events/${encodeURIComponent(eventId)}/ai-promo`,
    {
      method: "POST",
      body: JSON.stringify({ tone }),
    },
  );

  const normalized = normalizeAiPromo(data);
  if (!normalized) {
    throw new Error("Unexpected response from AI promo generator.");
  }
  return normalized;
}

export async function saveAiPromo(
  eventId: string,
  promo: AiPromoData,
): Promise<AiPromoData> {
  const data = await apiFetch<unknown>(
    `/api/events/${encodeURIComponent(eventId)}/ai-promo`,
    {
      method: "PUT",
      body: JSON.stringify(promo),
    },
  );

  return normalizeAiPromo(data) ?? promo;
}
