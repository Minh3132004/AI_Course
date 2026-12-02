import type {
  AiFeedbackSummary,
  EventBookmarkItem,
  EventCommentItem,
  EventFeedbackItem,
  EventFeedbackSummary,
} from "../types/community";
import type { ClubEvent } from "../types/event";
import { apiFetch } from "./http";

type BookmarksResponse =
  | ClubEvent[]
  | EventBookmarkItem[]
  | { bookmarks: Array<EventBookmarkItem | ClubEvent> }
  | { events: ClubEvent[] };

type CommentsResponse = EventCommentItem[] | { comments: EventCommentItem[] };
type CommentEnvelope = EventCommentItem | { comment: EventCommentItem };

interface RawFeedbackResponse {
  averageRating?: number;
  totalCount?: number;
  count?: number;
  feedbacks?: EventFeedbackItem[];
  items?: EventFeedbackItem[];
  myFeedback?: EventFeedbackItem | null;
}

interface RawAiFeedbackSummary {
  summary?: string;
  strengths?: string[];
  highlights?: string[];
  positives?: string[];
  improvements?: string[];
  suggestions?: string[];
  sentiment?: string;
  averageRating?: number;
  totalFeedbacks?: number;
  provider?: string;
  disclaimer?: string;
  generatedAt?: string;
}

function isBookmarkItem(item: EventBookmarkItem | ClubEvent): item is EventBookmarkItem {
  return "event" in item && typeof item.event === "object" && item.event !== null;
}

export async function bookmarkEvent(eventId: string): Promise<void> {
  await apiFetch<unknown>(`/api/events/${encodeURIComponent(eventId)}/bookmark`, {
    method: "POST",
  });
}

export async function removeEventBookmark(eventId: string): Promise<void> {
  await apiFetch<void>(`/api/events/${encodeURIComponent(eventId)}/bookmark`, {
    method: "DELETE",
  });
}

export async function fetchMyBookmarks(): Promise<ClubEvent[]> {
  const data = await apiFetch<BookmarksResponse>("/api/bookmarks");
  const rawList: Array<EventBookmarkItem | ClubEvent> = Array.isArray(data)
    ? data
    : "bookmarks" in data
      ? data.bookmarks
      : data.events;

  return rawList.map((entry) => (isBookmarkItem(entry) ? entry.event : entry));
}

export async function fetchEventComments(eventId: string): Promise<EventCommentItem[]> {
  const data = await apiFetch<CommentsResponse>(
    `/api/events/${encodeURIComponent(eventId)}/comments`,
  );
  return Array.isArray(data) ? data : data.comments;
}

export async function createEventComment(
  eventId: string,
  content: string,
): Promise<EventCommentItem> {
  const data = await apiFetch<CommentEnvelope>(
    `/api/events/${encodeURIComponent(eventId)}/comments`,
    {
      method: "POST",
      body: JSON.stringify({ content: content.trim() }),
    },
  );
  return "comment" in data ? data.comment : data;
}

export async function deleteEventComment(eventId: string, commentId: string): Promise<void> {
  await apiFetch<void>(
    `/api/events/${encodeURIComponent(eventId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: "DELETE",
    },
  );
}

export async function fetchEventFeedback(eventId: string): Promise<EventFeedbackSummary> {
  const data = await apiFetch<RawFeedbackResponse | EventFeedbackItem[]>(
    `/api/events/${encodeURIComponent(eventId)}/feedback`,
  );

  if (Array.isArray(data)) {
    const totalCount = data.length;
    const avg =
      totalCount > 0 ? data.reduce((sum, item) => sum + item.rating, 0) / totalCount : 0;
    return {
      averageRating: Number(avg.toFixed(2)),
      totalCount,
      feedbacks: data,
      myFeedback: null,
    };
  }

  const list = data.feedbacks ?? data.items ?? [];
  const totalCount = data.totalCount ?? data.count ?? list.length;
  const averageRating =
    typeof data.averageRating === "number"
      ? data.averageRating
      : totalCount > 0
        ? Number((list.reduce((sum, item) => sum + item.rating, 0) / totalCount).toFixed(2))
        : 0;

  return {
    averageRating,
    totalCount,
    feedbacks: list,
    myFeedback: data.myFeedback ?? null,
  };
}

export async function submitEventFeedback(
  eventId: string,
  payload: { rating: number; comment: string },
): Promise<EventFeedbackItem> {
  const data = await apiFetch<EventFeedbackItem | { feedback: EventFeedbackItem }>(
    `/api/events/${encodeURIComponent(eventId)}/feedback`,
    {
      method: "POST",
      body: JSON.stringify({
        rating: payload.rating,
        comment: payload.comment.trim(),
      }),
    },
  );
  return "feedback" in data ? data.feedback : data;
}

export async function generateAiFeedbackSummary(eventId: string): Promise<AiFeedbackSummary> {
  const raw = await apiFetch<RawAiFeedbackSummary>(
    `/api/events/${encodeURIComponent(eventId)}/ai-feedback-summary`,
    {
      method: "POST",
    },
  );
  return {
    summary: raw.summary ?? "No summary generated.",
    highlights: raw.strengths ?? raw.highlights ?? raw.positives ?? [],
    improvements: raw.improvements ?? raw.suggestions ?? [],
    sentiment: raw.sentiment,
    averageRating: raw.averageRating,
    totalFeedbacks: raw.totalFeedbacks,
    provider: raw.provider,
    disclaimer: raw.disclaimer,
    generatedAt: raw.generatedAt,
  };
}

export async function broadcastEventMessage(
  eventId: string,
  payload: { title: string; message: string },
): Promise<{ sentCount?: number; recipientCount?: number; message?: string }> {
  return apiFetch<{ sentCount?: number; recipientCount?: number; message?: string }>(
    `/api/events/${encodeURIComponent(eventId)}/broadcast`,
    {
      method: "POST",
      body: JSON.stringify({
        title: payload.title.trim(),
        message: payload.message.trim(),
      }),
    },
  );
}
