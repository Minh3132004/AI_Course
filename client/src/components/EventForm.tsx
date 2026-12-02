import { useEffect, useState, type SyntheticEvent } from "react";
import type { ClubEvent, EventCategory, EventPayload, EventStatus } from "../types/event";

interface EventFormProps {
  editing: ClubEvent | null;
  submitting: boolean;
  serverError: string | null;
  onSubmit: (payload: EventPayload) => Promise<void>;
  onCancelEdit: () => void;
}

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStartTime(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

export function EventForm({
  editing,
  submitting,
  serverError,
  onSubmit,
  onCancelEdit,
}: EventFormProps) {
  const [clubName, setClubName] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<EventCategory>("WORKSHOP");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState(defaultStartTime);
  const [capacity, setCapacity] = useState("50");
  const [status, setStatus] = useState<EventStatus>("PUBLISHED");
  const [description, setDescription] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (editing) {
      setClubName(editing.clubName);
      setTitle(editing.title);
      setCategory(editing.category);
      setLocation(editing.location);
      setStartsAt(toDatetimeLocal(editing.startsAt));
      setCapacity(String(editing.capacity));
      setStatus(editing.status);
      setDescription(editing.description);
      setValidationError(null);
    } else {
      setClubName("");
      setTitle("");
      setCategory("WORKSHOP");
      setLocation("");
      setStartsAt(defaultStartTime());
      setCapacity("50");
      setStatus("PUBLISHED");
      setDescription("");
      setValidationError(null);
    }
  }, [editing]);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);

    const cleanClub = clubName.trim();
    const cleanTitle = title.trim();
    const cleanLocation = location.trim();
    const cap = Number(capacity);

    if (cleanClub.length < 2 || cleanClub.length > 60) {
      setValidationError("Club name must be 2–60 characters (e.g. F-Code).");
      return;
    }
    if (!cleanTitle) {
      setValidationError("Title is required.");
      return;
    }
    if (cleanTitle.length > 120) {
      setValidationError("Title must be at most 120 characters.");
      return;
    }
    if (!cleanLocation) {
      setValidationError("Venue / location is required.");
      return;
    }
    if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
      setValidationError("Please choose a valid start date and time.");
      return;
    }
    if (!Number.isInteger(cap) || cap < 5 || cap > 500) {
      setValidationError("Capacity must be an integer between 5 and 500.");
      return;
    }

    await onSubmit({
      clubName: cleanClub,
      title: cleanTitle,
      category,
      location: cleanLocation,
      startsAt: new Date(startsAt).toISOString(),
      capacity: cap,
      status,
      description: description.trim(),
    });
  }

  const displayedError = validationError ?? serverError;

  return (
    <form className="panel event-form" onSubmit={handleSubmit} noValidate>
      <div className="form-header">
        <h2>{editing ? `Edit event (${editing.clubName})` : "Create club event"}</h2>
        {editing && (
          <button type="button" className="btn secondary" onClick={onCancelEdit}>
            Cancel edit
          </button>
        )}
      </div>

      {displayedError && (
        <p className="error-banner" role="alert">
          {displayedError}
        </p>
      )}

      <div className="form-grid">
        <label className="field">
          <span>Club name *</span>
          <input
            value={clubName}
            onChange={(e) => setClubName(e.target.value)}
            placeholder="e.g. F-Code, JS Club, F-Media"
          />
        </label>

        <label className="field">
          <span>Category *</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
            <option value="WORKSHOP">WORKSHOP</option>
            <option value="TALKSHOW">TALKSHOW</option>
            <option value="COMPETITION">COMPETITION</option>
            <option value="SOCIAL">SOCIAL</option>
          </select>
        </label>

        <label className="field field-wide">
          <span>Event title *</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Building Full-Stack Apps with AI Agents"
          />
        </label>

        <label className="field">
          <span>Venue / Link *</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Gamma Hall 301"
          />
        </label>

        <label className="field">
          <span>Start time *</span>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Capacity (5–500) *</span>
          <input
            type="number"
            min={5}
            max={500}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as EventStatus)}>
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="CLOSED">CLOSED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </label>

        <label className="field field-wide">
          <span>Description & agenda (optional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Speakers, prerequisites, bring laptop..."
          />
        </label>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn primary" disabled={submitting}>
          {submitting ? "Saving..." : editing ? "Save changes" : "Create event"}
        </button>
      </div>
    </form>
  );
}

