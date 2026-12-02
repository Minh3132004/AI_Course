import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { createClub, deleteClub, fetchClubs, updateClub } from "../api/clubs-api";
import {
  createClubAnnouncement,
  deleteClubAnnouncement,
  fetchClubAnnouncements,
  fetchClubMembers,
  followClub,
  requestJoinClub,
  unfollowClub,
  updateClubMembership,
} from "../api/community-api";
import { CLUB_BANNER_PRESETS, getClubBannerImage } from "../lib/media";
import type { AuthUser } from "../types/auth";
import type {
  Club,
  ClubAnnouncementItem,
  ClubCategory,
  ClubMemberItem,
  ClubPayload,
} from "../types/club";
import type { AuthModalMode } from "./AuthModal";

const CLUB_CATEGORIES: ClubCategory[] = ["TECH", "MEDIA", "ARTS", "SPORTS", "ACADEMIC"];

interface ClubSectionProps {
  currentUser: AuthUser | null;
  onClubsChanged: () => Promise<void>;
  onOpenAuth: (mode: AuthModalMode) => void;
  onToast?: (message: string) => void;
}

export function ClubSection({
  currentUser,
  onClubsChanged,
  onOpenAuth,
  onToast,
}: ClubSectionProps) {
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
  const [bannerImageUrl, setBannerImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Community state
  const [followBusyId, setFollowBusyId] = useState<string | null>(null);
  const [joinBusyId, setJoinBusyId] = useState<string | null>(null);
  const [expandedClubId, setExpandedClubId] = useState<string | null>(null);
  const [communityTab, setCommunityTab] = useState<"announcements" | "members">("announcements");
  const [announcements, setAnnouncements] = useState<ClubAnnouncementItem[]>([]);
  const [members, setMembers] = useState<ClubMemberItem[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);

  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementContent, setAnnouncementContent] = useState("");
  const [announcementPinned, setAnnouncementPinned] = useState(false);
  const [postingAnnouncement, setPostingAnnouncement] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  const isOrganizer =
    currentUser?.role === "ORGANIZER" || currentUser?.role === "ADMIN";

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
  }, [loadClubs, currentUser?.id]);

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
      setBannerImageUrl(editing.bannerImageUrl ?? "");
      setFormError(null);
    } else {
      setName("");
      setCode("");
      setCategory("TECH");
      setDescription("");
      setBannerImageUrl("");
      setFormError(null);
    }
  }, [editing]);

  const loadClubCommunityData = useCallback(
    async (club: Club, tab: "announcements" | "members") => {
      setCommunityLoading(true);
      setCommunityError(null);
      try {
        if (tab === "announcements") {
          const list = await fetchClubAnnouncements(club.id);
          setAnnouncements(list);
        } else {
          const list = await fetchClubMembers(club.id);
          setMembers(list);
        }
      } catch (err) {
        setCommunityError(
          err instanceof Error ? err.message : "Failed to load club community data",
        );
      } finally {
        setCommunityLoading(false);
      }
    },
    [],
  );

  async function handleToggleCommunity(club: Club, initialTab: "announcements" | "members" = "announcements") {
    if (expandedClubId === club.id && communityTab === initialTab) {
      setExpandedClubId(null);
      return;
    }
    setExpandedClubId(club.id);
    setCommunityTab(initialTab);
    setAnnouncementTitle("");
    setAnnouncementContent("");
    setAnnouncementPinned(false);
    await loadClubCommunityData(club, initialTab);
  }

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanCode = code.trim().toUpperCase();
    const cleanDescription = description.trim();
    const cleanBannerUrl = bannerImageUrl.trim();

    if (cleanName.length < 2 || cleanName.length > 60) {
      setFormError("Club name must be 2-60 characters.");
      return;
    }
    if (cleanCode.length < 2 || cleanCode.length > 20) {
      setFormError("Club code must be 2-20 characters (e.g. FCODE).");
      return;
    }
    if (cleanDescription.length > 1000) {
      setFormError("Description must be at most 1000 characters.");
      return;
    }

    const bannerField: Partial<ClubPayload> = cleanBannerUrl
      ? { bannerImageUrl: cleanBannerUrl }
      : editing?.bannerImageUrl
        ? { bannerImageUrl: null }
        : {};

    const payload: ClubPayload = {
      name: cleanName,
      code: cleanCode,
      category,
      description: cleanDescription,
      ...bannerField,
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
        setBannerImageUrl("");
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
      if (expandedClubId === club.id) {
        setExpandedClubId(null);
      }
      await Promise.all([loadClubs(), onClubsChanged()]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete club");
    }
  }

  async function handleToggleFollow(club: Club) {
    if (!currentUser) {
      onOpenAuth("signin");
      return;
    }
    setFollowBusyId(club.id);
    setLoadError(null);
    const currentlyFollowing = Boolean(club.isFollowing);
    try {
      const res = currentlyFollowing
        ? await unfollowClub(club.id)
        : await followClub(club.id);
      const nextCount =
        typeof res.followerCount === "number"
          ? res.followerCount
          : Math.max(0, (club.followerCount ?? club._count?.follows ?? 0) + (currentlyFollowing ? -1 : 1));
      setClubs((prev) =>
        prev.map((row) =>
          row.id === club.id
            ? {
                ...row,
                isFollowing: res.isFollowing ?? !currentlyFollowing,
                followerCount: nextCount,
              }
            : row,
        ),
      );
      onToast?.(
        currentlyFollowing ? `Unfollowed ${club.name}.` : `Following ${club.name}.`,
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to update follow status");
    } finally {
      setFollowBusyId(null);
    }
  }

  async function handleRequestJoin(club: Club) {
    if (!currentUser) {
      onOpenAuth("signin");
      return;
    }
    setJoinBusyId(club.id);
    setLoadError(null);
    try {
      await requestJoinClub(club.id);
      setClubs((prev) =>
        prev.map((row) =>
          row.id === club.id ? { ...row, myMembershipStatus: "PENDING" } : row,
        ),
      );
      onToast?.(`Join request sent to ${club.name}.`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to request club membership");
    } finally {
      setJoinBusyId(null);
    }
  }

  async function handleCreateAnnouncement(e: SyntheticEvent<HTMLFormElement>, club: Club) {
    e.preventDefault();
    setCommunityError(null);
    if (announcementTitle.trim().length < 2 || announcementContent.trim().length < 2) {
      setCommunityError("Please provide both title and content for the announcement.");
      return;
    }

    setPostingAnnouncement(true);
    try {
      const created = await createClubAnnouncement(club.id, {
        title: announcementTitle.trim(),
        content: announcementContent.trim(),
        pinned: announcementPinned,
      });
      setAnnouncements((prev) =>
        [created, ...prev].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
      );
      setAnnouncementTitle("");
      setAnnouncementContent("");
      setAnnouncementPinned(false);
      onToast?.("Club announcement published.");
    } catch (err) {
      setCommunityError(err instanceof Error ? err.message : "Failed to post announcement");
    } finally {
      setPostingAnnouncement(false);
    }
  }

  async function handleDeleteAnnouncement(clubId: string, announcementId: string) {
    setCommunityError(null);
    try {
      await deleteClubAnnouncement(clubId, announcementId);
      setAnnouncements((prev) => prev.filter((item) => item.id !== announcementId));
    } catch (err) {
      setCommunityError(err instanceof Error ? err.message : "Failed to delete announcement");
    }
  }

  async function handleMemberDecision(
    club: Club,
    member: ClubMemberItem,
    status: "APPROVED" | "REJECTED",
  ) {
    setBusyMemberId(member.id);
    setCommunityError(null);
    try {
      const updated = await updateClubMembership(club.id, member.id, { status });
      setMembers((prev) =>
        prev.map((row) => (row.id === member.id ? { ...row, ...updated } : row)),
      );
      onToast?.(
        status === "APPROVED"
          ? `Approved ${member.user?.name ?? "member"} for ${club.name}.`
          : `Rejected membership request for ${member.user?.name ?? "member"}.`,
      );
      void loadClubs();
    } catch (err) {
      setCommunityError(err instanceof Error ? err.message : "Failed to update membership");
    } finally {
      setBusyMemberId(null);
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

            <div className="field field-wide media-picker-field">
              <div className="media-picker-label-row">
                <label htmlFor="club-banner-url-input" className="media-picker-label">
                  Banner image URL (optional)
                </label>
                {bannerImageUrl && (
                  <button
                    type="button"
                    className="media-clear-btn"
                    onClick={() => setBannerImageUrl("")}
                    disabled={submitting}
                  >
                    Use category default
                  </button>
                )}
              </div>
              <input
                id="club-banner-url-input"
                type="url"
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="https://... or choose a club photo preset below"
                disabled={submitting}
              />
              <div
                className="media-preset-grid media-preset-grid-4"
                role="group"
                aria-label="Club banner image presets"
              >
                {CLUB_BANNER_PRESETS.map((preset) => {
                  const selected = bannerImageUrl.trim() === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`media-preset-tile${selected ? " is-selected" : ""}`}
                      onClick={() => setBannerImageUrl(selected ? "" : preset.url)}
                      aria-pressed={selected}
                      aria-label={`Select ${preset.label} banner image`}
                      disabled={submitting}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        width={160}
                        height={90}
                        className="media-preset-thumb"
                        loading="lazy"
                      />
                      <span className="media-preset-caption">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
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
            const isOwner = Boolean(
              currentUser &&
                (currentUser.id === club.ownerId || currentUser.role === "ADMIN"),
            );
            const followerCount = club.followerCount ?? club._count?.follows ?? 0;
            const approvedMemberCount = club.approvedMemberCount ?? 0;
            const isExpanded = expandedClubId === club.id;
            const membershipStatus = club.myMembershipStatus ?? null;

            const bannerUrl = getClubBannerImage(club);

            return (
              <article key={club.id} className="panel club-card">
                <div className="club-card-media">
                  <img
                    src={bannerUrl}
                    alt={club.name}
                    width={640}
                    height={360}
                    className="club-card-img"
                    loading="lazy"
                  />
                  <div className="media-overlay-top">
                    <div className="badge-group">
                      <span className="club-code-badge">{club.code}</span>
                      <span className="club-category-badge">{club.category}</span>
                    </div>
                  </div>
                </div>

                <div className="club-card-body">
                  <div className="card-top">
                    <h3 className="card-title">{club.name}</h3>
                    <div className="badge-group">
                      {club._count && (
                        <span className="club-event-count">
                          {club._count.events} {club._count.events === 1 ? "event" : "events"}
                        </span>
                      )}
                      <span className="club-event-count">
                        {followerCount} {followerCount === 1 ? "follower" : "followers"}
                      </span>
                    </div>
                  </div>

                  {club.description ? (
                  <p className="club-description">{club.description}</p>
                ) : (
                  <p className="club-description muted">No description provided.</p>
                )}

                <div className="club-meta-row">
                  {club.owner && (
                    <p className="club-owner-meta">
                      Lead: <strong>{club.owner.name}</strong>
                    </p>
                  )}
                  {approvedMemberCount > 0 && (
                    <span className="club-member-count">
                      {approvedMemberCount} {approvedMemberCount === 1 ? "member" : "members"}
                    </span>
                  )}
                </div>

                <div className="club-community-actions">
                  {currentUser && (
                    <button
                      type="button"
                      className={`btn btn-sm ${club.isFollowing ? "primary" : "secondary"}`}
                      onClick={() => void handleToggleFollow(club)}
                      disabled={followBusyId === club.id}
                      aria-pressed={Boolean(club.isFollowing)}
                    >
                      {followBusyId === club.id
                        ? "..."
                        : club.isFollowing
                          ? "Following"
                          : "Follow"}
                    </button>
                  )}

                  {currentUser && !isOwner && (
                    <>
                      {membershipStatus === "APPROVED" ? (
                        <span className="reg-status-badge reg-status-checked_in">Member</span>
                      ) : membershipStatus === "PENDING" ? (
                        <span className="reg-status-badge reg-status-waitlist">
                          Join Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn secondary btn-sm"
                          onClick={() => void handleRequestJoin(club)}
                          disabled={joinBusyId === club.id}
                        >
                          {joinBusyId === club.id ? "Sending..." : "Request Join"}
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    className="btn secondary btn-sm"
                    onClick={() => void handleToggleCommunity(club, "announcements")}
                    aria-expanded={isExpanded && communityTab === "announcements"}
                  >
                    Announcements
                  </button>

                  {isOwner && (
                    <button
                      type="button"
                      className="btn secondary btn-sm"
                      onClick={() => void handleToggleCommunity(club, "members")}
                      aria-expanded={isExpanded && communityTab === "members"}
                    >
                      Members
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="club-community-drawer">
                    <div className="club-drawer-header">
                      <strong>
                        {communityTab === "announcements"
                          ? "Club Announcements"
                          : "Member Requests & Roster"}
                      </strong>
                      <button
                        type="button"
                        className="btn secondary btn-sm"
                        onClick={() => setExpandedClubId(null)}
                      >
                        Hide
                      </button>
                    </div>

                    {communityError && (
                      <p className="error-banner" role="alert">
                        {communityError}
                      </p>
                    )}

                    {communityTab === "announcements" ? (
                      <div className="club-drawer-body">
                        {isOwner && (
                          <form
                            className="club-announcement-form"
                            onSubmit={(e) => void handleCreateAnnouncement(e, club)}
                            noValidate
                          >
                            <label className="field">
                              <span>Announcement title *</span>
                              <input
                                value={announcementTitle}
                                onChange={(e) => setAnnouncementTitle(e.target.value)}
                                placeholder="e.g. Fall Recruitment Open!"
                                disabled={postingAnnouncement}
                              />
                            </label>
                            <label className="field">
                              <span>Message *</span>
                              <textarea
                                rows={2}
                                value={announcementContent}
                                onChange={(e) => setAnnouncementContent(e.target.value)}
                                placeholder="Share club updates with followers and members..."
                                disabled={postingAnnouncement}
                              />
                            </label>
                            <div className="club-announcement-form-footer">
                              <label className="checkbox-inline">
                                <input
                                  type="checkbox"
                                  checked={announcementPinned}
                                  onChange={(e) => setAnnouncementPinned(e.target.checked)}
                                  disabled={postingAnnouncement}
                                />
                                <span>Pin to top</span>
                              </label>
                              <button
                                type="submit"
                                className="btn primary btn-sm"
                                disabled={postingAnnouncement}
                              >
                                {postingAnnouncement ? "Posting..." : "Post"}
                              </button>
                            </div>
                          </form>
                        )}

                        {communityLoading ? (
                          <p className="club-drawer-empty">Loading announcements...</p>
                        ) : announcements.length === 0 ? (
                          <p className="club-drawer-empty">No announcements yet.</p>
                        ) : (
                          <ul className="club-announcements-list">
                            {announcements.map((ann) => (
                              <li key={ann.id} className="club-announcement-item">
                                <div className="club-announcement-top">
                                  <div className="badge-group">
                                    {ann.pinned && (
                                      <span className="status-badge status-closed">Pinned</span>
                                    )}
                                    <strong>{ann.title}</strong>
                                  </div>
                                  {isOwner && (
                                    <button
                                      type="button"
                                      className="btn danger-outline btn-sm"
                                      onClick={() => void handleDeleteAnnouncement(club.id, ann.id)}
                                      aria-label={`Delete announcement ${ann.title}`}
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                                <p className="club-announcement-content">{ann.content}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <div className="club-drawer-body">
                        {communityLoading ? (
                          <p className="club-drawer-empty">Loading members...</p>
                        ) : members.length === 0 ? (
                          <p className="club-drawer-empty">No membership requests yet.</p>
                        ) : (
                          <ul className="club-members-list">
                            {members.map((member) => (
                              <li key={member.id} className="club-member-item">
                                <div className="attendee-identity">
                                  <span className="attendee-name">
                                    {member.user?.name ?? member.userId}
                                  </span>
                                  {member.user?.email && (
                                    <span className="attendee-email">{member.user.email}</span>
                                  )}
                                  {member.note && (
                                    <span className="club-member-note">&ldquo;{member.note}&rdquo;</span>
                                  )}
                                </div>
                                <div className="club-member-controls">
                                  <span
                                    className={`status-badge request-status-${member.status.toLowerCase()}`}
                                  >
                                    {member.status}
                                  </span>
                                  {member.status === "PENDING" && (
                                    <>
                                      <button
                                        type="button"
                                        className="btn primary btn-sm"
                                        disabled={busyMemberId === member.id}
                                        onClick={() =>
                                          void handleMemberDecision(club, member, "APPROVED")
                                        }
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        className="btn danger-outline btn-sm"
                                        disabled={busyMemberId === member.id}
                                        onClick={() =>
                                          void handleMemberDecision(club, member, "REJECTED")
                                        }
                                      >
                                        Reject
                                      </button>
                                    </>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
