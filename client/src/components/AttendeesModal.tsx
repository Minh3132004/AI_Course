import { useEffect, useState, type SyntheticEvent } from "react";
import {
  checkInByQrCode,
  downloadAttendeesCsv,
  fetchEventRegistrations,
  toggleAttendeeCheckIn,
} from "../api/registrations-api";
import type { ClubEvent, EventRegistrationItem, RegistrationStatus } from "../types/event";

interface AttendeesModalProps {
  event: ClubEvent | null;
  onClose: () => void;
  onRegistrationsChanged?: () => void;
}

function buildCsvFilename(event: ClubEvent): string {
  const slug = event.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${slug || "event"}-attendees.csv`;
}

export function AttendeesModal({
  event,
  onClose,
  onRegistrationsChanged,
}: AttendeesModalProps) {
  const [attendees, setAttendees] = useState<EventRegistrationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [qrCodeInput, setQrCodeInput] = useState("");
  const [qrBusy, setQrBusy] = useState(false);
  const [qrSuccess, setQrSuccess] = useState<string | null>(null);

  const eventId = event?.id ?? null;

  useEffect(() => {
    if (!eventId) {
      setAttendees([]);
      setError(null);
      setQrCodeInput("");
      setQrSuccess(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setQrSuccess(null);

    fetchEventRegistrations(eventId)
      .then((list) => {
        if (!cancelled) {
          setAttendees(list);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load attendees");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !exporting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [eventId, exporting, onClose]);

  if (!event) return null;

  const checkedInCount = attendees.filter((item) => item.status === "CHECKED_IN").length;

  async function handleQrCheckIn(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;
    const code = qrCodeInput.trim();
    if (!code) {
      setError("Enter a student's QR ticket code to check them in.");
      return;
    }

    setQrBusy(true);
    setError(null);
    setQrSuccess(null);
    try {
      const updated = await checkInByQrCode(event.id, code);
      setAttendees((prev) => {
        const exists = prev.some((row) => row.id === updated.id);
        if (exists) {
          return prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row));
        }
        return [updated, ...prev];
      });
      setQrCodeInput("");
      setQrSuccess(`Checked in ${updated.user?.name ?? code} via QR ticket.`);
      onRegistrationsChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR ticket check-in failed");
    } finally {
      setQrBusy(false);
    }
  }

  async function handleToggleCheckIn(item: EventRegistrationItem) {
    if (!event) return;
    const nextStatus: RegistrationStatus =
      item.status === "CHECKED_IN" ? "REGISTERED" : "CHECKED_IN";

    setTogglingId(item.id);
    setError(null);
    setQrSuccess(null);
    try {
      const updated = await toggleAttendeeCheckIn(event.id, item.id, nextStatus);
      setAttendees((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, status: updated.status } : row)),
      );
      onRegistrationsChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update check-in status");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleExportCsv() {
    if (!event) return;
    setExporting(true);
    setError(null);
    try {
      await downloadAttendeesCsv(event.id, buildCsvFilename(event));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export attendees CSV");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !exporting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendees-modal-title"
      >
        <div className="modal-header">
          <div className="attendees-modal-heading">
            <span className="club-badge">{event.clubName}</span>
            <h2 id="attendees-modal-title">Attendees – {event.title}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={exporting}
            aria-label="Close attendees modal"
          >
            &times;
          </button>
        </div>

        <form className="qr-checkin-bar" onSubmit={handleQrCheckIn} noValidate>
          <label className="field qr-checkin-field">
            <span>Quick QR Ticket Check-in</span>
            <input
              value={qrCodeInput}
              onChange={(e) => setQrCodeInput(e.target.value)}
              placeholder="Scan or paste ticket code..."
              disabled={qrBusy}
            />
          </label>
          <button type="submit" className="btn primary btn-sm" disabled={qrBusy}>
            {qrBusy ? "Checking in..." : "Check In QR"}
          </button>
        </form>

        {qrSuccess && (
          <p className="success-banner" role="status">
            {qrSuccess}
          </p>
        )}

        <div className="attendees-summary">
          <div className="attendees-stats" aria-live="polite">
            <span className="attendees-stat-pill">
              <strong>{attendees.length}</strong> / {event.capacity} registered
            </span>
            <span className="attendees-stat-pill checked-in">
              <strong>{checkedInCount}</strong> checked in
            </span>
          </div>

          <button
            type="button"
            className="btn secondary btn-sm"
            onClick={() => void handleExportCsv()}
            disabled={loading || exporting || attendees.length === 0}
            aria-label={`Export attendees for ${event.title} as CSV`}
          >
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
        </div>

        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="empty-state">Loading attendees...</p>
        ) : attendees.length === 0 ? (
          <p className="empty-state">No attendees registered for this event yet.</p>
        ) : (
          <div className="attendee-table-wrap">
            <table className="attendee-table">
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Registered</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="attendee-action-col">
                    Check-in
                  </th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((item) => {
                  const isCheckedIn = item.status === "CHECKED_IN";
                  const isWaitlisted = item.status === "WAITLIST";
                  const isBusy = togglingId === item.id;
                  const registeredAt = new Date(item.createdAt).toLocaleString(undefined, {
                    dateStyle: "short",
                    timeStyle: "short",
                  });

                  const statusLabel = isCheckedIn
                    ? "Checked In"
                    : isWaitlisted
                      ? "Waitlisted"
                      : "Registered";

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="attendee-identity">
                          <span className="attendee-name">{item.user.name}</span>
                          <span className="attendee-email">{item.user.email}</span>
                          {item.ticketCode && (
                            <code className="attendee-ticket-code">{item.ticketCode}</code>
                          )}
                        </div>
                      </td>
                      <td className="attendee-time">{registeredAt}</td>
                      <td>
                        <span
                          className={`reg-status-badge reg-status-${item.status.toLowerCase()}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="attendee-action-col">
                        <button
                          type="button"
                          className={`btn btn-sm ${isCheckedIn ? "secondary" : "primary"}`}
                          onClick={() => void handleToggleCheckIn(item)}
                          disabled={isBusy}
                          aria-label={
                            isCheckedIn
                              ? `Undo check-in for ${item.user.name}`
                              : `Check in ${item.user.name}`
                          }
                        >
                          {isBusy ? "Saving..." : isCheckedIn ? "Undo" : "Check in"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={onClose}
            disabled={exporting}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
