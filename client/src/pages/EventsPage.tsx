import { useCallback, useEffect, useState } from "react";
import { createEvent, deleteEvent, fetchEvents, updateEvent } from "../api/events-api";
import { EventCard } from "../components/EventCard";
import { EventForm } from "../components/EventForm";
import type { ClubEvent, EventCategory, EventPayload, EventStatus } from "../types/event";

export function EventsPage() {
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [clubFilter, setClubFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | "">("");
  const [statusFilter, setStatusFilter] = useState<EventStatus | "">("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchEvents({
        club: clubFilter,
        category: categoryFilter,
        status: statusFilter,
      });
      setEvents(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, [clubFilter, categoryFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(payload: EventPayload) {
    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await updateEvent(editing.id, payload);
        setEditing(null);
      } else {
        await createEvent(payload);
      }
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save event");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(event: ClubEvent) {
    if (!window.confirm(`Delete "${event.clubName} – ${event.title}"?`)) {
      return;
    }
    setLoadError(null);
    try {
      await deleteEvent(event.id);
      if (editing?.id === event.id) setEditing(null);
      await load();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete event");
    }
  }

  const hasFilters = Boolean(clubFilter || categoryFilter || statusFilter);

  return (
    <div className="container">
      <header className="page-header">
        <div>
          <h1>ClubHub</h1>
          <p className="subtitle">University club &amp; event management portal (Nhom01)</p>
        </div>
        <div className="header-stats">
          <span>
            <strong>{events.length}</strong> events
          </span>
        </div>
      </header>

      <EventForm
        editing={editing}
        submitting={submitting}
        serverError={formError}
        onSubmit={handleSave}
        onCancelEdit={() => {
          setEditing(null);
          setFormError(null);
        }}
      />

      <section className="panel filter-bar" aria-label="Filter club events">
        <label className="field">
          <span>Filter by club</span>
          <input
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            placeholder="e.g. F-Code"
          />
        </label>
        <label className="field">
          <span>Category</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as EventCategory | "")}
          >
            <option value="">All categories</option>
            <option value="WORKSHOP">WORKSHOP</option>
            <option value="TALKSHOW">TALKSHOW</option>
            <option value="COMPETITION">COMPETITION</option>
            <option value="SOCIAL">SOCIAL</option>
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EventStatus | "")}
          >
            <option value="">All statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="CLOSED">CLOSED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </label>
        {hasFilters && (
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setClubFilter("");
              setCategoryFilter("");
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
        <p className="empty-state">Loading events...</p>
      ) : events.length === 0 ? (
        <p className="empty-state">
          {hasFilters
            ? "No events match your filter."
            : "No club events yet. Create the first one above!"}
        </p>
      ) : (
        <section className="events-grid" aria-label="Club events">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onEdit={(ev) => {
                setEditing(ev);
                setFormError(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onDelete={(ev) => void handleDelete(ev)}
            />
          ))}
        </section>
      )}
    </div>
  );
}

