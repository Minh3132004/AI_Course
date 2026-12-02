import type { AuthUser } from "../types/auth";
import type { ClubEvent } from "../types/event";

interface EventCardProps {
  event: ClubEvent;
  currentUser: AuthUser | null;
  registrationBusy?: boolean;
  onEdit: (event: ClubEvent) => void;
  onDelete: (event: ClubEvent) => void;
  onRegister?: (event: ClubEvent) => void;
  onCancelRegistration?: (event: ClubEvent) => void;
  onOpenAttendees?: (event: ClubEvent) => void;
  onOpenAiPromo?: (event: ClubEvent) => void;
  onSelectDetails?: (event: ClubEvent) => void;
}

export function EventCard({
  event,
  currentUser,
  registrationBusy = false,
  onEdit,
  onDelete,
  onRegister,
  onCancelRegistration,
  onOpenAttendees,
  onOpenAiPromo,
  onSelectDetails,
}: EventCardProps) {
  const formattedDate = new Date(event.startsAt).toLocaleString(undefined, {
    dateStyle: "medium",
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
    <article className="panel event-card">
      <div className="card-top">
        <div className="badge-group">
          <span className="club-badge">{event.clubName}</span>
          <span className="category-badge">{event.category}</span>
        </div>
        <span className={`status-badge status-${event.status.toLowerCase()}`}>
          {event.status}
        </span>
      </div>

      <h3 className="card-title">{event.title}</h3>

      <dl className="card-meta">
        <div>
          <dt>When</dt>
          <dd>{formattedDate}</dd>
        </div>
        <div>
          <dt>Venue</dt>
          <dd>{event.location}</dd>
        </div>
        {event.organizer && (
          <div className="card-meta-wide">
            <dt>Organizer</dt>
            <dd>{event.organizer.name}</dd>
          </div>
        )}
      </dl>

      <div className="capacity-block">
        <div className="capacity-header">
          <span className="capacity-label">Seats</span>
          <span className="capacity-count">
            <strong>{registeredCount}</strong> / {event.capacity}
            {isFull && <span className="capacity-full-tag">Full</span>}
          </span>
        </div>
        <div
          className="capacity-bar"
          role="progressbar"
          aria-label={`Seat usage for ${event.title}`}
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

      {event.description && <p className="card-description">{event.description}</p>}

      {(showRegisterAction || isOwner || onSelectDetails) && (
        <div className="card-footer">
          {showRegisterAction && (
            <div className="registration-bar">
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
                      aria-label={`Cancel registration for ${event.title}`}
                    >
                      {registrationBusy ? "Cancelling..." : "Cancel Registration"}
                    </button>
                  )}
                </>
              ) : isFull ? (
                <button
                  type="button"
                  className="btn secondary btn-sm btn-full-width"
                  disabled
                  aria-label={`${event.title} is full`}
                >
                  Event Full
                </button>
              ) : (
                onRegister && (
                  <button
                    type="button"
                    className="btn primary btn-sm btn-full-width"
                    onClick={() => onRegister(event)}
                    disabled={registrationBusy}
                    aria-label={`Register for ${event.title}`}
                  >
                    {registrationBusy ? "Registering..." : "Register Seat"}
                  </button>
                )
              )}
            </div>
          )}

          {(isOwner || onSelectDetails) && (
            <div className="card-actions organizer-actions">
              {onSelectDetails && (
                <button
                  type="button"
                  className="btn secondary btn-sm"
                  onClick={() => onSelectDetails(event)}
                  aria-label={`View details for ${event.title}`}
                >
                  Details
                </button>
              )}
              {isOwner && (
                <>
                  {onOpenAiPromo && (
                    <button
                      type="button"
                      className="btn ai-promo-btn btn-sm"
                      onClick={() => onOpenAiPromo(event)}
                      aria-label={`AI Promo for ${event.title}`}
                    >
                      AI Promo
                    </button>
                  )}
                  {onOpenAttendees && (
                    <button
                      type="button"
                      className="btn secondary btn-sm"
                      onClick={() => onOpenAttendees(event)}
                      aria-label={`View attendees for ${event.title} (${registeredCount})`}
                    >
                      Attendees ({registeredCount})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn secondary btn-sm"
                    onClick={() => onEdit(event)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn danger btn-sm"
                    onClick={() => onDelete(event)}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
