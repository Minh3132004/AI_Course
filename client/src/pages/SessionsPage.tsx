import { useCallback, useEffect, useState } from "react";
import {
  createSession,
  deleteSession,
  fetchSessions,
  updateSession,
} from "../api/sessions-api";
import { SessionCard } from "../components/SessionCard";
import { SessionForm } from "../components/SessionForm";
import type { SessionPayload, SessionStatus, StudySession } from "../types/session";

export function SessionsPage() {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<StudySession | null>(null);
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<SessionStatus | "">("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchSessions({
        course: courseFilter,
        status: statusFilter,
      });
      setSessions(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(payload: SessionPayload) {
    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await updateSession(editing.id, payload);
        setEditing(null);
      } else {
        await createSession(payload);
      }
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save session");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(session: StudySession) {
    if (!window.confirm(`Delete "${session.courseCode} – ${session.topic}"?`)) {
      return;
    }
    setLoadError(null);
    try {
      await deleteSession(session.id);
      if (editing?.id === session.id) setEditing(null);
      await load();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete session");
    }
  }

  return (
    <div className="container">
      <header className="page-header">
        <div>
          <h1>StudyCrew</h1>
          <p className="subtitle">Campus study sessions for FPT SE students</p>
        </div>
      </header>

      <SessionForm
        editing={editing}
        submitting={submitting}
        serverError={formError}
        onSubmit={handleSave}
        onCancelEdit={() => {
          setEditing(null);
          setFormError(null);
        }}
      />

      <section className="panel filter-bar" aria-label="Filter study sessions">
        <label className="field">
          <span>Filter by course</span>
          <input
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            placeholder="e.g. CSD201"
          />
        </label>
        <label className="field">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SessionStatus | "")}
          >
            <option value="">All statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="FULL">FULL</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </label>
        {(courseFilter || statusFilter) && (
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setCourseFilter("");
              setStatusFilter("");
            }}
          >
            Reset
          </button>
        )}
      </section>

      {loadError && (
        <p className="error-banner" role="alert">
          {loadError}
        </p>
      )}

      {loading ? (
        <p className="empty-state">Loading study sessions...</p>
      ) : sessions.length === 0 ? (
        <p className="empty-state">
          {courseFilter || statusFilter
            ? "No study sessions match your filter."
            : "No study sessions yet. Create the first one above!"}
        </p>
      ) : (
        <section className="sessions-grid" aria-label="Study sessions">
          {sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              onEdit={(s) => {
                setEditing(s);
                setFormError(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onDelete={(s) => void handleDelete(s)}
            />
          ))}
        </section>
      )}
    </div>
  );
}

