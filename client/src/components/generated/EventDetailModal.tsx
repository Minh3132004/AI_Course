import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import {
  broadcastEventMessage,
  createEventComment,
  deleteEventComment,
  fetchEventComments,
  fetchEventFeedback,
  generateAiFeedbackSummary,
  submitEventFeedback,
} from "../../api/engagement-api";
import { getEventCoverImage } from "../../lib/media";
import type { AuthUser } from "../../types/auth";
import type {
  AiFeedbackSummary,
  EventCommentItem,
  EventFeedbackSummary,
} from "../../types/community";
import type { ClubEvent } from "../../types/event";

type ModalTab = "overview" | "comments" | "feedback";

export interface EventDetailModalProps {
  event: ClubEvent | null;
  currentUser: AuthUser | null;
  registrationBusy?: boolean;
  isBookmarked?: boolean;
  bookmarkBusy?: boolean;
  onClose: () => void;
  onRegister?: (event: ClubEvent) => void;
  onJoinWaitlist?: (event: ClubEvent) => void;
  onCancelRegistration?: (event: ClubEvent) => void;
  onToggleBookmark?: (event: ClubEvent) => void;
  onOpenAttendees?: (event: ClubEvent) => void;
  onOpenAiPromo?: (event: ClubEvent) => void;
  onSignIn?: () => void;
  onToast?: (message: string) => void;
}

