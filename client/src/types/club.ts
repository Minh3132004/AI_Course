export type ClubCategory = "TECH" | "MEDIA" | "ARTS" | "SPORTS" | "ACADEMIC";

export interface ClubOwner {
  id: string;
  name: string;
  email: string;
}

export interface Club {
  id: string;
  name: string;
  code: string;
  category: ClubCategory;
  description: string;
  ownerId: string;
  owner?: ClubOwner | null;
  _count?: {
    events: number;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface ClubPayload {
  name: string;
  code: string;
  category: ClubCategory;
  description: string;
}
