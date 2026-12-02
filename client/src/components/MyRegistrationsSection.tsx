import { useCallback, useEffect, useState } from "react";
import { fetchMyBookmarks, removeEventBookmark } from "../api/engagement-api";
import { cancelRegistration, fetchMyRegistrations } from "../api/registrations-api";
import { getEventCoverImage } from "../lib/media";
import type { AuthUser } from "../types/auth";
import type { ClubEvent, MyRegistrationItem } from "../types/event";
import { QrTicketBadge } from "./QrTicketBadge";

interface MyRegistrationsSectionProps {
  currentUser: AuthUser;
  refreshKey?: number;
  bookmarkedEvents?: ClubEvent[];
  onRegistrationCancelled?: () => Promise<void> | void;
  onRemoveBookmark?: (event: ClubEvent) => Promise<void> | void;
  onSelectEvent?: (event: ClubEvent) => void;
  onBrowseEvents?: () => void;
}

export function MyRegistrationsSection({
  currentUser,
  refreshKey = 0,
  bookmarkedEvents,
  onRegistrationCancelled,
  onRemoveBookmark,
  onSelectEvent,
  onBrowseEvents,
}: MyRegistrationsSectionProps) {
  const [registrations, setRegistrations] = useState<MyRegistrationItem[]>([]);
  const [localBookmarks, setLocalBookmarks] = useState<ClubEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingEventId, setCancellingEventId] = useState<string | null>(null);
  const [removingBookmarkId, setRemovingBookmarkId] = useState<string | null>(null);

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyRegistrations();
      setRegistrations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your registrations");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    if (bookmarkedEvents !== undefined) return;
    try {
      const list = await fetchMyBookmarks();
      setLocalBookmarks(list);
    } catch {
      // keep empty bookmarks if endpoint not yet populated
    }
  }, [bookmarkedEvents]);

  useEffect(() => {
    void loadRegistrations();
    void loadBookmarks();
  }, [loadRegistrations, loadBookmarks, currentUser.id, refreshKey]);

  const savedBookmarks = bookmarkedEvents ?? localBookmarks;

  async function handleCancel(item: MyRegistrationItem) {
    if (!window.confirm(`Cancel your registration for "${item.event.title}"?`)) {
      return;
    }

    setCancellingEventId(item.eventId);
    setError(null);
    try {
      await cancelRegistration(item.eventId);
      setRegistrations((prev) => prev.filter((row) => row.id !== item.id));
      await onRegistrationCancelled?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel registration");
    } finally {
      setCancellingEventId(null);
    }
  }

  async function handleRemoveBookmark(event: ClubEvent) {
    setRemovingBookmarkId(event.id);
    setError(null);
    try {
      if (onRemoveBookmark) {
        await onRemoveBookmark(event);
      } else {
        await removeEventBookmark(event.id);
        setLocalBookmarks((prev) => prev.filter((row) => row.id !== event.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove bookmark");
    } finally {
      setRemovingBookmarkId(null);
    }
  }

  return (
    <section aria-label="My registered events">
      <header className="page-header">
        <div>
          <h1>My Tickets</h1>
          <p className="subtitle">Events you have reserved a seat for across campus clubs</p>
        </div>
        <div className="header-stats">
          <span>
            <strong>{registrations.length}</strong>{" "}
            {registrations.length === 1 ? "ticket" : "tickets"}
          </span>
        </div>
      </header>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="empty-state">Loading your tickets...</p>
      ) : registrations.length === 0 ? (
        <div className="panel empty-state">
          <p>You haven&apos;t registered for any events yet.</p>
          {onBrowseEvents && (
            <button type="button" className="btn primary" onClick={onBrowseEvents}>
              Browse Events
            </button>
          )}
        </div>
      ) : (
        <div className="events-grid">
          {registrations.map((item) => {
            const { event } = item;
            const isCheckedIn = item.status === "CHECKED_IN";
            const isWaitlisted = item.status === "WAITLIST";
            const isCancelling = cancellingEventId === item.eventId;
            const canCancel = !isCheckedIn && event.status !== "COMPLETED";

            const statusLabel = isCheckedIn
              ? "Checked In"
              : isWaitlisted
                ? "Waitlisted"
                : "Registered";

            const startsAtFormatted = new Date(event.startsAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            });
            const registeredAtFormatted = new Date(item.createdAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            });

            const ticketCode = item.ticketCode ?? item.id;
            const coverUrl = getEventCoverImage(event);

            return (
              <article key={item.id} className="panel event-card ticket-card">
                <div className="ticket-card-media">
                  <img
                    src={coverUrl}
                    alt={event.title}
                    className="event-card-img"
                    loading="lazy"
                  />
                  <div className="media-overlay-top">
                    <div className="badge-group">
                      <span className="club-badge">{event.clubName}</span>
                      <span className="category-badge">{event.category}</span>
                    </div>
                    <span
                      className={`reg-status-badge reg-status-${item.status.toLowerCase()}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                </div>

                <div className="event-card-body">
                  <h3 className="card-title">{event.title}</h3>

                  <dl className="card-meta">
                    <div>
                      <dt>When</dt>
                      <dd>{startsAtFormatted}</dd>
                    </div>
                    <div>
                      <dt>Venue</dt>
                      <dd>{event.location}</dd>
                    </div>
                    <div>
                      <dt>Event Status</dt>
                      <dd>
                        <span
                          className={`status-badge status-${event.status.toLowerCase()}`}
                        >
                          {event.status}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt>Booked On</dt>
                      <dd>{registeredAtFormatted}</dd>
                    </div>
                  </dl>

                  <QrTicketBadge
                    ticketCode={ticketCode}
                    eventTitle={event.title}
                    compact
                  />

                  <div className="card-actions ticket-actions">
                    {canCancel ? (
                      <button
                        type="button"
                        className="btn danger-outline btn-sm"
                        onClick={() => void handleCancel(item)}
                        disabled={isCancelling}
                        aria-label={`Cancel registration for ${event.title}`}
                      >
                        {isCancelling ? "Cancelling..." : "Cancel Registration"}
                      </button>
                    ) : (
                      <span className="ticket-locked-note">
                        {isCheckedIn ? "Checked in at the door" : "Event completed"}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="saved-bookmarks-section" aria-label="Saved bookmarks">
        <div className="saved-bookmarks-header">
          <h2>Saved Bookmarks</h2>
          <span className="header-stats">
            <strong>{savedBookmarks.length}</strong> saved
          </span>
        </div>

        {savedBookmarks.length === 0 ? (
          <p className="panel empty-state bookmarks-empty">
            No bookmarked events yet. Click the ★ button on any event card to save it for later.
          </p>
        ) : (
          <ul className="bookmarks-list">
            {savedBookmarks.map((ev) => {
              const formattedDate = new Date(ev.startsAt).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              });
              const coverUrl = getEventCoverImage(ev);
              return (
                <li key={ev.id} className="panel bookmark-row">
                  <div className="bookmark-row-lead">
                    <img
                      src={coverUrl}
                      alt={ev.title}
                      className="bookmark-row-thumb"
                      loading="lazy"
                    />
                    <div className="bookmark-row-info">
                      <div className="badge-group">
                        <span className="club-badge">{ev.clubName}</span>
                        <span className="category-badge">{ev.category}</span>
                        <span className={`status-badge status-${ev.status.toLowerCase()}`}>
                          {ev.status}
                        </span>
                      </div>
                      <strong className="bookmark-row-title">{ev.title}</strong>
                      <span className="bookmark-row-meta">
                        {formattedDate} &middot; {ev.location}
                      </span>
                    </div>
                  </div>
                  <div className="bookmark-row-actions">
                    {onSelectEvent && (
                      <button
                        type="button"
                        className="btn secondary btn-sm"
                        onClick={() => onSelectEvent(ev)}
                      >
                        Details
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn danger-outline btn-sm"
                      onClick={() => void handleRemoveBookmark(ev)}
                      disabled={removingBookmarkId === ev.id}
                      aria-label={`Remove bookmark for ${ev.title}`}
                    >
                      {removingBookmarkId === ev.id ? "Removing..." : "Remove"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