export function EventDetailModal({
  event,
  currentUser,
  registrationBusy = false,
  isBookmarked = false,
  bookmarkBusy = false,
  onClose,
  onRegister,
  onJoinWaitlist,
  onCancelRegistration,
  onToggleBookmark,
  onOpenAttendees,
  onOpenAiPromo,
  onSignIn,
  onToast,
}: EventDetailModalProps) {
  const eventId = event?.id ?? null;

  const [activeTab, setActiveTab] = useState<ModalTab>("overview");

  // Broadcast form state (organizer)
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);
  const [broadcastSuccess, setBroadcastSuccess] = useState<string | null>(null);

  // Q&A Comments state
  const [comments, setComments] = useState<EventCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  // Feedback & AI Summary state
  const [feedbackData, setFeedbackData] = useState<EventFeedbackSummary | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [aiSummary, setAiSummary] = useState<AiFeedbackSummary | null>(null);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab("overview");
    setBroadcastTitle("");
    setBroadcastMessage("");
    setBroadcastError(null);
    setBroadcastSuccess(null);
    setComments([]);
    setCommentsError(null);
    setNewComment("");
    setFeedbackData(null);
    setFeedbackError(null);
    setRating(5);
    setFeedbackComment("");
    setAiSummary(null);
    setAiSummaryError(null);
  }, [eventId]);

  const loadComments = useCallback(async (id: string) => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const list = await fetchEventComments(id);
      setComments(list);
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "Failed to load comments");
    } finally {
      setCommentsLoading(false);
    }
  }, []);

  const loadFeedback = useCallback(async (id: string) => {
    setFeedbackLoading(true);
    setFeedbackError(null);
    try {
      const summary = await fetchEventFeedback(id);
      setFeedbackData(summary);
      if (summary.myFeedback) {
        setRating(summary.myFeedback.rating);
        setFeedbackComment(summary.myFeedback.comment);
      }
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to load feedback");
    } finally {
      setFeedbackLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!eventId) return;
    if (activeTab === "comments") {
      void loadComments(eventId);
    } else if (activeTab === "feedback") {
      void loadFeedback(eventId);
    }
  }, [eventId, activeTab, loadComments, loadFeedback]);

  useEffect(() => {
    if (!eventId) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [eventId, onClose]);

  if (!event) return null;

  const formattedDate = new Date(event.startsAt).toLocaleString(undefined, {
    dateStyle: "full",
    timeStyle: "short",
  });

  const isOwner = Boolean(
    currentUser &&
      ((event.organizerId && currentUser.id === event.organizerId) ||
        currentUser.role === "ADMIN"),
  );

  const registeredCount = event.registeredCount ?? event._count?.registrations ?? 0;
  const safeCapacity = Math.max(event.capacity, 1);
  const fillPercent = Math.min(100, Math.round((registeredCount / safeCapacity) * 100));
  const isFull = event.status === "FULL" || registeredCount >= event.capacity;
  const isAlmostFull = !isFull && fillPercent >= 80;

  const isRegistered = Boolean(event.isRegistered);
  const isCheckedIn = event.myRegistrationStatus === "CHECKED_IN";
  const isWaitlisted = event.myRegistrationStatus === "WAITLIST";
  const showRegisterAction = Boolean(
    currentUser &&
      (isRegistered || event.status === "PUBLISHED" || event.status === "FULL") &&
      (onRegister || onCancelRegistration || onJoinWaitlist),
  );

  const regStatusKey = isCheckedIn
    ? "checked_in"
    : isWaitlisted
      ? "waitlist"
      : "registered";
  const regStatusLabel = isCheckedIn
    ? "Checked In"
    : isWaitlisted
      ? "Waitlisted"
      : "Registered";

  async function handleSendBroadcast(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;
    setBroadcastError(null);
    setBroadcastSuccess(null);

    if (broadcastTitle.trim().length < 2 || broadcastMessage.trim().length < 2) {
      setBroadcastError("Please enter both a subject title and message.");
      return;
    }

    setSendingBroadcast(true);
    try {
      const res = await broadcastEventMessage(event.id, {
        title: broadcastTitle,
        message: broadcastMessage,
      });
      const count = res.sentCount ?? res.recipientCount;
      const msg =
        typeof count === "number"
          ? `Broadcast sent to ${count} ${count === 1 ? "attendee" : "attendees"}.`
          : "Broadcast notification sent to attendees.";
      setBroadcastSuccess(msg);
      setBroadcastTitle("");
      setBroadcastMessage("");
      onToast?.(msg);
    } catch (err) {
      setBroadcastError(err instanceof Error ? err.message : "Failed to send broadcast");
    } finally {
      setSendingBroadcast(false);
    }
  }

  async function handlePostComment(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;
    setCommentsError(null);

    if (!newComment.trim()) {
      setCommentsError("Please write a comment before posting.");
      return;
    }

    setPostingComment(true);
    try {
      const created = await createEventComment(event.id, newComment);
      setComments((prev) => [created, ...prev]);
      setNewComment("");
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "Failed to post comment");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!event) return;
    setDeletingCommentId(commentId);
    setCommentsError(null);
    try {
      await deleteEventComment(event.id, commentId);
      setComments((prev) => prev.filter((item) => item.id !== commentId));
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : "Failed to delete comment");
    } finally {
      setDeletingCommentId(null);
    }
  }

  async function handleSubmitFeedback(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;
    setFeedbackError(null);
    setSubmittingFeedback(true);
    try {
      await submitEventFeedback(event.id, {
        rating,
        comment: feedbackComment,
      });
      await loadFeedback(event.id);
      onToast?.("Thank you for your feedback!");
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : "Failed to submit feedback");
    } finally {
      setSubmittingFeedback(false);
    }
  }

  async function handleGenerateAiSummary() {
    if (!event) return;
    setLoadingAiSummary(true);
    setAiSummaryError(null);
    try {
      const summary = await generateAiFeedbackSummary(event.id);
      setAiSummary(summary);
    } catch (err) {
      setAiSummaryError(err instanceof Error ? err.message : "Failed to generate AI summary");
    } finally {
      setLoadingAiSummary(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog-wide event-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-detail-modal-title"
      >
        <div className="detail-cover-banner">
          <img
            src={getEventCoverImage(event)}
            alt={event.title}
            className="detail-cover-img"
          />
          <div className="detail-cover-scrim" aria-hidden="true" />
        </div>

        <div className="modal-header">
          <div className="detail-modal-heading">
            <div className="badge-group">
              <span className="club-badge">{event.clubName}</span>
              <span className="category-badge">{event.category}</span>
              <span className={`status-badge status-${event.status.toLowerCase()}`}>
                {event.status}
              </span>
            </div>
            <h2 id="event-detail-modal-title">{event.title}</h2>
          </div>
          <div className="detail-header-actions">
            {currentUser && onToggleBookmark && (
              <button
                type="button"
                className={`bookmark-btn${isBookmarked ? " is-bookmarked" : ""}`}
                onClick={() => onToggleBookmark(event)}
                disabled={bookmarkBusy}
                aria-pressed={isBookmarked}
                aria-label={
                  isBookmarked
                    ? `Remove bookmark for ${event.title}`
                    : `Bookmark ${event.title}`
                }
              >
                {isBookmarked ? "★" : "☆"}
              </button>
            )}
            <button
              type="button"
              className="modal-close"
              onClick={onClose}
              aria-label="Close event details"
            >
              &times;
            </button>
          </div>
        </div>

        <div
          className="modal-tabs detail-modal-tabs"
          role="tablist"
          aria-label="Event detail sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={`modal-tab${activeTab === "overview" ? " active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "comments"}
            className={`modal-tab${activeTab === "comments" ? " active" : ""}`}
            onClick={() => setActiveTab("comments")}
          >
            Q&amp;A Comments
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "feedback"}
            className={`modal-tab${activeTab === "feedback" ? " active" : ""}`}
            onClick={() => setActiveTab("feedback")}
          >
            Feedback &amp; AI
          </button>
        </div>

        {activeTab === "overview" && (
          <div className="detail-tab-panel" role="tabpanel" aria-label="Overview">
            <dl className="detail-meta-grid">
              <div className="detail-meta-item">
                <dt>Date &amp; Time</dt>
                <dd>{formattedDate}</dd>
              </div>
              <div className="detail-meta-item">
                <dt>Venue</dt>
                <dd>{event.location}</dd>
              </div>
              <div className="detail-meta-item">
                <dt>Organizer</dt>
                <dd>{event.organizer ? event.organizer.name : "ClubHub Organizer"}</dd>
              </div>
              <div className="detail-meta-item">
                <dt>Club</dt>
                <dd>
                  {event.club ? `${event.club.name} (${event.club.code})` : event.clubName}
                </dd>
              </div>
            </dl>

            <div className="capacity-block">
              <div className="capacity-header">
                <span className="capacity-label">Seat availability ({fillPercent}% filled)</span>
                <span className="capacity-count">
                  <strong>{registeredCount}</strong> / {event.capacity}
                  {isFull && <span className="capacity-full-tag">Full</span>}
                </span>
              </div>
              <div
                className="capacity-bar"
                role="progressbar"
                aria-label={`Detailed seat usage for ${event.title}`}
                aria-valuemin={0}
                aria-valuemax={event.capacity}
                aria-valuenow={registeredCount}
              >
                <div
                  className={`capacity-bar-fill${
                    isFull ? " is-full" : isAlmostFull ? " is-warning" : ""
                  }`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>

            <section className="detail-description-box" aria-label="Event description">
              <h3 className="detail-section-title">About this event</h3>
              {event.description ? (
                <p className="detail-description-text">{event.description}</p>
              ) : (
                <p className="detail-description-text muted">
                  No additional description was provided for this event.
                </p>
              )}
            </section>

            {isOwner && (
              <form
                className="detail-subpanel broadcast-form"
                onSubmit={handleSendBroadcast}
                noValidate
              >
                <h3 className="detail-section-title">Organizer Broadcast</h3>
                <p className="detail-subpanel-hint">
                  Send an instant notification update to all registered attendees.
                </p>
                {broadcastError && (
                  <p className="error-banner" role="alert">
                    {broadcastError}
                  </p>
                )}
                {broadcastSuccess && (
                  <p className="success-banner" role="status">
                    {broadcastSuccess}
                  </p>
                )}
                <label className="field">
                  <span>Broadcast subject *</span>
                  <input
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g. Room changed to Gamma 305"
                    disabled={sendingBroadcast}
                  />
                </label>
                <label className="field">
                  <span>Message *</span>
                  <textarea
                    rows={2}
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder="Share schedule updates, slides, or reminders..."
                    disabled={sendingBroadcast}
                  />
                </label>
                <div className="detail-inline-actions">
                  <button
                    type="submit"
                    className="btn primary btn-sm"
                    disabled={sendingBroadcast}
                  >
                    {sendingBroadcast ? "Sending..." : "Send Broadcast"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {activeTab === "comments" && (
          <div className="detail-tab-panel" role="tabpanel" aria-label="Q&A Comments">
            {currentUser ? (
              <form className="comment-form" onSubmit={handlePostComment} noValidate>
                <label className="field">
                  <span>Ask a question or leave a comment</span>
                  <textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Do we need to bring laptops? Is there parking nearby?"
                    disabled={postingComment}
                  />
                </label>
                <div className="detail-inline-actions">
                  <button
                    type="submit"
                    className="btn primary btn-sm"
                    disabled={postingComment}
                  >
                    {postingComment ? "Posting..." : "Post Comment"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="detail-subpanel-hint">
                Sign in to participate in the event Q&amp;A discussion.
              </p>
            )}

            {commentsError && (
              <p className="error-banner" role="alert">
                {commentsError}
              </p>
            )}

            {commentsLoading ? (
              <p className="empty-state">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="empty-state">No questions or comments yet. Start the conversation!</p>
            ) : (
              <ul className="comments-list">
                {comments.map((item) => {
                  const canDelete = Boolean(
                    currentUser && (currentUser.id === item.userId || isOwner),
                  );
                  const createdLabel = new Date(item.createdAt).toLocaleString(undefined, {
                    dateStyle: "short",
                    timeStyle: "short",
                  });
                  return (
                    <li key={item.id} className="comment-item">
                      <div className="comment-item-header">
                        <div className="comment-author-meta">
                          <strong>{item.user?.name ?? "ClubHub Student"}</strong>
                          <span className="comment-time">{createdLabel}</span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            className="btn danger-outline btn-sm"
                            onClick={() => void handleDeleteComment(item.id)}
                            disabled={deletingCommentId === item.id}
                            aria-label={`Delete comment by ${item.user?.name ?? "user"}`}
                          >
                            {deletingCommentId === item.id ? "Deleting..." : "Delete"}
                          </button>
                        )}
                      </div>
                      <p className="comment-body">{item.content}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {activeTab === "feedback" && (
          <div className="detail-tab-panel" role="tabpanel" aria-label="Feedback and AI summary">
            <div className="feedback-summary-bar">
              <div className="feedback-avg-display">
                <span className="feedback-avg-score">
                  {feedbackData && feedbackData.totalCount > 0
                    ? feedbackData.averageRating.toFixed(1)
                    : "-"}
                </span>
                <div className="feedback-avg-meta">
                  <span className="star-display" aria-hidden="true">
                    {"★".repeat(Math.round(feedbackData?.averageRating ?? 0))}
                    {"☆".repeat(5 - Math.round(feedbackData?.averageRating ?? 0))}
                  </span>
                  <span className="feedback-count-text">
                    {feedbackData?.totalCount ?? 0}{" "}
                    {(feedbackData?.totalCount ?? 0) === 1 ? "review" : "reviews"}
                  </span>
                </div>
              </div>

              {isOwner && (
                <button
                  type="button"
                  className="btn ai-promo-btn btn-sm"
                  onClick={() => void handleGenerateAiSummary()}
                  disabled={loadingAiSummary}
                >
                  {loadingAiSummary ? "Analyzing..." : "Generate AI Summary"}
                </button>
              )}
            </div>

            {aiSummaryError && (
              <p className="error-banner" role="alert">
                {aiSummaryError}
              </p>
            )}

            {aiSummary && (
              <section className="detail-subpanel ai-summary-panel" aria-label="AI feedback summary">
                <div className="ai-section-header">
                  <h3 className="detail-section-title">AI Feedback Insights</h3>
                  {aiSummary.sentiment && (
                    <span className="ai-disclaimer-pill">{aiSummary.sentiment}</span>
                  )}
                </div>
                <p className="detail-description-text">{aiSummary.summary}</p>
                {aiSummary.highlights.length > 0 && (
                  <div className="ai-summary-list-group">
                    <strong>Highlights</strong>
                    <ul>
                      {aiSummary.highlights.map((item, idx) => (
                        <li key={`hi-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiSummary.improvements.length > 0 && (
                  <div className="ai-summary-list-group">
                    <strong>Suggested Improvements</strong>
                    <ul>
                      {aiSummary.improvements.map((item, idx) => (
                        <li key={`imp-${idx}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiSummary.disclaimer && (
                  <p className="detail-subpanel-hint">{aiSummary.disclaimer}</p>
                )}
              </section>
            )}

            {currentUser ? (
              <form
                className="detail-subpanel feedback-form"
                onSubmit={handleSubmitFeedback}
                noValidate
              >
                <h3 className="detail-section-title">Rate this event</h3>
                <div
                  className="star-rating-picker"
                  role="radiogroup"
                  aria-label="Event star rating"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      className={`star-btn${star <= rating ? " is-selected" : ""}`}
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="star-rating-value">{rating} / 5</span>
                </div>

                <label className="field">
                  <span>Your review (optional)</span>
                  <textarea
                    rows={2}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="What did you enjoy? What could be improved?"
                    disabled={submittingFeedback}
                  />
                </label>
                <div className="detail-inline-actions">
                  <button
                    type="submit"
                    className="btn primary btn-sm"
                    disabled={submittingFeedback}
                  >
                    {submittingFeedback ? "Submitting..." : "Submit Feedback"}
                  </button>
                </div>
              </form>
            ) : (
              <p className="detail-subpanel-hint">Sign in to rate and review this event.</p>
            )}

            {feedbackError && (
              <p className="error-banner" role="alert">
                {feedbackError}
              </p>
            )}

            {feedbackLoading ? (
              <p className="empty-state">Loading feedback...</p>
            ) : !feedbackData || feedbackData.feedbacks.length === 0 ? (
              <p className="empty-state">No feedback submitted yet.</p>
            ) : (
              <ul className="comments-list">
                {feedbackData.feedbacks.map((fb) => (
                  <li key={fb.id} className="comment-item">
                    <div className="comment-item-header">
                      <strong>{fb.user?.name ?? "Attendee"}</strong>
                      <span
                        className="star-display"
                        aria-label={`${fb.rating} out of 5 stars`}
                      >
                        {"★".repeat(fb.rating)}
                        {"☆".repeat(5 - fb.rating)}
                      </span>
                    </div>
                    {fb.comment && <p className="comment-body">{fb.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="detail-footer">
          <div className="detail-primary-actions">
            {showRegisterAction && (
              <>
                {isRegistered ? (
                  <>
                    <span className={`reg-status-badge reg-status-${regStatusKey}`}>
                      {regStatusLabel}
                    </span>
                    {!isCheckedIn && event.status !== "COMPLETED" && onCancelRegistration && (
                      <button
                        type="button"
                        className="btn danger-outline btn-sm"
                        onClick={() => onCancelRegistration(event)}
                        disabled={registrationBusy}
                      >
                        {registrationBusy ? "Cancelling..." : "Cancel Registration"}
                      </button>
                    )}
                  </>
                ) : isFull ? (
                  <>
                    <button type="button" className="btn secondary btn-sm" disabled>
                      Event Full
                    </button>
                    {onJoinWaitlist && (
                      <button
                        type="button"
                        className="btn primary btn-sm"
                        onClick={() => onJoinWaitlist(event)}
                        disabled={registrationBusy}
                      >
                        {registrationBusy ? "Joining..." : "Join Waitlist"}
                      </button>
                    )}
                  </>
                ) : (
                  onRegister && (
                    <button
                      type="button"
                      className="btn primary btn-sm"
                      onClick={() => onRegister(event)}
                      disabled={registrationBusy}
                    >
                      {registrationBusy ? "Registering..." : "Register Seat"}
                    </button>
                  )
                )}
              </>
            )}

            {!currentUser && event.status === "PUBLISHED" && !isFull && onSignIn && (
              <button
                type="button"
                className="btn primary btn-sm"
                onClick={() => {
                  onClose();
                  onSignIn();
                }}
              >
                Sign in to Register
              </button>
            )}

            {isOwner && (
              <>
                {onOpenAttendees && (
                  <button
                    type="button"
                    className="btn secondary btn-sm"
                    onClick={() => {
                      onClose();
                      onOpenAttendees(event);
                    }}
                  >
                    Attendees ({registeredCount})
                  </button>
                )}
                {onOpenAiPromo && (
                  <button
                    type="button"
                    className="btn ai-promo-btn btn-sm"
                    onClick={() => {
                      onClose();
                      onOpenAiPromo(event);
                    }}
                  >
                    AI Promo
                  </button>
                )}
              </>
            )}
          </div>

          <button type="button" className="btn secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
