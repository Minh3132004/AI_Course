export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "COMPLETED";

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
  organizerId?: string | null;
  clubId?: string | null;
  organizer?: EventOrganizer | null;
  club?: EventClubRef | null;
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
}
