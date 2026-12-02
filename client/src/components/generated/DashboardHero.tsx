import type { AuthUser } from "../../types/auth";
import type { Club } from "../../types/club";
import type { ClubEvent } from "../../types/event";

export interface DashboardHeroProps {
  events: ClubEvent[];
  clubs: Club[];
  currentUser: AuthUser | null;
  onCreateEvent?: () => void;
  onSignIn?: () => void;
  onViewTickets?: () => void;
}

function getRegisteredCount(event: ClubEvent): number {
  return event.registeredCount ?? event._count?.registrations ?? 0;
}

export function DashboardHero({
  events,
  clubs,
  currentUser,
  onCreateEvent,
  onSignIn,
  onViewTickets,
}: DashboardHeroProps) {
  const totalEvents = events.length;
  const openEvents = events.filter(
    (ev) => ev.status === "PUBLISHED" && getRegisteredCount(ev) < ev.capacity,
  ).length;
  const totalClubs = clubs.length;
  const totalRegisteredSeats = events.reduce(
    (sum, ev) => sum + getRegisteredCount(ev),
    0,
  );

  const isOrganizer = currentUser?.role === "ORGANIZER";
  const isMember = currentUser?.role === "MEMBER";

  return (
    <section className="panel dashboard-hero" aria-labelledby="dashboard-hero-title">
      <div className="hero-header">
        <div className="hero-copy">
          <h1 id="dashboard-hero-title">Club Events</h1>
          <p className="subtitle">
            University club &amp; event management portal (Nhom01)
          </p>
        </div>

        <div className="hero-actions">
          {isOrganizer && onCreateEvent && (
            <button
              type="button"
              className="btn primary"
              onClick={onCreateEvent}
            >
              New Event
            </button>
          )}
          {!currentUser && onSignIn && (
            <button
              type="button"
              className="btn primary"
              onClick={onSignIn}
            >
              Sign In
            </button>
          )}
          {isMember && onViewTickets && (
            <button
              type="button"
              className="btn secondary"
              onClick={onViewTickets}
            >
              View My Tickets
            </button>
          )}
        </div>
      </div>

      <dl className="hero-kpis" aria-label="Live campus metrics">
        <div className="hero-kpi-card">
          <dt className="hero-kpi-label">Total Events</dt>
          <dd className="hero-kpi-value" data-testid="kpi-total-events">
            {totalEvents}
          </dd>
        </div>
        <div className="hero-kpi-card hero-kpi-open">
          <dt className="hero-kpi-label">Open Events</dt>
          <dd className="hero-kpi-value" data-testid="kpi-open-events">
            {openEvents}
          </dd>
        </div>
        <div className="hero-kpi-card">
          <dt className="hero-kpi-label">Total Clubs</dt>
          <dd className="hero-kpi-value" data-testid="kpi-total-clubs">
            {totalClubs}
          </dd>
        </div>
        <div className="hero-kpi-card hero-kpi-seats">
          <dt className="hero-kpi-label">Registered Seats</dt>
          <dd className="hero-kpi-value" data-testid="kpi-registered-seats">
            {totalRegisteredSeats}
          </dd>
        </div>
      </dl>
    </section>
  );
}
