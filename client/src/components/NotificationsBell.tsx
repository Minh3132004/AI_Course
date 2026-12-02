import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications-api";
import type { AuthUser } from "../types/auth";
import type { NotificationItem } from "../types/community";

interface NotificationsBellProps {
  currentUser: AuthUser;
  refreshKey?: number;
  onToast?: (message: string) => void;
}

export function NotificationsBell({
  currentUser,
  refreshKey = 0,
  onToast,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchNotifications();
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, currentUser.id, refreshKey]);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleMarkRead(item: NotificationItem) {
    if (item.read) return;
    setBusyId(item.id);
    setError(null);
    try {
      await markNotificationRead(item.id);
      setNotifications((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, read: true } : row)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark notification read");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    setError(null);
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((row) => ({ ...row, read: true })));
      setUnreadCount(0);
      onToast?.("All notifications marked as read.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark all as read");
    } finally {
      setMarkingAll(false);
    }
  }

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  }

  return (
    <div className="notifications-wrapper" ref={containerRef}>
      <button
        type="button"
        className="btn secondary btn-sm notifications-trigger"
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls="notifications-dropdown-panel"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
      >
        <svg
          className="notifications-bell-icon"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="notifications-badge" data-testid="notifications-unread-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notifications-dropdown-panel"
          className="notifications-dropdown"
          role="region"
          aria-label="Notifications"
        >
          <div className="notifications-dropdown-header">
            <h3>Notifications</h3>
            <button
              type="button"
              className="btn secondary btn-sm"
              onClick={() => void handleMarkAllRead()}
              disabled={markingAll || unreadCount === 0}
            >
              {markingAll ? "Marking..." : "Mark all read"}
            </button>
          </div>

          {error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}

          {loading && notifications.length === 0 ? (
            <p className="notifications-empty">Loading notifications...</p>
          ) : notifications.length === 0 ? (
            <p className="notifications-empty">You&apos;re all caught up!</p>
          ) : (
            <ul className="notifications-list">
              {notifications.map((item) => {
                const timestamp = new Date(item.createdAt).toLocaleString(undefined, {
                  dateStyle: "short",
                  timeStyle: "short",
                });
                return (
                  <li
                    key={item.id}
                    className={`notification-item${item.read ? " is-read" : " is-unread"}`}
                  >
                    <div className="notification-item-top">
                      <span className="notification-type-pill">{item.type}</span>
                      <span className="notification-time">{timestamp}</span>
                    </div>
                    <strong className="notification-title">{item.title}</strong>
                    <p className="notification-message">{item.message}</p>
                    {!item.read && (
                      <div className="notification-item-actions">
                        <button
                          type="button"
                          className="btn secondary btn-sm"
                          onClick={() => void handleMarkRead(item)}
                          disabled={busyId === item.id}
                          aria-label={`Mark "${item.title}" as read`}
                        >
                          {busyId === item.id ? "Saving..." : "Mark read"}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
