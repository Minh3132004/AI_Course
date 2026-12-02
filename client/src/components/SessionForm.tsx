import { useEffect, useState, type SyntheticEvent } from "react";
import type { SessionPayload, SessionStatus, StudySession } from "../types/session";

interface SessionFormProps {
  editing: StudySession | null;
  submitting: boolean;
  serverError: string | null;
  onSubmit: (payload: SessionPayload) => Promise<void>;
  onCancelEdit: () => void;
}

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStartTime(): string {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

export function SessionForm({
  editing,
  submitting,
  serverError,
  onSubmit,
  onCancelEdit,
}: SessionFormProps) {
  const [courseCode, setCourseCode] = useState("");
  const [topic, setTopic] = useState("");
  const [hostName, setHostName] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState(defaultStartTime);
  const [maxSeats, setMaxSeats] = useState("4");
  const [status, setStatus] = useState<SessionStatus>("OPEN");
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (editing) {
      setCourseCode(editing.courseCode);
      setTopic(editing.topic);
      setHostName(editing.hostName);
      setLocation(editing.location);
      setStartsAt(toDatetimeLocal(editing.startsAt));
      setMaxSeats(String(editing.maxSeats));
      setStatus(editing.status);
      setNotes(editing.notes);
      setValidationError(null);
    } else {
      setCourseCode("");
      setTopic("");
      setHostName("");
      setLocation("");
      setStartsAt(defaultStartTime());
      setMaxSeats("4");
      setStatus("OPEN");
      setNotes("");
      setValidationError(null);
    }
  }, [editing]);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);

    const code = courseCode.trim().toUpperCase();
    const cleanTopic = topic.trim();
    const cleanHost = hostName.trim();
    const cleanLoc = location.trim();
    const seats = Number(maxSeats);

    if (code.length < 2 || code.length > 12) {
      setValidationError("Course code must be 2–12 characters (e.g. CSD201).");
      return;
    }
    if (!cleanTopic) {
      setValidationError("Topic is required.");
      return;
    }
    if (cleanTopic.length > 120) {
      setValidationError("Topic must be at most 120 characters.");
      return;
    }
    if (!cleanHost) {
      setValidationError("Host name is required.");
      return;
    }
    if (!cleanLoc) {
      setValidationError("Location is required.");
      return;
    }
    if (!startsAt || Number.isNaN(Date.parse(startsAt))) {
      setValidationError("Please choose a valid start date and time.");
      return;
    }
    if (!Number.isInteger(seats) || seats < 2 || seats > 12) {
      setValidationError("Max seats must be an integer between 2 and 12.");
      return;
    }

    await onSubmit({
      courseCode: code,
      topic: cleanTopic,
      hostName: cleanHost,
      location: cleanLoc,
      startsAt: new Date(startsAt).toISOString(),
      maxSeats: seats,
      status,
      notes: notes.trim(),
    });
  }

  const displayedError = validationError ?? serverError;

  return (
    <form className="panel session-form" onSubmit={handleSubmit} noValidate>
      <div className="form-header">
        <h2>{editing ? `Edit session (${editing.courseCode})` : "Create a study session"}</h2>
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
          <span>Course code *</span>
          <input
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            placeholder="e.g. CSD201"
          />
        </label>

        <label className="field">
          <span>Host name *</span>
          <input
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            placeholder="e.g. Minh"
          />
        </label>

        <label className="field field-wide">
          <span>Topic *</span>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Binary Search Tree & Recursion PE prep"
          />
        </label>

        <label className="field">
          <span>Location / Link *</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Library Room 204 or Google Meet"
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
          <span>Max seats (2–12) *</span>
          <input
            type="number"
            min={2}
            max={12}
            value={maxSeats}
            onChange={(e) => setMaxSeats(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
            <option value="OPEN">OPEN</option>
            <option value="FULL">FULL</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </label>

        <label className="field field-wide">
          <span>Agenda / Notes (optional)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bring laptop & past PE papers..."
          />
        </label>
      </div>

      <div className="form-actions">
        <button type="submit" className="btn primary" disabled={submitting}>
          {submitting ? "Saving..." : editing ? "Save changes" : "Create session"}
        </button>
      </div>
    </form>
  );
}

