import { useCallback, useEffect, useState } from "react";
import { fetchAnalyticsOverview } from "../api/analytics-api";
import type { CampusAnalyticsOverview } from "../types/community";

interface AnalyticsSectionProps {
  refreshKey?: number;
}

export function AnalyticsSection({ refreshKey = 0 }: AnalyticsSectionProps) {
  const [data, setData] = useState<CampusAnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await fetchAnalyticsOverview();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campus analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, refreshKey]);

  const maxCategoryCount =
    data && data.eventsByCategory.length > 0
      ? Math.max(...data.eventsByCategory.map((item) => item.count), 1)
      : 1;

  const safeCheckInRate = data ? Math.max(0, Math.min(100, Math.round(data.checkInRate))) : 0;

  return (
    <section aria-label="Campus analytics dashboard">
      <header className="page-header">
        <div>
          <h1>Campus Analytics</h1>
          <p className="subtitle">
            Live engagement metrics, attendance check-in rates, and top active student clubs
          </p>
        </div>
        <button
          type="button"
          className="btn secondary btn-sm"
          onClick={() => void loadOverview()}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      {loading && !data ? (
        <p className="empty-state">Loading campus analytics...</p>
      ) : !data ? (
        <p className="empty-state">No analytics data available yet.</p>
      ) : (
        <div className="analytics-stack">
          <dl className="hero-kpis analytics-kpis" aria-label="Campus KPI summary">
            <div className="hero-kpi-card">
              <dt className="hero-kpi-label">Total Events</dt>
              <dd className="hero-kpi-value" data-testid="analytics-total-events">
                {data.totalEvents}
              </dd>
            </div>
            <div className="hero-kpi-card">
              <dt className="hero-kpi-label">Active Clubs</dt>
              <dd className="hero-kpi-value" data-testid="analytics-total-clubs">
                {data.totalClubs}
              </dd>
            </div>
            <div className="hero-kpi-card hero-kpi-seats">
              <dt className="hero-kpi-label">Registrations</dt>
              <dd className="hero-kpi-value" data-testid="analytics-total-registrations">
                {data.totalRegistrations}
              </dd>
            </div>
            <div className="hero-kpi-card hero-kpi-open">
              <dt className="hero-kpi-label">Check-in Rate</dt>
              <dd className="hero-kpi-value" data-testid="analytics-checkin-rate">
                {safeCheckInRate}%
              </dd>
            </div>
          </dl>

          <div className="analytics-grid">
            <article className="panel analytics-card">
              <h2 className="analytics-card-title">Attendance Check-in Progress</h2>
              <p className="analytics-card-subtitle">
                <strong>{data.totalCheckedIn}</strong> checked in out of{" "}
                <strong>{data.totalRegistrations}</strong> registrations
                {typeof data.waitlistCount === "number" && data.waitlistCount > 0
                  ? ` (${data.waitlistCount} on waitlist)`
                  : ""}
              </p>

              <div className="analytics-rate-block">
                <div className="capacity-header">
                  <span className="capacity-label">Overall Check-in Rate</span>
                  <span className="capacity-count">
                    <strong>{safeCheckInRate}%</strong>
                  </span>
                </div>
                <div
                  className="capacity-bar"
                  role="progressbar"
                  aria-label="Overall event check-in rate"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={safeCheckInRate}
                >
                  <div
                    className="capacity-bar-fill analytics-checkin-fill"
                    style={{ width: `${safeCheckInRate}%` }}
                  />
                </div>
              </div>

              {typeof data.averageRating === "number" && data.averageRating > 0 && (
                <p className="analytics-rating-note">
                  Average Event Rating: <strong>{data.averageRating.toFixed(1)} / 5.0</strong>
                </p>
              )}
            </article>

            <article className="panel analytics-card">
              <h2 className="analytics-card-title">Events by Category</h2>
              {data.eventsByCategory.length === 0 ? (
                <p className="analytics-empty-inline">No event category data yet.</p>
              ) : (
                <ul className="analytics-bars-list">
                  {data.eventsByCategory.map((item) => {
                    const widthPercent = Math.max(
                      6,
                      Math.round((item.count / maxCategoryCount) * 100),
                    );
                    return (
                      <li key={item.category} className="analytics-bar-row">
                        <div className="analytics-bar-meta">
                          <span className="category-badge">{item.category}</span>
                          <span className="analytics-bar-count">
                            <strong>{item.count}</strong>{" "}
                            {item.count === 1 ? "event" : "events"}
                          </span>
                        </div>
                        <div className="analytics-bar-track" aria-hidden="true">
                          <div
                            className="analytics-bar-fill"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          </div>

          <article className="panel analytics-card">
            <h2 className="analytics-card-title">Top Active Clubs</h2>
            {data.topClubs.length === 0 ? (
              <p className="analytics-empty-inline">No club activity recorded yet.</p>
            ) : (
              <div className="attendee-table-wrap">
                <table className="attendee-table analytics-leaderboard-table">
                  <thead>
                    <tr>
                      <th scope="col">Rank</th>
                      <th scope="col">Club</th>
                      <th scope="col">Events</th>
                      <th scope="col">Members</th>
                      <th scope="col">Followers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topClubs.map((club, index) => (
                      <tr key={club.id}>
                        <td>
                          <span className="leaderboard-rank">#{index + 1}</span>
                        </td>
                        <td>
                          <div className="attendee-identity">
                            <span className="attendee-name">{club.name}</span>
                            <span className="club-code-badge">{club.code}</span>
                          </div>
                        </td>
                        <td>
                          <strong>{club.eventCount}</strong>
                        </td>
                        <td>
                          <strong>{club.memberCount ?? club.registrationCount ?? 0}</strong>
                        </td>
                        <td>{club.followerCount ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
