import type { ClubEvent } from "../types/event";

interface EventCardProps {
  event: ClubEvent;
  onEdit: (event: ClubEvent) => void;
  onDelete: (event: ClubEvent) => void;
}

export function EventCard({ event, onEdit, onDelete }: EventCardProps) {
  const formattedDate = new Date(event.startsAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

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
        <div>
          <dt>Capacity</dt>
          <dd>{event.capacity} seats</dd>
        </div>
      </dl>

      {event.description && <p className="card-description">{event.description}</p>}

      <div className="card-actions">
        <button type="button" className="btn secondary" onClick={() => onEdit(event)}>
          Edit
        </button>
        <button type="button" className="btn danger" onClick={() => onDelete(event)}>
          Delete
        </button>
      </div>
    </article>
  );
}

