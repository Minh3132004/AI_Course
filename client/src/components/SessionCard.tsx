import type { StudySession } from "../types/session";

interface SessionCardProps {
  session: StudySession;
  onEdit: (session: StudySession) => void;
  onDelete: (session: StudySession) => void;
}

export function SessionCard({ session, onEdit, onDelete }: SessionCardProps) {
  const formattedDate = new Date(session.startsAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <article className="panel session-card">
      <div className="card-top">
        <span className="course-badge">{session.courseCode}</span>
        <span className={`status-badge status-${session.status.toLowerCase()}`}>
          {session.status}
        </span>
      </div>

      <h3 className="card-topic">{session.topic}</h3>

      <dl className="card-meta">
        <div>
          <dt>Host</dt>
          <dd>{session.hostName}</dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>{formattedDate}</dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{session.location}</dd>
        </div>
        <div>
          <dt>Seats</dt>
          <dd>Max {session.maxSeats}</dd>
        </div>
      </dl>

      {session.notes && <p className="card-notes">{session.notes}</p>}

      <div className="card-actions">
        <button type="button" className="btn secondary" onClick={() => onEdit(session)}>
          Edit
        </button>
        <button type="button" className="btn danger" onClick={() => onDelete(session)}>
          Delete
        </button>
      </div>
    </article>
  );
}

