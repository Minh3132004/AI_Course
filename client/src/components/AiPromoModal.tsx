import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { generateAiPromo, parseAiPromoJson, saveAiPromo } from "../api/ai-promo-api";
import type { AiChecklistItem, AiPromoData, ClubEvent, PromoTone } from "../types/event";

interface AiPromoModalProps {
  event: ClubEvent | null;
  onClose: () => void;
  onPromoUpdated?: (eventId: string, promo: AiPromoData) => void;
}

const TONE_OPTIONS: { value: PromoTone; label: string }[] = [
  { value: "energetic", label: "Energetic" },
  { value: "professional", label: "Professional" },
  { value: "casual", label: "Casual" },
];

const DEFAULT_DISCLAIMER = "AI-generated draft — review before publishing.";

export function AiPromoModal({ event, onClose, onPromoUpdated }: AiPromoModalProps) {
  const [tone, setTone] = useState<PromoTone>("energetic");
  const [promo, setPromo] = useState<AiPromoData | null>(null);
  const [socialPost, setSocialPost] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<AiChecklistItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const initialPromoJsonRef = useRef<string | null>(event?.aiPromoJson ?? null);
  initialPromoJsonRef.current = event?.aiPromoJson ?? null;

  const eventId = event?.id ?? null;
  const isBusy = generating || saving;

  useEffect(() => {
    if (!eventId) {
      setPromo(null);
      setSocialPost("");
      setHashtags([]);
      setChecklist([]);
      setTone("energetic");
      setError(null);
      setCopied(false);
      setSaveMessage(null);
      return;
    }

    const parsed = parseAiPromoJson(initialPromoJsonRef.current);
    setPromo(parsed);
    setSocialPost(parsed?.socialPost ?? "");
    setHashtags(parsed?.hashtags ?? []);
    setChecklist(parsed?.checklist ?? []);
    setTone("energetic");
    setError(null);
    setCopied(false);
    setSaveMessage(null);
  }, [eventId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!eventId) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isBusy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [eventId, isBusy, onClose]);

  if (!event) return null;

  const activeEvent = event;
  const completedCount = checklist.filter((item) => item.done).length;
  const disclaimerText = promo?.disclaimer?.trim() || DEFAULT_DISCLAIMER;

  function buildPromoPayload(
    overrides?: Partial<Pick<AiPromoData, "socialPost" | "checklist">>,
  ): AiPromoData {
    return {
      socialPost: overrides?.socialPost ?? socialPost,
      hashtags,
      checklist: overrides?.checklist ?? checklist,
      disclaimer: promo?.disclaimer ?? DEFAULT_DISCLAIMER,
      provider: promo?.provider ?? "local-template",
      generatedAt: promo?.generatedAt ?? new Date().toISOString(),
    };
  }

  function showSavedFeedback(message: string) {
    setSaveMessage(message);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSaveMessage(null);
    }, 2500);
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    setSaveMessage(null);
    setCopied(false);

    try {
      const generated = await generateAiPromo(activeEvent.id, tone);
      setPromo(generated);
      setSocialPost(generated.socialPost);
      setHashtags(generated.hashtags);
      setChecklist(generated.checklist);
      onPromoUpdated?.(activeEvent.id, generated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI assistant is temporarily unavailable",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopyPost() {
    const trimmedPost = socialPost.trim();
    if (!trimmedPost) return;

    const missingTags = hashtags.filter((tag) => !trimmedPost.includes(tag));
    const textToCopy =
      missingTags.length > 0 ? `${trimmedPost}\n\n${missingTags.join(" ")}` : trimmedPost;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setError("Could not copy automatically. Please copy the text manually.");
    }
  }

  async function handleToggleChecklist(index: number) {
    if (isBusy) return;
    const previousChecklist = checklist;
    const nextChecklist = checklist.map((item, idx) =>
      idx === index ? { ...item, done: !item.done } : item,
    );
    const nextPromo = buildPromoPayload({ checklist: nextChecklist });

    setChecklist(nextChecklist);
    setSaving(true);
    setError(null);
    setSaveMessage(null);

    try {
      const saved = await saveAiPromo(activeEvent.id, nextPromo);
      setPromo(saved);
      setChecklist(saved.checklist);
      onPromoUpdated?.(activeEvent.id, saved);
      showSavedFeedback("Checklist updated");
    } catch (err) {
      setChecklist(previousChecklist);
      setError(err instanceof Error ? err.message : "Failed to save checklist update");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdits(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!socialPost.trim()) {
      setError("Social media post cannot be empty.");
      return;
    }

    const nextPromo = buildPromoPayload({ socialPost: socialPost.trim() });
    setSaving(true);
    setError(null);
    setSaveMessage(null);

    try {
      const saved = await saveAiPromo(activeEvent.id, nextPromo);
      setPromo(saved);
      setSocialPost(saved.socialPost);
      setHashtags(saved.hashtags);
      setChecklist(saved.checklist);
      onPromoUpdated?.(activeEvent.id, saved);
      showSavedFeedback("Edits saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save AI promo edits");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog modal-dialog-wide ai-promo-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-promo-modal-title"
      >
        <div className="modal-header">
          <div className="attendees-modal-heading">
            <div className="ai-promo-header-meta">
              <span className="club-badge">{activeEvent.clubName}</span>
              <span className="ai-disclaimer-pill">AI Assistant</span>
            </div>
            <h2 id="ai-promo-modal-title">AI Promo &amp; Checklist – {activeEvent.title}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close AI Promo modal"
          >
            &times;
          </button>
        </div>

        <div className="ai-disclaimer-banner" role="note">
          <span className="ai-disclaimer-pill">AI-Generated</span>
          <p>{disclaimerText}</p>
        </div>

        <div className="ai-generate-bar">
          <div className="ai-tone-section">
            <span className="ai-tone-label" id="ai-tone-group-label">
              Tone
            </span>
            <div
              className="ai-tone-bar"
              role="group"
              aria-labelledby="ai-tone-group-label"
            >
              {TONE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`ai-tone-btn${tone === option.value ? " active" : ""}`}
                  aria-pressed={tone === option.value}
                  disabled={isBusy}
                  onClick={() => setTone(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn primary ai-generate-btn"
            onClick={() => void handleGenerate()}
            disabled={isBusy}
          >
            {generating ? "Generating..." : "Generate Promo & Checklist"}
          </button>
        </div>

        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}

        {!promo ? (
          <div className="ai-empty-state">
            <p>
              Choose a tone and click <strong>Generate Promo &amp; Checklist</strong> to create a
              social media announcement, hashtags, and an organizer prep checklist from this
              event&apos;s details.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={onClose}
                disabled={isBusy}
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form className="ai-promo-body" onSubmit={handleSaveEdits} noValidate>
            <div className="ai-section">
              <div className="ai-section-header">
                <label className="ai-section-title" htmlFor="ai-social-post-input">
                  Social media post
                </label>
                <button
                  type="button"
                  className="btn secondary btn-sm"
                  onClick={() => void handleCopyPost()}
                  disabled={!socialPost.trim()}
                >
                  {copied ? "Copied!" : "Copy Post"}
                </button>
              </div>
              <textarea
                id="ai-social-post-input"
                className="ai-post-textarea"
                rows={6}
                value={socialPost}
                onChange={(e) => {
                  setSocialPost(e.target.value);
                  setSaveMessage(null);
                }}
                disabled={isBusy}
              />
            </div>

            {hashtags.length > 0 && (
              <div className="ai-section">
                <span className="ai-section-title">Hashtags</span>
                <ul className="ai-hashtags-list" aria-label="Suggested hashtags">
                  {hashtags.map((tag, index) => (
                    <li key={`${tag}-${index}`} className="ai-hashtag-chip">
                      {tag}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ai-section">
              <div className="ai-section-header">
                <span className="ai-section-title">Organizer preparation checklist</span>
                <span className="attendees-stat-pill" aria-live="polite">
                  <strong>{completedCount}</strong> / {checklist.length} done
                </span>
              </div>

              {checklist.length === 0 ? (
                <p className="ai-checklist-empty">No checklist items generated.</p>
              ) : (
                <ul className="ai-checklist" aria-label="Organizer preparation checklist">
                  {checklist.map((item, index) => (
                    <li
                      key={item.id || `${item.task}-${index}`}
                      className={`ai-checklist-item${item.done ? " is-done" : ""}`}
                    >
                      <label className="ai-checklist-label">
                        <input
                          type="checkbox"
                          checked={item.done}
                          disabled={isBusy}
                          onChange={() => void handleToggleChecklist(index)}
                        />
                        <span className="ai-checklist-content">
                          <span className="ai-checklist-task">{item.task}</span>
                          {item.owner && (
                            <span className="ai-checklist-owner">{item.owner}</span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="modal-actions ai-modal-footer">
              <div className="ai-save-status" role="status" aria-live="polite">
                {saveMessage ?? ""}
              </div>
              <div className="ai-modal-footer-buttons">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={onClose}
                  disabled={isBusy}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn primary"
                  disabled={isBusy || !socialPost.trim()}
                >
                  {saving ? "Saving..." : "Save Edits"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
