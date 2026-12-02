export type EventCategory = "WORKSHOP" | "TALKSHOW" | "COMPETITION" | "SOCIAL";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "COMPLETED";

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
  createdAt: string;
  updatedAt: string;
}

export interface EventPayload {
  clubName: string;
  title: string;
  category: EventCategory;
  location: string;
  startsAt: string;
  capacity: number;
  status: EventStatus;
  description: string;
}

