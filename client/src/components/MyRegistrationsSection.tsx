import { useCallback, useEffect, useState } from "react";
import { cancelRegistration, fetchMyRegistrations } from "../api/registrations-api";
import type { AuthUser } from "../types/auth";
import type { MyRegistrationItem } from "../types/event";

interface MyRegistrationsSectionProps {
  currentUser: AuthUser;
  refreshKey?: number;
  onRegistrationCancelled?: () => Promise<void> | void;
  onBrowseEvents?: () => void;
}

export function MyRegistrationsSection({
  currentUser,
  refreshKey = 0,
  onRegistrationCancelled,
  onBrowseEvents,
}: MyRegistrationsSectionProps) {
  const [registrations, setRegistrations] = useState<MyRegistrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingEventId, setCancellingEventId] = useState<string | null>(null);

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

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations, currentUser.id, refreshKey]);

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
            <button
              type="button"
              className="btn primary"
              onClick={onBrowseEvents}
            >
              Browse Events
            </button>
          )}
        </div>
      ) : (
        <div className="events-grid">
          {registrations.map((item) => {
            const { event } = item;
            const isCheckedIn = item.status === "CHECKED_IN";
            const isCancelling = cancellingEventId === item.eventId;
            const canCancel = !isCheckedIn && event.status !== "COMPLETED";

            const startsAtFormatted = new Date(event.startsAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            });
            const registeredAtFormatted = new Date(item.createdAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            });

            return (
              <article key={item.id} className="panel event-card ticket-card">
                <div className="card-top">
                  <div className="badge-group">
                    <span className="club-badge">{event.clubName}</span>
                    <span className="category-badge">{event.category}</span>
                  </div>
                  <span
                    className={`reg-status-badge reg-status-${item.status.toLowerCase()}`}
                  >
                    {isCheckedIn ? "Checked In" : "Registered"}
                  </span>
                </div>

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
                      {isCheckedIn
                        ? "Checked in at the door"
                        : "Event completed"}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
