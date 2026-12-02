import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchClubs } from "../api/clubs-api";
import {
  bookmarkEvent,
  fetchMyBookmarks,
  removeEventBookmark,
} from "../api/engagement-api";
import { createEvent, deleteEvent, fetchEvents, updateEvent } from "../api/events-api";
import { cancelRegistration, registerForEvent } from "../api/registrations-api";
import { AiPromoModal } from "../components/AiPromoModal";
import { AnalyticsSection } from "../components/AnalyticsSection";
import { AttendeesModal } from "../components/AttendeesModal";
import { AuthModal, type AuthModalMode } from "../components/AuthModal";
import { ClubSection } from "../components/ClubSection";
import { EventCalendarView } from "../components/EventCalendarView";
import { EventCard } from "../components/EventCard";
import { EventForm } from "../components/EventForm";
import { DashboardHero } from "../components/generated/DashboardHero";
import { EventDetailModal } from "../components/generated/EventDetailModal";
import { MyRegistrationsSection } from "../components/MyRegistrationsSection";
import { NotificationsBell } from "../components/NotificationsBell";
import { ProfileAdminSection } from "../components/ProfileAdminSection";
import { useAuth } from "../context/AuthContext";
import type { AuthUser } from "../types/auth";
import type { Club } from "../types/club";
import type {
  AiPromoData,
  ClubEvent,
  EventCategory,
  EventPayload,
  EventStatus,
} from "../types/event";

type ActiveTab = "events" | "clubs" | "tickets" | "analytics" | "profile";
type EventsViewMode = "list" | "calendar";
type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "clubhub.theme";

function readInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
  } catch {
    // ignore storage access issues
  }
  return "light";
}

