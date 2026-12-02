import { getEventCoverImage, HERO_CAMPUS_IMAGE } from "../../lib/media";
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

function pickUpcomingSpotlight(events: ClubEvent[]): ClubEvent | null {
  if (events.length === 0) return null;
  const now = Date.now();
  const published = events.filter((ev) => ev.status === "PUBLISHED");
  const pool = published.length > 0 ? published : events;
  const upcoming = pool
    .filter((ev) => {
      const ts = Date.parse(ev.startsAt);
      return !Number.isNaN(ts) && ts >= now;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return upcoming[0] ?? pool[0] ?? null;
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

  const isOrganizer =
    currentUser?.role === "ORGANIZER" || currentUser?.role === "ADMIN";
  const isMember = currentUser?.role === "MEMBER";

  const spotlight = pickUpcomingSpotlight(events);
  const showcaseImage = spotlight
    ? spotlight.coverImageUrl?.trim() || HERO_CAMPUS_IMAGE
    : HERO_CAMPUS_IMAGE;
  const showcaseAlt = spotlight
    ? `${spotlight.title} hosted by ${spotlight.clubName}`
    : "University campus student hub";

  const spotlightDate = spotlight
    ? new Date(spotlight.startsAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <section
      className="panel dashboard-hero"
      aria-labelledby="dashboard-hero-title"
    >
      <div className="hero-editorial-grid">
        <div className="hero-left-col">
          <div className="hero-copy">
            <span className="hero-eyebrow">Campus Dispatch</span>
            <h1 id="dashboard-hero-title">Club Events</h1>
            <p className="subtitle">
              University club &amp; event management portal (Nhom01)
            </p>
          </div>

          <dl className="hero-kpis" aria-label="Live campus metrics">
            <div className="hero-kpi-item">
              <dt className="hero-kpi-label">Total Events</dt>
              <dd className="hero-kpi-value" data-testid="kpi-total-events">
                {totalEvents}
              </dd>
            </div>
            <div className="hero-kpi-item hero-kpi-open">
              <dt className="hero-kpi-label">Open Events</dt>
              <dd className="hero-kpi-value" data-testid="kpi-open-events">
                {openEvents}
              </dd>
            </div>
            <div className="hero-kpi-item">
              <dt className="hero-kpi-label">Total Clubs</dt>
              <dd className="hero-kpi-value" data-testid="kpi-total-clubs">
                {totalClubs}
              </dd>
            </div>
            <div className="hero-kpi-item hero-kpi-seats">
              <dt className="hero-kpi-label">Registered Seats</dt>
              <dd className="hero-kpi-value" data-testid="kpi-registered-seats">
                {totalRegisteredSeats}
              </dd>
            </div>
          </dl>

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

        <figure className="hero-showcase">
          <img
            src={spotlight?.coverImageUrl ? getEventCoverImage(spotlight) : showcaseImage}
            alt={showcaseAlt}
            className="hero-showcase-img"
          />
          <figcaption className="hero-showcase-caption">
            {spotlight ? (
              <>
                <div className="hero-showcase-eyebrow">
                  <span>Next Up</span>
                  {spotlightDate && <span>{spotlightDate}</span>}
                </div>
                <p className="hero-showcase-title">{spotlight.title}</p>
                <p className="hero-showcase-meta">
                  {spotlight.clubName} &middot; {spotlight.location}
                </p>
              </>
            ) : (
              <>
                <div className="hero-showcase-eyebrow">
                  <span>Campus Commons</span>
                </div>
                <p className="hero-showcase-title">Student Life &amp; Club Calendar</p>
                <p className="hero-showcase-meta">
                  Workshops, talks, hackathons, and socials
                </p>
              </>
            )}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
