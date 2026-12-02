import { z } from "zod";

const MAX_IMAGE_URL_LENGTH = 500;
const RELATIVE_IMAGE_PATH_REGEX = /^\/images\/[a-zA-Z0-9._-]+$/;

export function isSafeImageUrl(value: string): boolean {
  if (value.length === 0 || value.length > MAX_IMAGE_URL_LENGTH) {
    return false;
  }

  if (RELATIVE_IMAGE_PATH_REGEX.test(value)) {
    return !value.includes("..");
  }

  if (!value.startsWith("https://")) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

const imageUrlValueSchema = z
  .union([z.string(), z.null()])
  .transform((val) => {
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine(
    (val) => val === null || isSafeImageUrl(val),
    "Image URL must be a valid https:// URL or /images/<filename> path (max 500 characters)",
  );

export const optionalImageUrlSchema = imageUrlValueSchema.optional();
