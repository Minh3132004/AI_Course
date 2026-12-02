import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnalyticsSection } from "../src/components/AnalyticsSection";
import { EventCalendarView } from "../src/components/EventCalendarView";
import { EventCard } from "../src/components/EventCard";
import { NotificationsBell } from "../src/components/NotificationsBell";
import { QrTicketBadge } from "../src/components/QrTicketBadge";
import type { AuthUser } from "../src/types/auth";
import type { ClubEvent } from "../src/types/event";

const sampleUser: AuthUser = {
  id: "user-1",
  email: "student@university.edu.vn",
  name: "Le Minh Khoa",
  role: "MEMBER",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function makeEvent(overrides: Partial<ClubEvent> = {}): ClubEvent {
  return {
    id: "ev-cal-1",
    clubName: "F-Code",
    title: "React 19 Deep Dive",
    category: "WORKSHOP",
    location: "Gamma Hall 301",
    startsAt: "2026-12-15T10:00:00.000Z",
    capacity: 40,
    status: "PUBLISHED",
    description: "Hands-on React 19 session.",
    registeredCount: 18,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Package A UI components", () => {
  it("EventCalendarView renders month grid, navigates months, and opens event detail on click", async () => {
    const user = userEvent.setup();
    const onSelectEvent = vi.fn();
    const decEvent = makeEvent({
      id: "ev-dec",
      title: "Winter Hackathon",
      startsAt: "2026-12-15T09:30:00.000Z",
    });

    render(
      <EventCalendarView
        events={[decEvent]}
        onSelectEvent={onSelectEvent}
        initialDate={new Date(2026, 11, 1)}
      />,
    );

    expect(screen.getByRole("grid", { name: /Calendar for/i })).toBeInTheDocument();
    expect(screen.getByText("Sun")).toBeInTheDocument();
    expect(screen.getByText("Sat")).toBeInTheDocument();
    expect(screen.getByText(/1 event this month/i)).toBeInTheDocument();

    const eventChip = screen.getByRole("button", {
      name: /Open details for Winter Hackathon/i,
    });
    expect(eventChip).toBeInTheDocument();

    await user.click(eventChip);
    expect(onSelectEvent).toHaveBeenCalledTimes(1);
    expect(onSelectEvent).toHaveBeenCalledWith(decEvent);

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText(/0 events this month/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByText(/1 event this month/i)).toBeInTheDocument();
  });

  it("QrTicketBadge renders deterministic SVG QR matrix and ticket code", () => {
    render(<QrTicketBadge ticketCode="CLUB-2026-XYZ99" eventTitle="AI Workshop" />);

    const svg = screen.getByRole("img", {
      name: "QR ticket code CLUB-2026-XYZ99 for AI Workshop",
    });
    expect(svg).toBeInTheDocument();
    expect(svg.querySelectorAll("rect").length).toBeGreaterThan(20);
    expect(screen.getByTestId("qr-ticket-code")).toHaveTextContent("CLUB-2026-XYZ99");
    expect(
      screen.getByRole("button", { name: "Copy ticket code CLUB-2026-XYZ99" }),
    ).toBeInTheDocument();
  });

  it("AnalyticsSection fetches and renders KPI cards, category bars, and Top Active Clubs leaderboard", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        totals: {
          events: 14,
          clubs: 6,
          users: 48,
          registrations: 210,
          checkedIn: 168,
          checkInRate: 80,
        },
        averageRating: 4.7,
        eventsByCategory: [
          { category: "WORKSHOP", count: 8 },
          { category: "TALKSHOW", count: 4 },
          { category: "COMPETITION", count: 2 },
        ],
        topClubs: [
          {
            id: "club-1",
            name: "F-Code",
            code: "FCODE",
            category: "TECH",
            eventCount: 7,
            memberCount: 42,
            followerCount: 85,
          },
          {
            id: "club-2",
            name: "F-Media",
            code: "FMEDIA",
            category: "MEDIA",
            eventCount: 4,
            memberCount: 25,
            followerCount: 40,
          },
        ],
      }),
    } as Response);

    render(<AnalyticsSection />);

    await waitFor(() => {
      expect(screen.getByTestId("analytics-total-events")).toHaveTextContent("14");
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("analytics-total-clubs")).toHaveTextContent("6");
    expect(screen.getByTestId("analytics-total-registrations")).toHaveTextContent("210");
    expect(screen.getByTestId("analytics-checkin-rate")).toHaveTextContent("80%");
    expect(
      screen.getByRole("progressbar", { name: "Overall event check-in rate" }),
    ).toHaveAttribute("aria-valuenow", "80");
    expect(screen.getByText("WORKSHOP")).toBeInTheDocument();
    expect(screen.getByText("F-Code")).toBeInTheDocument();
    expect(screen.getByText("FCODE")).toBeInTheDocument();
    expect(screen.getByText("F-Media")).toBeInTheDocument();
  });

  it("NotificationsBell renders unread badge and opens notifications dropdown", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        unreadCount: 2,
        notifications: [
          {
            id: "notif-1",
            type: "BROADCAST",
            title: "Room Updated",
            message: "AI Workshop moved to Gamma 305.",
            read: false,
            createdAt: "2026-12-01T10:00:00.000Z",
          },
          {
            id: "notif-2",
            type: "WAITLIST",
            title: "Seat Confirmed",
            message: "You moved off the waitlist!",
            read: false,
            createdAt: "2026-12-01T11:00:00.000Z",
          },
        ],
      }),
    } as Response);

    render(<NotificationsBell currentUser={sampleUser} />);

    await waitFor(() => {
      expect(screen.getByTestId("notifications-unread-badge")).toHaveTextContent("2");
    });

    const bellButton = screen.getByRole("button", { name: "Notifications (2 unread)" });
    await user.click(bellButton);

    expect(screen.getByText("Room Updated")).toBeInTheDocument();
    expect(screen.getByText("AI Workshop moved to Gamma 305.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark all read" })).toBeEnabled();
  });

  it("EventCard supports bookmark toggle and Waitlist CTA when event is full", async () => {
    const user = userEvent.setup();
    const onToggleBookmark = vi.fn();
    const onJoinWaitlist = vi.fn();
    const fullEvent = makeEvent({
      title: "Full Capacity Talk",
      registeredCount: 40,
      capacity: 40,
      status: "FULL",
      isRegistered: false,
    });

    render(
      <EventCard
        event={fullEvent}
        currentUser={sampleUser}
        isBookmarked={false}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleBookmark={onToggleBookmark}
        onJoinWaitlist={onJoinWaitlist}
      />,
    );

    const bookmarkBtn = screen.getByRole("button", {
      name: "Bookmark Full Capacity Talk",
    });
    await user.click(bookmarkBtn);
    expect(onToggleBookmark).toHaveBeenCalledWith(fullEvent);

    expect(
      screen.getByRole("button", { name: "Full Capacity Talk is full" }),
    ).toBeDisabled();

    const waitlistBtn = screen.getByRole("button", {
      name: "Join waitlist for Full Capacity Talk",
    });
    await user.click(waitlistBtn);
    expect(onJoinWaitlist).toHaveBeenCalledWith(fullEvent);
  });
});
