import { useEffect } from "react";
import type { AuthUser } from "../../types/auth";
import type { ClubEvent } from "../../types/event";

export interface EventDetailModalProps {
  event: ClubEvent | null;
  currentUser: AuthUser | null;
  registrationBusy?: boolean;
  onClose: () => void;
  onRegister?: (event: ClubEvent) => void;
  onCancelRegistration?: (event: ClubEvent) => void;
  onOpenAttendees?: (event: ClubEvent) => void;
  onOpenAiPromo?: (event: ClubEvent) => void;
  onSignIn?: () => void;
}

export function EventDetailModal({
  event,
  currentUser,
  registrationBusy = false,
  onClose,
  onRegister,
  onCancelRegistration,
  onOpenAttendees,
  onOpenAiPromo,
  onSignIn,
}: EventDetailModalProps) {
  const eventId = event?.id ?? null;

  useEffect(() => {
    if (!eventId) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [eventId, onClose]);

  if (!event) return null;

  const formattedDate = new Date(event.startsAt).toLocaleString(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  });

  const isOwner = Boolean(
    currentUser && event.organizerId && currentUser.id === event.organizerId,
  );

  const registeredCount = event.registeredCount ?? event._count?.registrations ?? 0;
  const safeCapacity = Math.max(event.capacity, 1);
  const fillPercent = Math.min(100, Math.round((registeredCount / safeCapacity) * 100));
  const isFull = event.status === "FULL" || registeredCount >= event.capacity;
  const isAlmostFull = !isFull && fillPercent >= 80;

  const isRegistered = Boolean(event.isRegistered);
  const isCheckedIn = event.myRegistrationStatus === "CHECKED_IN";
  const showRegisterAction = Boolean(
    currentUser &&
      (isRegistered || event.status === "PUBLISHED" || event.status === "FULL") &&
      (onRegister || onCancelRegistration),
  );

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog-wide event-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-modal-title"
      >
        <div className="modal-header">
          <div className="detail-modal-heading">
            <div className="badge-group">
              <span className="club-badge">{event.clubName}</span>
              <span className="category-badge">{event.category}</span>
              <span className={`status-badge status-${event.status.toLowerCase()}`}>
                {event.status}
              </span>
            </div>
            <h2 id="event-detail-modal-title">{event.title}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close event details"
          >
            &times;
          </button>
        </div>

        <dl className="detail-meta-grid">
          <div className="detail-meta-item">
            <dt>Date &amp; Time</dt>
            <dd>{formattedDate}</dd>
          </div>
          <div className="detail-meta-item">
            <dt>Venue</dt>
            <dd>{event.location}</dd>
          </div>
          <div className="detail-meta-item">
            <dt>Organizer</dt>
            <dd>{event.organizer ? event.organizer.name : "ClubHub Organizer"}</dd>
          </div>
          <div className="detail-meta-item">
            <dt>Club</dt>
            <dd>
              {event.club ? `${event.club.name} (${event.club.code})` : event.clubName}
            </dd>
          </div>
        </dl>

        <div className="capacity-block">
          <div className="capacity-header">
            <span className="capacity-label">Seat availability ({fillPercent}% filled)</span>
            <span className="capacity-count">
              <strong>{registeredCount}</strong> / {event.capacity}
              {isFull && <span className="capacity-full-tag">Full</span>}
            </span>
          </div>
          <div
            className="capacity-bar"
            role="progressbar"
            aria-label={`Detailed seat usage for ${event.title}`}
            aria-valuemin={0}
            aria-valuemax={event.capacity}
            aria-valuenow={registeredCount}
          >
            <div
              className={`capacity-bar-fill${
                isFull ? " is-full" : isAlmostFull ? " is-warning" : ""
              }`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>

        <section className="detail-description-box" aria-label="Event description">
          <h3 className="detail-section-title">About this event</h3>
          {event.description ? (
            <p className="detail-description-text">{event.description}</p>
          ) : (
            <p className="detail-description-text muted">
              No additional description was provided for this event.
            </p>
          )}
        </section>

        <div className="detail-footer">
          <div className="detail-primary-actions">
            {showRegisterAction && (
              <>
                {isRegistered ? (
                  <>
                    <span
                      className={`reg-status-badge reg-status-${
                        isCheckedIn ? "checked_in" : "registered"
                      }`}
                    >
                      {isCheckedIn ? "Checked In" : "Registered"}
                    </span>
                    {!isCheckedIn && event.status !== "COMPLETED" && onCancelRegistration && (
                      <button
                        type="button"
                        className="btn danger-outline btn-sm"
                        onClick={() => onCancelRegistration(event)}
                        disabled={registrationBusy}
                      >
                        {registrationBusy ? "Cancelling..." : "Cancel Registration"}
                      </button>
                    )}
                  </>
                ) : isFull ? (
                  <button type="button" className="btn secondary btn-sm" disabled>
                    Event Full
                  </button>
                ) : (
                  onRegister && (
                    <button
                      type="button"
                      className="btn primary btn-sm"
                      onClick={() => onRegister(event)}
                      disabled={registrationBusy}
                    >
                      {registrationBusy ? "Registering..." : "Register Seat"}
                    </button>
                  )
                )}
              </>
            )}

            {!currentUser && event.status === "PUBLISHED" && !isFull && onSignIn && (
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => {
                  onClose();
                  onSignIn();
                }}
              >
                Sign in to Register
              </button>
            )}

            {isOwner && (
              <>
                {onOpenAttendees && (
                  <button
                    type="button"
                    className="btn secondary btn-sm"
                    onClick={() => {
                      onClose();
                      onOpenAttendees(event);
                    }}
                  >
                    Attendees ({registeredCount})
                  </button>
                )}
                {onOpenAiPromo && (
                  <button
                    type="button"
                    className="btn ai-promo-btn btn-sm"
                    onClick={() => {
                      onClose();
                      onOpenAiPromo(event);
                    }}
                  >
                    AI Promo
                  </button>
                )}
              </>
            )}
          </div>

          <button type="button" className="btn secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
