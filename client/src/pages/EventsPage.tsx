import { useCallback, useEffect, useRef, useState } from "react";
import { fetchClubs } from "../api/clubs-api";
import { createEvent, deleteEvent, fetchEvents, updateEvent } from "../api/events-api";
import { cancelRegistration, registerForEvent } from "../api/registrations-api";
import { AiPromoModal } from "../components/AiPromoModal";
import { AttendeesModal } from "../components/AttendeesModal";
import { AuthModal, type AuthModalMode } from "../components/AuthModal";
import { ClubSection } from "../components/ClubSection";
import { EventCard } from "../components/EventCard";
import { EventForm } from "../components/EventForm";
import { DashboardHero } from "../components/generated/DashboardHero";
import { EventDetailModal } from "../components/generated/EventDetailModal";
import { MyRegistrationsSection } from "../components/MyRegistrationsSection";
import { useAuth } from "../context/AuthContext";
import type { Club } from "../types/club";
import type {
  AiPromoData,
  ClubEvent,
  EventCategory,
  EventPayload,
  EventStatus,
} from "../types/event";

type ActiveTab = "events" | "clubs" | "tickets";

export function EventsPage() {
  const { user, loading: authLoading, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>("events");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("signin");

  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [createResetKey, setCreateResetKey] = useState(0);
  const [clubFilter, setClubFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | "">("");
  const [statusFilter, setStatusFilter] = useState<EventStatus | "">("");

  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [detailEventId, setDetailEventId] = useState<string | null>(null);
  const [attendeesEvent, setAttendeesEvent] = useState<ClubEvent | null>(null);
  const [activeAiPromoEvent, setActiveAiPromoEvent] = useState<ClubEvent | null>(null);
  const [ticketsRefreshKey, setTicketsRefreshKey] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const eventFormSectionRef = useRef<HTMLDivElement | null>(null);

  const isOrganizer = user?.role === "ORGANIZER";
  const currentUserId = user?.id ?? null;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadEvents = useCallback(async () => {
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

  const loadClubs = useCallback(async () => {
    try {
      const data = await fetchClubs();
      setClubs(data);
    } catch {
      // keep existing clubs list if request fails
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents, currentUserId]);

  useEffect(() => {
    void loadClubs();
  }, [loadClubs]);

  useEffect(() => {
    if (!isOrganizer && editing) {
      setEditing(null);
      setFormError(null);
    }
  }, [isOrganizer, editing]);

  useEffect(() => {
    if (!user) {
      if (activeTab === "tickets") {
        setActiveTab("events");
      }
      setAttendeesEvent(null);
      setActiveAiPromoEvent(null);
    }
  }, [user, activeTab]);

  function openAuth(mode: AuthModalMode) {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }

  function handleLogout() {
    logout();
    setEditing(null);
    setFormError(null);
    setAttendeesEvent(null);
    setActiveAiPromoEvent(null);
    setActiveTab("events");
    showToast("Signed out.");
  }

  function handleJumpToCreateEvent() {
    setEditing(null);
    setFormError(null);
    const container = eventFormSectionRef.current;
    if (!container) return;
    container.scrollIntoView({ behavior: "smooth", block: "start" });
    const firstInput = container.querySelector<HTMLElement>("input, select, textarea");
    firstInput?.focus();
  }

  async function handleSave(payload: EventPayload) {
    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await updateEvent(editing.id, payload);
        setEditing(null);
        showToast(`Event "${payload.title}" updated.`);
      } else {
        await createEvent(payload);
        setCreateResetKey((prev) => prev + 1);
        showToast(`Event "${payload.title}" created.`);
      }
      await loadEvents();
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
      if (detailEventId === event.id) setDetailEventId(null);
      if (attendeesEvent?.id === event.id) setAttendeesEvent(null);
      if (activeAiPromoEvent?.id === event.id) setActiveAiPromoEvent(null);
      await loadEvents();
      setTicketsRefreshKey((prev) => prev + 1);
      showToast(`Event "${event.title}" deleted.`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete event");
    }
  }

  async function handleRegister(event: ClubEvent) {
    setBusyEventId(event.id);
    setLoadError(null);
    try {
      await registerForEvent(event.id);
      await loadEvents();
      setTicketsRefreshKey((prev) => prev + 1);
      showToast(`Registered seat for "${event.title}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to register for event");
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleCancelRegistration(event: ClubEvent) {
    if (!window.confirm(`Cancel your registration for "${event.title}"?`)) {
      return;
    }
    setBusyEventId(event.id);
    setLoadError(null);
    try {
      await cancelRegistration(event.id);
      await loadEvents();
      setTicketsRefreshKey((prev) => prev + 1);
      showToast(`Registration cancelled for "${event.title}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to cancel registration");
    } finally {
      setBusyEventId(null);
    }
  }

  const hasFilters = Boolean(clubFilter || categoryFilter || statusFilter);
  const selectedDetailEvent = detailEventId
    ? (events.find((ev) => ev.id === detailEventId) ?? null)
    : null;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <nav className="top-nav" aria-label="Main navigation">
        <div className="nav-inner">
          <div className="nav-left">
            <span className="nav-brand">ClubHub</span>
            <nav className="nav-primary" aria-label="Primary navigation">
              <div className="nav-tabs" role="tablist" aria-label="Workspace sections">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "events"}
                  className={`nav-tab${activeTab === "events" ? " active" : ""}`}
                  onClick={() => setActiveTab("events")}
                >
                  Events
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "clubs"}
                  className={`nav-tab${activeTab === "clubs" ? " active" : ""}`}
                  onClick={() => setActiveTab("clubs")}
                >
                  Clubs
                </button>
                {user && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "tickets"}
                    className={`nav-tab${activeTab === "tickets" ? " active" : ""}`}
                    onClick={() => setActiveTab("tickets")}
                  >
                    My Tickets
                  </button>
                )}
              </div>
            </nav>
          </div>

          <div className="nav-auth">
            {authLoading ? (
              <span className="auth-status-text">Checking session...</span>
            ) : user ? (
              <div className="user-controls">
                <div className="user-pill" title={user.email}>
                  <span className="user-name">{user.name}</span>
                  <span className={`role-badge role-${user.role.toLowerCase()}`}>
                    {user.role}
                  </span>
                </div>
                <button type="button" className="btn secondary btn-sm" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            ) : (
              <div className="auth-buttons">
                <button
                  type="button"
                  className="btn secondary btn-sm"
                  onClick={() => openAuth("signin")}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className="btn primary btn-sm"
                  onClick={() => openAuth("signup")}
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      <div
        className="toast-region"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {toastMessage && (
          <div className="toast-banner">
            <span className="toast-text">{toastMessage}</span>
            <button
              type="button"
              className="toast-dismiss"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </div>
        )}
      </div>

      <main id="main-content" className="container" tabIndex={-1}>
        {activeTab === "events" ? (
          <section aria-label="Club events dashboard">
            <DashboardHero
              events={events}
              clubs={clubs}
              currentUser={user}
              onCreateEvent={handleJumpToCreateEvent}
              onSignIn={() => openAuth("signin")}
              onViewTickets={() => setActiveTab("tickets")}
            />

            {isOrganizer ? (
              <div id="event-form-section" ref={eventFormSectionRef}>
                <EventForm
                  key={editing ? editing.id : `new-${createResetKey}`}
                  editing={editing}
                  clubs={clubs}
                  submitting={submitting}
                  serverError={formError}
                  onSubmit={handleSave}
                  onCancelEdit={() => {
                    setEditing(null);
                    setFormError(null);
                  }}
                />
              </div>
            ) : (
              <div className="panel info-banner" role="status">
                <div className="info-banner-content">
                  {user ? (
                    <p>
                      You are signed in as a <strong>Member</strong>. Reserve seats on published
                      events below and manage them in <strong>My Tickets</strong>.
                    </p>
                  ) : (
                    <p>
                      Browsing as a guest. Sign in to register for events, or create an{" "}
                      <strong>Organizer</strong> account to publish and manage your club&apos;s
                      events.
                    </p>
                  )}
                </div>
                {!user && (
                  <div className="info-banner-actions">
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => openAuth("signin")}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => openAuth("signup")}
                    >
                      Sign Up as Organizer
                    </button>
                  </div>
                )}
              </div>
            )}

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
                  <option value="FULL">FULL</option>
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
                  : isOrganizer
                    ? "No club events yet. Create the first one above!"
                    : "No club events yet."}
              </p>
            ) : (
              <section className="events-grid" aria-label="Club events">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    currentUser={user}
                    registrationBusy={busyEventId === event.id}
                    onEdit={(ev) => {
                      setEditing(ev);
                      setFormError(null);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    onDelete={(ev) => void handleDelete(ev)}
                    onRegister={(ev) => void handleRegister(ev)}
                    onCancelRegistration={(ev) => void handleCancelRegistration(ev)}
                    onOpenAttendees={(ev) => setAttendeesEvent(ev)}
                    onOpenAiPromo={(ev) => setActiveAiPromoEvent(ev)}
                    onSelectDetails={(ev) => setDetailEventId(ev.id)}
                  />
                ))}
              </section>
            )}
          </section>
        ) : activeTab === "tickets" && user ? (
          <MyRegistrationsSection
            currentUser={user}
            refreshKey={ticketsRefreshKey}
            onRegistrationCancelled={async () => {
              await loadEvents();
              showToast("Registration cancelled.");
            }}
            onBrowseEvents={() => setActiveTab("events")}
          />
        ) : (
          <ClubSection
            currentUser={user}
            onClubsChanged={loadClubs}
            onOpenAuth={openAuth}
          />
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
      />

      <EventDetailModal
        event={selectedDetailEvent}
        currentUser={user}
        registrationBusy={selectedDetailEvent ? busyEventId === selectedDetailEvent.id : false}
        onClose={() => setDetailEventId(null)}
        onRegister={(ev) => void handleRegister(ev)}
        onCancelRegistration={(ev) => void handleCancelRegistration(ev)}
        onOpenAttendees={(ev) => setAttendeesEvent(ev)}
        onOpenAiPromo={(ev) => setActiveAiPromoEvent(ev)}
        onSignIn={() => openAuth("signin")}
      />

      <AttendeesModal
        event={attendeesEvent}
        onClose={() => setAttendeesEvent(null)}
        onRegistrationsChanged={() => {
          void loadEvents();
          setTicketsRefreshKey((prev) => prev + 1);
        }}
      />

      <AiPromoModal
        event={activeAiPromoEvent}
        onClose={() => setActiveAiPromoEvent(null)}
        onPromoUpdated={(eventId: string, promo: AiPromoData) => {
          const serialized = JSON.stringify(promo);
          setActiveAiPromoEvent((prev) =>
            prev && prev.id === eventId ? { ...prev, aiPromoJson: serialized } : prev,
          );
          void loadEvents();
        }}
      />
    </div>
  );
}
