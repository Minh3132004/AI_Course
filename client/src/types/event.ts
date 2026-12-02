export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "FULL" | "CLOSED" | "COMPLETED";
export type RegistrationStatus = "REGISTERED" | "CHECKED_IN" | "WAITLIST";
export type PromoTone = "energetic" | "professional" | "casual";
export type AiPromoProvider = "anthropic" | "openai" | "local-template";

export interface AiChecklistItem {
  id: string;
  task: string;
  owner: string;
  done: boolean;
}

export interface AiPromoData {
  socialPost: string;
  hashtags: string[];
  checklist: AiChecklistItem[];
  disclaimer: string;
  provider: AiPromoProvider;
  generatedAt: string;
}

export interface EventOrganizer {
  id: string;
  name: string;
  email: string;
}

export interface EventClubRef {
  id: string;
  name: string;
  code: string;
}

export interface ClubEvent {
  id: string;
  clubName: string;
  title: string;
  category: EventCategory;
  location: string;
  startsAt: string;
  capacity: number;
  status: EventStatus;
  description: string;
  coverImageUrl?: string | null;
  aiPromoJson?: string | null;
  organizerId?: string | null;
  clubId?: string | null;
  organizer?: EventOrganizer | null;
  club?: EventClubRef | null;
  _count?: {
    registrations: number;
  };
  registeredCount?: number;
  waitlistCount?: number;
  isRegistered?: boolean;
  isBookmarked?: boolean;
  myRegistrationStatus?: RegistrationStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventPayload {
  clubName: string;
  clubId?: string | null;
  title: string;
  category: EventCategory;
  location: string;
  startsAt: string;
  capacity: number;
  status: EventStatus;
  description: string;
  coverImageUrl?: string | null;
}

export interface RegistrationUser {
  id: string;
  name: string;
  email: string;
  role?: string;
}

export interface EventRegistrationItem {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  ticketCode?: string;
  createdAt: string;
  user: RegistrationUser;
}

export interface MyRegistrationItem {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  ticketCode?: string;
  createdAt: string;
  event: ClubEvent;
}
