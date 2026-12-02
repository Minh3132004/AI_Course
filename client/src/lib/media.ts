import type { Club } from "../types/club";
import type { ClubEvent } from "../types/event";

export interface MediaPreset {
  id: string;
  label: string;
  url: string;
  tag: string;
}

export const HERO_CAMPUS_IMAGE = "/images/hero-campus.jpg";

export const EVENT_COVER_PRESETS: readonly MediaPreset[] = [
  {
    id: "workshop",
    label: "Workshop Lab",
    url: "/images/event-workshop.jpg",
    tag: "WORKSHOP",
  },
  {
    id: "hackathon",
    label: "Hackathon Arena",
    url: "/images/event-hackathon.jpg",
    tag: "COMPETITION",
  },
  {
    id: "talkshow",
    label: "Keynote Stage",
    url: "/images/event-talkshow.jpg",
    tag: "TALKSHOW",
  },
  {
    id: "media",
    label: "Creative Studio",
    url: "/images/event-media.jpg",
    tag: "MEDIA",
  },
  {
    id: "social",
    label: "Campus Gathering",
    url: "/images/event-social.jpg",
    tag: "SOCIAL",
  },
  {
    id: "campus",
    label: "Campus Courtyard",
    url: "/images/hero-campus.jpg",
    tag: "CAMPUS",
  },
] as const;

export const CLUB_BANNER_PRESETS: readonly MediaPreset[] = [
  {
    id: "club-tech",
    label: "Tech & Code Lab",
    url: "/images/club-tech.jpg",
    tag: "TECH",
  },
  {
    id: "club-creative",
    label: "Media & Arts Studio",
    url: "/images/club-creative.jpg",
    tag: "CREATIVE",
  },
  {
    id: "club-academic",
    label: "Academic Seminar",
    url: "/images/event-workshop.jpg",
    tag: "ACADEMIC",
  },
  {
    id: "club-community",
    label: "Campus Community",
    url: "/images/event-social.jpg",
    tag: "COMMUNITY",
  },
] as const;

export function getEventCoverImage(
  event: Pick<ClubEvent, "category" | "coverImageUrl"> & {
    clubName?: string;
    title?: string;
  },
): string {
  const custom = event.coverImageUrl?.trim();
  if (custom) {
    return custom;
  }

  const hint = `${event.clubName ?? ""} ${event.title ?? ""}`.toLowerCase();
  if (
    event.category === "WORKSHOP" &&
    (hint.includes("media") ||
      hint.includes("photo") ||
      hint.includes("film") ||
      hint.includes("design"))
  ) {
    return "/images/event-media.jpg";
  }

  switch (event.category) {
    case "WORKSHOP":
      return "/images/event-workshop.jpg";
    case "COMPETITION":
      return "/images/event-hackathon.jpg";
    case "TALKSHOW":
      return "/images/event-talkshow.jpg";
    case "SOCIAL":
      return "/images/event-social.jpg";
    default:
      return HERO_CAMPUS_IMAGE;
  }
}

export function getClubBannerImage(
  club: Pick<Club, "category" | "bannerImageUrl">,
): string {
  const custom = club.bannerImageUrl?.trim();
  if (custom) {
    return custom;
  }

  switch (club.category) {
    case "TECH":
      return "/images/club-tech.jpg";
    case "MEDIA":
    case "ARTS":
      return "/images/club-creative.jpg";
    case "ACADEMIC":
      return "/images/event-workshop.jpg";
    case "SPORTS":
      return "/images/event-social.jpg";
    default:
      return HERO_CAMPUS_IMAGE;
  }
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

