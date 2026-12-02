import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EventCard } from "../src/components/EventCard";
import type { AuthUser } from "../src/types/auth";
import type { ClubEvent } from "../src/types/event";

const organizerUser: AuthUser = {
  id: "user-org-1",
  email: "organizer@university.edu.vn",
  name: "Nguyen Minh Anh",
  role: "ORGANIZER",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const studentUser: AuthUser = {
  id: "user-student-1",
  email: "student@university.edu.vn",
  name: "Tran Van Binh",
  role: "MEMBER",
  createdAt: "2026-01-02T00:00:00.000Z",
};

function makeEvent(overrides: Partial<ClubEvent> = {}): ClubEvent {
  return {
    id: "event-1",
    clubName: "F-Code",
    title: "AI Agents Workshop",
    category: "WORKSHOP",
    location: "Gamma Hall 301",
    startsAt: "2026-12-20T11:00:00.000Z",
    capacity: 50,
    status: "PUBLISHED",
    description: "Hands-on session on building agentic workflows.",
    organizerId: organizerUser.id,
    organizer: {
      id: organizerUser.id,
      name: organizerUser.name,
      email: organizerUser.email,
    },
    registeredCount: 12,
    isRegistered: false,
    myRegistrationStatus: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("EventCard", () => {
  it("renders title, club, category, status, organizer, and seat capacity bar", () => {
    const event = makeEvent();

    render(
      <EventCard
        event={event}
        currentUser={null}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "AI Agents Workshop" })).toBeInTheDocument();
    expect(screen.getByText("F-Code")).toBeInTheDocument();
    expect(screen.getByText("WORKSHOP")).toBeInTheDocument();
    expect(screen.getByText("PUBLISHED")).toBeInTheDocument();
    expect(screen.getByText("Gamma Hall 301")).toBeInTheDocument();
    expect(screen.getByText("Nguyen Minh Anh")).toBeInTheDocument();
    expect(screen.getByText("Hands-on session on building agentic workflows.")).toBeInTheDocument();

    const progressbar = screen.getByRole("progressbar", {
      name: "Seat usage for AI Agents Workshop",
    });
    expect(progressbar).toHaveAttribute("aria-valuemin", "0");
    expect(progressbar).toHaveAttribute("aria-valuemax", "50");
    expect(progressbar).toHaveAttribute("aria-valuenow", "12");
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("/ 50")).toBeInTheDocument();
  });

  it("hides Edit, Delete, and Attendees buttons for non-organizers and guests", () => {
    const event = makeEvent();
    const { rerender } = render(
      <EventCard
        event={event}
        currentUser={studentUser}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRegister={vi.fn()}
        onOpenAttendees={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /View attendees for AI Agents Workshop/i }),
    ).not.toBeInTheDocument();

    rerender(
      <EventCard
        event={event}
        currentUser={null}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRegister={vi.fn()}
        onOpenAttendees={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Register for AI Agents Workshop/i }),
    ).not.toBeInTheDocument();
  });

  it("shows Edit, Delete, and Attendees buttons for the event organizer and triggers handlers", async () => {
    const user = userEvent.setup();
    const event = makeEvent();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onOpenAttendees = vi.fn();

    render(
      <EventCard
        event={event}
        currentUser={organizerUser}
        onEdit={onEdit}
        onDelete={onDelete}
        onOpenAttendees={onOpenAttendees}
      />,
    );

    const attendeesBtn = screen.getByRole("button", {
      name: "View attendees for AI Agents Workshop (12)",
    });
    const editBtn = screen.getByRole("button", { name: "Edit" });
    const deleteBtn = screen.getByRole("button", { name: "Delete" });

    expect(attendeesBtn).toBeInTheDocument();
    expect(editBtn).toBeInTheDocument();
    expect(deleteBtn).toBeInTheDocument();

    await user.click(attendeesBtn);
    await user.click(editBtn);
    await user.click(deleteBtn);

    expect(onOpenAttendees).toHaveBeenCalledTimes(1);
    expect(onOpenAttendees).toHaveBeenCalledWith(event);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(event);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(event);
  });

  it("fires onRegister when a signed-in student clicks Register Seat", async () => {
    const user = userEvent.setup();
    const event = makeEvent();
    const onRegister = vi.fn();

    render(
      <EventCard
        event={event}
        currentUser={studentUser}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRegister={onRegister}
      />,
    );

    const registerBtn = screen.getByRole("button", {
      name: "Register for AI Agents Workshop",
    });
    expect(registerBtn).toHaveTextContent("Register Seat");
    expect(registerBtn).toBeEnabled();

    await user.click(registerBtn);

    expect(onRegister).toHaveBeenCalledTimes(1);
    expect(onRegister).toHaveBeenCalledWith(event);
  });

  it("shows Registered badge and fires onCancelRegistration for a registered student", async () => {
    const user = userEvent.setup();
    const event = makeEvent({
      isRegistered: true,
      myRegistrationStatus: "REGISTERED",
    });
    const onCancelRegistration = vi.fn();

    render(
      <EventCard
        event={event}
        currentUser={studentUser}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onCancelRegistration={onCancelRegistration}
      />,
    );

    expect(screen.getByText("Registered")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Register for AI Agents Workshop" }),
    ).not.toBeInTheDocument();

    const cancelBtn = screen.getByRole("button", {
      name: "Cancel registration for AI Agents Workshop",
    });
    await user.click(cancelBtn);

    expect(onCancelRegistration).toHaveBeenCalledTimes(1);
    expect(onCancelRegistration).toHaveBeenCalledWith(event);
  });

  it("shows a disabled Event Full button when capacity is reached", () => {
    const event = makeEvent({
      registeredCount: 50,
      capacity: 50,
      status: "FULL",
      isRegistered: false,
    });

    render(
      <EventCard
        event={event}
        currentUser={studentUser}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRegister={vi.fn()}
      />,
    );

    const fullBtn = screen.getByRole("button", {
      name: "AI Agents Workshop is full",
    });
    expect(fullBtn).toBeDisabled();
    expect(fullBtn).toHaveTextContent("Event Full");
  });
});