export function EventsPage() {
  const { user, loading: authLoading, logout } = useAuth();

  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [activeTab, setActiveTab] = useState<ActiveTab>("events");
  const [eventsViewMode, setEventsViewMode] = useState<EventsViewMode>("list");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("signin");
  const [profileOverride, setProfileOverride] = useState<AuthUser | null>(null);

  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [bookmarkedEvents, setBookmarkedEvents] = useState<ClubEvent[]>([]);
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
  const [bookmarkBusyId, setBookmarkBusyId] = useState<string | null>(null);
  const [detailEventId, setDetailEventId] = useState<string | null>(null);
  const [attendeesEvent, setAttendeesEvent] = useState<ClubEvent | null>(null);
  const [activeAiPromoEvent, setActiveAiPromoEvent] = useState<ClubEvent | null>(null);
  const [ticketsRefreshKey, setTicketsRefreshKey] = useState(0);
  const [notificationsRefreshKey, setNotificationsRefreshKey] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const eventFormSectionRef = useRef<HTMLDivElement | null>(null);

  const displayUser = useMemo<AuthUser | null>(() => {
    if (!user) return null;
    if (profileOverride && profileOverride.id === user.id) {
      return { ...user, ...profileOverride };
    }
    return user;
  }, [user, profileOverride]);

  const isOrganizer =
    displayUser?.role === "ORGANIZER" || displayUser?.role === "ADMIN";
  const currentUserId = displayUser?.id ?? null;

  const bookmarkedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of bookmarkedEvents) {
      ids.add(ev.id);
    }
    for (const ev of events) {
      if (ev.isBookmarked) {
        ids.add(ev.id);
      }
    }
    return ids;
  }, [bookmarkedEvents, events]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  function handleToggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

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

  const loadBookmarks = useCallback(async () => {
    if (!currentUserId) {
      setBookmarkedEvents([]);
      return;
    }
    try {
      const data = await fetchMyBookmarks();
      setBookmarkedEvents(data);
    } catch {
      // ignore if bookmarks endpoint unavailable
    }
  }, [currentUserId]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents, currentUserId]);

  useEffect(() => {
    void loadClubs();
  }, [loadClubs]);

  useEffect(() => {
    void loadBookmarks();
  }, [loadBookmarks]);

  useEffect(() => {
    if (!isOrganizer && editing) {
      setEditing(null);
      setFormError(null);
    }
  }, [isOrganizer, editing]);

  useEffect(() => {
    if (!user) {
      setProfileOverride(null);
      setBookmarkedEvents([]);
      if (activeTab === "tickets" || activeTab === "profile") {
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
    setProfileOverride(null);
    setBookmarkedEvents([]);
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
      setNotificationsRefreshKey((prev) => prev + 1);
      showToast(`Registered seat for "${event.title}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to register for event");
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleJoinWaitlist(event: ClubEvent) {
    setBusyEventId(event.id);
    setLoadError(null);
    try {
      await registerForEvent(event.id, { joinWaitlist: true });
      await loadEvents();
      setTicketsRefreshKey((prev) => prev + 1);
      setNotificationsRefreshKey((prev) => prev + 1);
      showToast(`Joined waitlist for "${event.title}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to join waitlist");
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
      setNotificationsRefreshKey((prev) => prev + 1);
      showToast(`Registration cancelled for "${event.title}".`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to cancel registration");
    } finally {
      setBusyEventId(null);
    }
  }

  async function handleToggleBookmark(event: ClubEvent) {
    if (!displayUser) {
      openAuth("signin");
      return;
    }
    const alreadySaved = bookmarkedIds.has(event.id);
    setBookmarkBusyId(event.id);
    setLoadError(null);
    try {
      if (alreadySaved) {
        await removeEventBookmark(event.id);
        setBookmarkedEvents((prev) => prev.filter((item) => item.id !== event.id));
        setEvents((prev) =>
          prev.map((item) =>
            item.id === event.id ? { ...item, isBookmarked: false } : item,
          ),
        );
        showToast(`Removed "${event.title}" from bookmarks.`);
      } else {
        await bookmarkEvent(event.id);
        setBookmarkedEvents((prev) =>
          prev.some((item) => item.id === event.id) ? prev : [event, ...prev],
        );
        setEvents((prev) =>
          prev.map((item) =>
            item.id === event.id ? { ...item, isBookmarked: true } : item,
          ),
        );
        showToast(`Saved "${event.title}" to bookmarks.`);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to update bookmark");
    } finally {
      setBookmarkBusyId(null);
    }
  }

  const hasFilters = Boolean(clubFilter || categoryFilter || statusFilter);
  const selectedDetailEvent = detailEventId
    ? (events.find((ev) => ev.id === detailEventId) ??
      bookmarkedEvents.find((ev) => ev.id === detailEventId) ??
      null)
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
                {displayUser && (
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
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "analytics"}
                  className={`nav-tab${activeTab === "analytics" ? " active" : ""}`}
                  onClick={() => setActiveTab("analytics")}
                >
                  Analytics
                </button>
                {displayUser && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "profile"}
                    className={`nav-tab${activeTab === "profile" ? " active" : ""}`}
                    onClick={() => setActiveTab("profile")}
                  >
                    Profile
                  </button>
                )}
              </div>
            </nav>
          </div>

          <div className="nav-auth">
            <button
              type="button"
              className="btn secondary btn-sm theme-toggle-btn"
              onClick={handleToggleTheme}
              aria-pressed={theme === "dark"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <svg
                  className="theme-toggle-icon"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              ) : (
                <svg
                  className="theme-toggle-icon"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              <span className="theme-toggle-label">
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </button>
            {authLoading ? (
              <span className="auth-status-text">Checking session...</span>
            ) : displayUser ? (
              <div className="user-controls">
                <NotificationsBell
                  currentUser={displayUser}
                  refreshKey={notificationsRefreshKey}
                  onToast={showToast}
                />
                <div className="user-pill" title={displayUser.email}>
                  <span className="user-name">{displayUser.name}</span>
                  <span className={`role-badge role-${displayUser.role.toLowerCase()}`}>
                    {displayUser.role}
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
              currentUser={displayUser}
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
                  {displayUser ? (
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
                {!displayUser && (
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
              <label className="field" htmlFor="filter-club">
                <span>Filter by club</span>
                <input
                  id="filter-club"
                  name="clubFilter"
                  value={clubFilter}
                  onChange={(e) => setClubFilter(e.target.value)}
                  placeholder="e.g. F-Code"
                />
              </label>
              <label className="field" htmlFor="filter-category">
                <span>Category</span>
                <select
                  id="filter-category"
                  name="categoryFilter"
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
              <label className="field" htmlFor="filter-status">
                <span>Status</span>
                <select
                  id="filter-status"
                  name="statusFilter"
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

              <div className="view-toggle-group" role="group" aria-label="Events layout view">
                <button
                  type="button"
                  className={`view-toggle-btn${eventsViewMode === "list" ? " active" : ""}`}
                  aria-pressed={eventsViewMode === "list"}
                  onClick={() => setEventsViewMode("list")}
                >
                  List
                </button>
                <button
                  type="button"
                  className={`view-toggle-btn${eventsViewMode === "calendar" ? " active" : ""}`}
                  aria-pressed={eventsViewMode === "calendar"}
                  onClick={() => setEventsViewMode("calendar")}
                >
                  Calendar
                </button>
              </div>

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
            ) : eventsViewMode === "calendar" ? (
              <EventCalendarView
                events={events}
                onSelectEvent={(ev) => setDetailEventId(ev.id)}
              />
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
                {events.map((event, idx) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    currentUser={displayUser}
                    featured={idx === 0 && !hasFilters}
                    registrationBusy={busyEventId === event.id}
                    isBookmarked={bookmarkedIds.has(event.id)}
                    bookmarkBusy={bookmarkBusyId === event.id}
                    onEdit={(ev) => {
                      setEditing(ev);
                      setFormError(null);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    onDelete={(ev) => void handleDelete(ev)}
                    onRegister={(ev) => void handleRegister(ev)}
                    onJoinWaitlist={(ev) => void handleJoinWaitlist(ev)}
                    onCancelRegistration={(ev) => void handleCancelRegistration(ev)}
                    onToggleBookmark={(ev) => void handleToggleBookmark(ev)}
                    onOpenAttendees={(ev) => setAttendeesEvent(ev)}
                    onOpenAiPromo={(ev) => setActiveAiPromoEvent(ev)}
                    onSelectDetails={(ev) => setDetailEventId(ev.id)}
                  />
                ))}
              </section>
            )}
          </section>
        ) : activeTab === "tickets" && displayUser ? (
          <MyRegistrationsSection
            currentUser={displayUser}
            refreshKey={ticketsRefreshKey}
            bookmarkedEvents={bookmarkedEvents}
            onRegistrationCancelled={async () => {
              await loadEvents();
              setNotificationsRefreshKey((prev) => prev + 1);
              showToast("Registration cancelled.");
            }}
            onRemoveBookmark={(ev) => handleToggleBookmark(ev)}
            onSelectEvent={(ev) => setDetailEventId(ev.id)}
            onBrowseEvents={() => setActiveTab("events")}
          />
        ) : activeTab === "analytics" ? (
          <AnalyticsSection refreshKey={ticketsRefreshKey} />
        ) : activeTab === "profile" && displayUser ? (
          <ProfileAdminSection
            currentUser={displayUser}
            onProfileUpdated={(updated) => setProfileOverride(updated)}
            onToast={showToast}
          />
        ) : (
          <ClubSection
            currentUser={displayUser}
            onClubsChanged={loadClubs}
            onOpenAuth={openAuth}
            onToast={showToast}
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
        currentUser={displayUser}
        registrationBusy={selectedDetailEvent ? busyEventId === selectedDetailEvent.id : false}
        isBookmarked={selectedDetailEvent ? bookmarkedIds.has(selectedDetailEvent.id) : false}
        bookmarkBusy={selectedDetailEvent ? bookmarkBusyId === selectedDetailEvent.id : false}
        onClose={() => setDetailEventId(null)}
        onRegister={(ev) => void handleRegister(ev)}
        onJoinWaitlist={(ev) => void handleJoinWaitlist(ev)}
        onCancelRegistration={(ev) => void handleCancelRegistration(ev)}
        onToggleBookmark={(ev) => void handleToggleBookmark(ev)}
        onOpenAttendees={(ev) => setAttendeesEvent(ev)}
        onOpenAiPromo={(ev) => setActiveAiPromoEvent(ev)}
        onSignIn={() => openAuth("signin")}
        onToast={showToast}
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
