import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import {
  changeMyPassword,
  fetchAdminUsers,
  fetchMyProfile,
  requestOrganizerUpgrade,
  reviewOrganizerRequest,
  updateAdminUserStatus,
  updateMyProfile,
} from "../api/profile-api";
import { getInitials } from "../lib/media";
import type { AuthUser } from "../types/auth";
import type { AdminUserItem } from "../types/community";

interface ProfileAdminSectionProps {
  currentUser: AuthUser;
  onProfileUpdated?: (updated: AuthUser) => void;
  onToast?: (message: string) => void;
}

export function ProfileAdminSection({
  currentUser,
  onProfileUpdated,
  onToast,
}: ProfileAdminSectionProps) {
  const [profile, setProfile] = useState<AuthUser>(currentUser);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [name, setName] = useState(currentUser.name);
  const [studentId, setStudentId] = useState(currentUser.studentId ?? "");
  const [major, setMajor] = useState(currentUser.major ?? "");
  const [bio, setBio] = useState(currentUser.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl ?? "");
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [requestingUpgrade, setRequestingUpgrade] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);

  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [busyAdminUserId, setBusyAdminUserId] = useState<string | null>(null);

  const isAdmin = currentUser.role === "ADMIN" || profile.role === "ADMIN";
  const isMember = profile.role === "MEMBER";

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const data = await fetchMyProfile();
      setProfile(data);
      setName(data.name);
      setStudentId(data.studentId ?? "");
      setMajor(data.major ?? "");
      setBio(data.bio ?? "");
      setAvatarUrl(data.avatarUrl ?? "");
      setAvatarFailed(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const loadAdminUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdmin(true);
    setAdminError(null);
    try {
      const users = await fetchAdminUsers();
      setAdminUsers(users);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : "Failed to load user directory");
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile, currentUser.id]);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminUsers();
    }
  }, [isAdmin, loadAdminUsers]);

  async function handleSaveProfile(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError(null);

    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setProfileError("Name must be 2-80 characters.");
      return;
    }

    const cleanAvatar = avatarUrl.trim();

    setSavingProfile(true);
    try {
      const updated = await updateMyProfile({
        name: cleanName,
        studentId: studentId.trim(),
        major: major.trim(),
        bio: bio.trim(),
        avatarUrl: cleanAvatar || null,
      });
      setProfile(updated);
      onProfileUpdated?.(updated);
      onToast?.("Profile updated.");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError("Current password is required.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await changeMyPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password updated successfully.");
      onToast?.("Password changed successfully.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRequestOrganizer() {
    setRequestingUpgrade(true);
    setUpgradeError(null);
    try {
      const updated = await requestOrganizerUpgrade();
      setProfile((prev) => ({
        ...prev,
        ...updated,
        organizerRequestStatus: updated.organizerRequestStatus ?? "PENDING",
      }));
      onToast?.("Organizer role request submitted for admin review.");
    } catch (err) {
      setUpgradeError(err instanceof Error ? err.message : "Failed to submit organizer request");
    } finally {
      setRequestingUpgrade(false);
    }
  }

  async function handleToggleUserStatus(target: AdminUserItem) {
    setBusyAdminUserId(target.id);
    setAdminError(null);
    try {
      const updated = await updateAdminUserStatus(target.id, !target.isActive);
      setAdminUsers((prev) =>
        prev.map((row) => (row.id === target.id ? { ...row, ...updated } : row)),
      );
      onToast?.(
        updated.isActive ? `Unlocked account for ${target.name}.` : `Locked account for ${target.name}.`,
      );
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : "Failed to update user status");
    } finally {
      setBusyAdminUserId(null);
    }
  }

  async function handleOrganizerDecision(
    target: AdminUserItem,
    decision: "APPROVED" | "REJECTED",
  ) {
    setBusyAdminUserId(target.id);
    setAdminError(null);
    try {
      const updated = await reviewOrganizerRequest(target.id, decision);
      setAdminUsers((prev) =>
        prev.map((row) => (row.id === target.id ? { ...row, ...updated } : row)),
      );
      onToast?.(
        decision === "APPROVED"
          ? `Approved organizer request for ${target.name}.`
          : `Rejected organizer request for ${target.name}.`,
      );
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : "Failed to review organizer request");
    } finally {
      setBusyAdminUserId(null);
    }
  }

  const requestStatus = profile.organizerRequestStatus ?? "NONE";

  return (
    <section aria-label="Profile and account settings">
      <header className="page-header">
        <div>
          <h1>My Profile</h1>
          <p className="subtitle">Manage your student details, security, and campus role</p>
        </div>
        <div className="header-stats">
          <span className={`role-badge role-${profile.role.toLowerCase()}`}>
            {profile.role}
          </span>
        </div>
      </header>

      <div className="profile-grid">
        <form className="panel profile-form" onSubmit={handleSaveProfile} noValidate>
          <div className="form-header">
            <h2>Personal Information</h2>
            <span className="profile-email-note">{profile.email}</span>
          </div>

          {profileError && (
            <p className="error-banner" role="alert">
              {profileError}
            </p>
          )}

          {loadingProfile ? (
            <p className="empty-state">Loading profile...</p>
          ) : (
            <>
              <div className="profile-avatar-row">
                <div className="profile-avatar-frame" aria-hidden="true">
                  {avatarUrl.trim() && !avatarFailed ? (
                    <img
                      src={avatarUrl.trim()}
                      alt=""
                      className="profile-avatar-img"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <span className="profile-avatar-initials">
                      {getInitials(name || profile.name)}
                    </span>
                  )}
                </div>
                <div className="profile-avatar-summary">
                  <strong className="profile-avatar-name">{name.trim() || profile.name}</strong>
                  <span className="profile-avatar-sub">
                    {major.trim() || "Campus Member"}
                    {studentId.trim() ? ` · ${studentId.trim()}` : ""}
                  </span>
                </div>
              </div>

              <div className="form-grid">
                <label className="field field-wide">
                  <span>Full name *</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={savingProfile}
                  />
                </label>

                <label className="field field-wide">
                  <span>Avatar image URL (optional)</span>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => {
                      setAvatarUrl(e.target.value);
                      setAvatarFailed(false);
                    }}
                    placeholder="https://example.com/avatar.jpg"
                    disabled={savingProfile}
                  />
                </label>

                <label className="field">
                  <span>Student ID</span>
                  <input
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. SE181234"
                    disabled={savingProfile}
                  />
                </label>

                <label className="field">
                  <span>Major</span>
                  <input
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder="e.g. Software Engineering"
                    disabled={savingProfile}
                  />
                </label>

                <label className="field field-wide">
                  <span>Bio</span>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share your campus interests and skills..."
                    disabled={savingProfile}
                  />
                </label>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn primary" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </>
          )}
        </form>

        <div className="profile-side-stack">
          <form className="panel profile-form" onSubmit={handleChangePassword} noValidate>
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={currentUser.email}
              readOnly
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
            />
            <div className="form-header">
              <h2>Change Password</h2>
            </div>

            {passwordError && (
              <p className="error-banner" role="alert">
                {passwordError}
              </p>
            )}
            {passwordSuccess && (
              <p className="success-banner" role="status">
                {passwordSuccess}
              </p>
            )}

            <div className="auth-form">
              <label className="field">
                <span>Current password *</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={savingPassword}
                />
              </label>

              <label className="field">
                <span>New password *</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  disabled={savingPassword}
                />
              </label>

              <label className="field">
                <span>Confirm new password *</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  disabled={savingPassword}
                />
              </label>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn secondary" disabled={savingPassword}>
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>

          {isMember && (
            <article className="panel organizer-upgrade-panel">
              <div className="form-header">
                <h2>Organizer Role Upgrade</h2>
                <span className={`status-badge request-status-${requestStatus.toLowerCase()}`}>
                  {requestStatus}
                </span>
              </div>
              <p className="profile-helper-text">
                Want to create clubs and publish campus events? Request an upgrade to{" "}
                <strong>Organizer</strong> status.
              </p>

              {upgradeError && (
                <p className="error-banner" role="alert">
                  {upgradeError}
                </p>
              )}

              {requestStatus === "PENDING" ? (
                <p className="profile-pending-note">
                  Your organizer request is currently pending administrator review.
                </p>
              ) : (
                <button
                  type="button"
                  className="btn primary btn-sm"
                  onClick={() => void handleRequestOrganizer()}
                  disabled={requestingUpgrade}
                >
                  {requestingUpgrade ? "Submitting..." : "Request Organizer Role"}
                </button>
              )}
            </article>
          )}
        </div>
      </div>

      {isAdmin && (
        <section className="panel admin-users-panel" aria-label="Admin user management">
          <div className="form-header">
            <div>
              <h2>Admin – User Management</h2>
              <p className="subtitle">
                Review organizer upgrade requests and manage account access
              </p>
            </div>
            <button
              type="button"
              className="btn secondary btn-sm"
              onClick={() => void loadAdminUsers()}
              disabled={loadingAdmin}
            >
              {loadingAdmin ? "Refreshing..." : "Refresh Users"}
            </button>
          </div>

          {adminError && (
            <p className="error-banner" role="alert">
              {adminError}
            </p>
          )}

          {loadingAdmin && adminUsers.length === 0 ? (
            <p className="empty-state">Loading users...</p>
          ) : adminUsers.length === 0 ? (
            <p className="empty-state">No users found.</p>
          ) : (
            <div className="attendee-table-wrap">
              <table className="attendee-table admin-users-table">
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Role</th>
                    <th scope="col">Account</th>
                    <th scope="col">Organizer Req</th>
                    <th scope="col" className="attendee-action-col">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((item) => {
                    const isSelf = item.id === currentUser.id;
                    const isBusy = busyAdminUserId === item.id;
                    const isPendingOrg = item.organizerRequestStatus === "PENDING";

                    return (
                      <tr key={item.id}>
                        <td>
                          <div className="attendee-identity">
                            <span className="attendee-name">{item.name}</span>
                            <span className="attendee-email">{item.email}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`role-badge role-${item.role.toLowerCase()}`}>
                            {item.role}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              item.isActive ? "status-published" : "status-full"
                            }`}
                          >
                            {item.isActive ? "Active" : "Locked"}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-badge request-status-${item.organizerRequestStatus.toLowerCase()}`}
                          >
                            {item.organizerRequestStatus}
                          </span>
                        </td>
                        <td className="attendee-action-col">
                          <div className="admin-row-actions">
                            {isPendingOrg && (
                              <>
                                <button
                                  type="button"
                                  className="btn primary btn-sm"
                                  disabled={isBusy}
                                  onClick={() => void handleOrganizerDecision(item, "APPROVED")}
                                  aria-label={`Approve organizer request for ${item.name}`}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn danger-outline btn-sm"
                                  disabled={isBusy}
                                  onClick={() => void handleOrganizerDecision(item, "REJECTED")}
                                  aria-label={`Reject organizer request for ${item.name}`}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {!isSelf && (
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  item.isActive ? "danger-outline" : "secondary"
                                }`}
                                disabled={isBusy}
                                onClick={() => void handleToggleUserStatus(item)}
                                aria-label={
                                  item.isActive
                                    ? `Lock account for ${item.name}`
                                    : `Unlock account for ${item.name}`
                                }
                              >
                                {item.isActive ? "Lock" : "Unlock"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
