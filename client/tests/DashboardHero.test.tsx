import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DashboardHero } from "../src/components/generated/DashboardHero";
import type { AuthUser } from "../src/types/auth";
import type { Club } from "../src/types/club";
import type { ClubEvent } from "../src/types/event";

const organizerUser: AuthUser = {
  id: "user-org-1",
  email: "organizer@university.edu.vn",
  name: "Nguyen Minh Anh",
  role: "ORGANIZER",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const memberUser: AuthUser = {
  id: "user-member-1",
  email: "member@university.edu.vn",
  name: "Tran Van Binh",
  role: "MEMBER",
  createdAt: "2026-01-02T00:00:00.000Z",
};

const sampleClubs: Club[] = [
  {
    id: "club-1",
    name: "F-Code",
    code: "FCODE",
    category: "TECH",
    description: "Software engineering club",
    ownerId: organizerUser.id,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "club-2",
    name: "F-Media",
    code: "FMEDIA",
    category: "MEDIA",
    description: "Campus photography & film club",
    ownerId: organizerUser.id,
    createdAt: "2026-01-02T00:00:00.000Z",
  },
];

function makeEvent(overrides: Partial<ClubEvent> = {}): ClubEvent {
  return {
    id: "event-1",
    clubName: "F-Code",
    title: "AI Workshop",
    category: "WORKSHOP",
    location: "Gamma Hall 301",
    startsAt: "2026-12-20T11:00:00.000Z",
    capacity: 50,
    status: "PUBLISHED",
    description: "Hands-on AI workshop.",
    registeredCount: 10,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("DashboardHero", () => {
  it("computes and displays live KPI metrics from events and clubs arrays", () => {
    const events: ClubEvent[] = [
      // Open: PUBLISHED with 12/50 seats
      makeEvent({ id: "ev-1", status: "PUBLISHED", capacity: 50, registeredCount: 12 }),
      // Open: PUBLISHED using _count fallback (5/30 seats)
      makeEvent({
        id: "ev-2",
        status: "PUBLISHED",
        capacity: 30,
        registeredCount: undefined,
        _count: { registrations: 5 },
      }),
      // Not open: PUBLISHED but already at capacity (20/20)
      makeEvent({ id: "ev-3", status: "PUBLISHED", capacity: 20, registeredCount: 20 }),
      // Not open: FULL
      makeEvent({ id: "ev-4", status: "FULL", capacity: 40, registeredCount: 40 }),
      // Not open: DRAFT
      makeEvent({ id: "ev-5", status: "DRAFT", capacity: 25, registeredCount: 0 }),
    ];

    render(
      <DashboardHero
        events={events}
        clubs={sampleClubs}
        currentUser={null}
        onSignIn={vi.fn()}
      />,
    );

    expect(screen.getByTestId("kpi-total-events")).toHaveTextContent("5");
    expect(screen.getByTestId("kpi-open-events")).toHaveTextContent("2");
    expect(screen.getByTestId("kpi-total-clubs")).toHaveTextContent("2");
    expect(screen.getByTestId("kpi-registered-seats")).toHaveTextContent("77");
  });

  it("renders accessible landmark region, h1 heading, and live metrics definition list", () => {
    render(
      <DashboardHero
        events={[]}
        clubs={[]}
        currentUser={null}
      />,
    );

    const region = screen.getByRole("region", { name: "Club Events" });
    expect(region).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Club Events" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Total Events")).toBeInTheDocument();
    expect(screen.getByText("Open Events")).toBeInTheDocument();
    expect(screen.getByText("Total Clubs")).toBeInTheDocument();
    expect(screen.getByText("Registered Seats")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-total-events")).toHaveTextContent("0");
    expect(screen.getByTestId("kpi-registered-seats")).toHaveTextContent("0");
  });

  it("shows New Event CTA for Organizer and calls onCreateEvent on click", async () => {
    const user = userEvent.setup();
    const onCreateEvent = vi.fn();
    const onSignIn = vi.fn();

    render(
      <DashboardHero
        events={[makeEvent()]}
        clubs={sampleClubs}
        currentUser={organizerUser}
        onCreateEvent={onCreateEvent}
        onSignIn={onSignIn}
      />,
    );

    const cta = screen.getByRole("button", { name: "New Event" });
    expect(cta).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign In" })).not.toBeInTheDocument();

    await user.click(cta);
    expect(onCreateEvent).toHaveBeenCalledTimes(1);
    expect(onSignIn).not.toHaveBeenCalled();
  });

  it("shows Sign In CTA for Guest and View My Tickets CTA for Member", async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn();
    const onViewTickets = vi.fn();

    const { rerender } = render(
      <DashboardHero
        events={[]}
        clubs={[]}
        currentUser={null}
        onCreateEvent={vi.fn()}
        onSignIn={onSignIn}
        onViewTickets={onViewTickets}
      />,
    );

    const signInBtn = screen.getByRole("button", { name: "Sign In" });
    expect(signInBtn).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New Event" })).not.toBeInTheDocument();

    await user.click(signInBtn);
    expect(onSignIn).toHaveBeenCalledTimes(1);

    rerender(
      <DashboardHero
        events={[]}
        clubs={[]}
        currentUser={memberUser}
        onCreateEvent={vi.fn()}
        onSignIn={onSignIn}
        onViewTickets={onViewTickets}
      />,
    );

    const ticketsBtn = screen.getByRole("button", { name: "View My Tickets" });
    expect(ticketsBtn).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign In" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New Event" })).not.toBeInTheDocument();

    await user.click(ticketsBtn);
    expect(onViewTickets).toHaveBeenCalledTimes(1);
  });
});
