import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { createClub, deleteClub, fetchClubs, updateClub } from "../api/clubs-api";
import type { AuthUser } from "../types/auth";
import type { Club, ClubCategory, ClubPayload } from "../types/club";
import type { AuthModalMode } from "./AuthModal";

const CLUB_CATEGORIES: ClubCategory[] = ["TECH", "MEDIA", "ARTS", "SPORTS", "ACADEMIC"];

interface ClubSectionProps {
  currentUser: AuthUser | null;
  onClubsChanged: () => Promise<void>;
  onOpenAuth: (mode: AuthModalMode) => void;
}

export function ClubSection({ currentUser, onClubsChanged, onOpenAuth }: ClubSectionProps) {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ClubCategory | "">("");

  const [editing, setEditing] = useState<Club | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState<ClubCategory>("TECH");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isOrganizer = currentUser?.role === "ORGANIZER";

  const loadClubs = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchClubs({
        search: searchFilter,
        category: categoryFilter,
      });
      setClubs(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load clubs");
    } finally {
      setLoading(false);
    }
  }, [searchFilter, categoryFilter]);

  useEffect(() => {
    void loadClubs();
  }, [loadClubs]);

  useEffect(() => {
    if (!isOrganizer && editing) {
      setEditing(null);
    }
  }, [isOrganizer, editing]);

  useEffect(() => {
    if (editing) {
      setName(editing.name);
      setCode(editing.code);
      setCategory(editing.category);
      setDescription(editing.description);
      setFormError(null);
    } else {
      setName("");
      setCode("");
      setCategory("TECH");
      setDescription("");
      setFormError(null);
    }
  }, [editing]);

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();
    const cleanDescription = description.trim();

    if (cleanName.length < 2 || cleanName.length > 60) {
      setFormError("Club name must be 2–60 characters.");
      return;
    }
    if (cleanCode.length < 2 || cleanCode.length > 20) {
      setFormError("Club code must be 2–20 characters (e.g. FCODE).");
      return;
    }
    if (cleanDescription.length > 1000) {
      setFormError("Description must be at most 1000 characters.");
      return;
    }

    const payload: ClubPayload = {
      name: cleanName,
      code: cleanCode,
      category,
      description: cleanDescription,
    };

    setSubmitting(true);
    try {
      if (editing) {
        await updateClub(editing.id, payload);
        setEditing(null);
      } else {
        await createClub(payload);
        setName("");
        setCode("");
        setCategory("TECH");
        setDescription("");
      }
      await Promise.all([loadClubs(), onClubsChanged()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save club");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(club: Club) {
    if (!window.confirm(`Delete club "${club.name} (${club.code})"?`)) {
      return;
    }
    setLoadError(null);
    try {
      await deleteClub(club.id);
      if (editing?.id === club.id) {
        setEditing(null);
      }
      await Promise.all([loadClubs(), onClubsChanged()]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete club");
    }
  }

  const hasFilters = Boolean(searchFilter || categoryFilter);

  return (
    <section aria-label="Clubs directory">
      <header className="page-header">
        <div>
          <h1>Student Clubs</h1>
          <p className="subtitle">Explore campus clubs and organizations</p>
        </div>
        <div className="header-stats">
          <span>
            <strong>{clubs.length}</strong> {clubs.length === 1 ? "club" : "clubs"}
          </span>
        </div>
      </header>

      {isOrganizer ? (
        <form className="panel club-form" onSubmit={handleSubmit} noValidate>
          <div className="form-header">
            <h2>{editing ? `Edit club (${editing.code})` : "Register a new club"}</h2>
            {editing && (
              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  setEditing(null);
                  setFormError(null);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>

          {formError && (
            <p className="error-banner" role="alert">
              {formError}
            </p>
          )}

          <div className="form-grid">
            <label className="field">
              <span>Club name *</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. F-Code"
                disabled={submitting}
              />
            </label>

            <label className="field">
              <span>Club code *</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. FCODE"
                disabled={submitting}
              />
            </label>

            <label className="field field-wide">
              <span>Category *</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ClubCategory)}
                disabled={submitting}
              >
                {CLUB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="field field-wide">
              <span>Description (optional)</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mission, regular activities, how students can join..."
                disabled={submitting}
              />
            </label>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={submitting}>
              {submitting ? "Saving..." : editing ? "Save club" : "Create club"}
            </button>
          </div>
        </form>
      ) : (
        <div className="panel info-banner" role="status">
          <div className="info-banner-content">
            {currentUser ? (
              <p>
                You are signed in as a <strong>Member</strong>. Only <strong>Organizer</strong>{" "}
                accounts can register or edit student clubs.
              </p>
            ) : (
              <p>
                Want to register and manage your student club? Sign in or create an{" "}
                <strong>Organizer</strong> account to get started.
              </p>
            )}
          </div>
          {!currentUser && (
            <button
              type="button"
              className="btn primary"
              onClick={() => onOpenAuth("signup")}
            >
              Sign up as Organizer
            </button>
          )}
        </div>
      )}

      <section className="panel filter-bar" aria-label="Filter clubs">
        <label className="field">
          <span>Search clubs</span>
          <input
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search by name, code, or description..."
          />
        </label>

        <label className="field">
          <span>Category</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ClubCategory | "")}
          >
            <option value="">All categories</option>
            {CLUB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setSearchFilter("");
              setCategoryFilter("");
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
        <p className="empty-state">Loading clubs...</p>
      ) : clubs.length === 0 ? (
        <p className="empty-state">
          {hasFilters
            ? "No clubs match your filter."
            : isOrganizer
              ? "No clubs registered yet. Create the first club above!"
              : "No clubs registered yet."}
        </p>
      ) : (
        <div className="clubs-grid">
          {clubs.map((club) => {
            const isOwner = Boolean(currentUser && currentUser.id === club.ownerId);
            return (
              <article key={club.id} className="panel club-card">
                <div className="card-top">
                  <div className="badge-group">
                    <span className="club-code-badge">{club.code}</span>
                    <span className="club-category-badge">{club.category}</span>
                  </div>
                  {club._count && (
                    <span className="club-event-count">
                      {club._count.events} {club._count.events === 1 ? "event" : "events"}
                    </span>
                  )}
                </div>

                <h3 className="card-title">{club.name}</h3>

                {club.description ? (
                  <p className="club-description">{club.description}</p>
                ) : (
                  <p className="club-description muted">No description provided.</p>
                )}

                {club.owner && (
                  <p className="club-owner-meta">
                    Lead: <strong>{club.owner.name}</strong>
                  </p>
                )}

                {isOwner && (
                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => {
                        setEditing(club);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn danger"
                      onClick={() => void handleDelete(club)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
