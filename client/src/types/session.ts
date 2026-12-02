export type SessionStatus = "OPEN" | "FULL" | "COMPLETED";

export interface StudySession {
  id: string;
  courseCode: string;
  topic: string;
  hostName: string;
  location: string;
  startsAt: string;
  maxSeats: number;
  status: SessionStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionPayload {
  courseCode: string;
  topic: string;
  hostName: string;
  location: string;
  startsAt: string;
  maxSeats: number;
  status: SessionStatus;
  notes: string;
}

