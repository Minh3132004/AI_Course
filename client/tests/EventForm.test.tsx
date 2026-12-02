import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EventForm } from "../src/components/EventForm";
import type { Club } from "../src/types/club";

const sampleClubs: Club[] = [
  {
    id: "club-1",
    name: "JS Club",
    code: "JSC",
    category: "TECH",
    description: "Japanese Software Engineers Club",
    ownerId: "user-org-1",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("EventForm", () => {
  it("rejects empty title with an inline alert without calling onSubmit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <EventForm
        editing={null}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Club name/i), "F-Code");
    await user.type(screen.getByLabelText(/Event title/i), "   ");
    await user.type(screen.getByLabelText(/Venue \/ Link/i), "Gamma Hall 301");
    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Title is required.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects capacity below 5 with an inline alert without calling onSubmit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <EventForm
        editing={null}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Club name/i), "F-Code");
    await user.type(screen.getByLabelText(/Event title/i), "TypeScript Deep Dive");
    await user.type(screen.getByLabelText(/Venue \/ Link/i), "Alpha 202");

    const capacityInput = screen.getByLabelText(/Capacity/i);
    await user.clear(capacityInput);
    await user.type(capacityInput, "4");

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Capacity must be an integer between 5 and 500.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects capacity above 500 with an inline alert without calling onSubmit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <EventForm
        editing={null}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Club name/i), "F-Code");
    await user.type(screen.getByLabelText(/Event title/i), "Campus Hackathon");
    await user.type(screen.getByLabelText(/Venue \/ Link/i), "Main Auditorium");

    const capacityInput = screen.getByLabelText(/Capacity/i);
    await user.clear(capacityInput);
    await user.type(capacityInput, "501");

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Capacity must be an integer between 5 and 500.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("calls onSubmit with a normalized payload on valid submit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <EventForm
        editing={null}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Club name/i), "  F-Code  ");
    await user.selectOptions(screen.getByLabelText(/Category/i), "TALKSHOW");
    await user.type(screen.getByLabelText(/Event title/i), "  Building Full-Stack Apps  ");
    await user.type(screen.getByLabelText(/Venue \/ Link/i), "  Gamma Hall 301  ");

    const startInput = screen.getByLabelText(/Start time/i);
    await user.clear(startInput);
    await user.type(startInput, "2026-12-20T18:30");

    const capacityInput = screen.getByLabelText(/Capacity/i);
    await user.clear(capacityInput);
    await user.type(capacityInput, "80");

    await user.selectOptions(screen.getByLabelText(/^Status$/i), "PUBLISHED");
    await user.type(screen.getByLabelText(/Description/i), "  Bring your laptop.  ");

    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      clubName: "F-Code",
      title: "Building Full-Stack Apps",
      category: "TALKSHOW",
      location: "Gamma Hall 301",
      startsAt: new Date("2026-12-20T18:30").toISOString(),
      capacity: 80,
      status: "PUBLISHED",
      description: "Bring your laptop.",
    });
  });

  it("auto-fills clubName and includes clubId when selecting a registered club", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <EventForm
        editing={null}
        clubs={sampleClubs}
        submitting={false}
        serverError={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />,
    );

    await user.selectOptions(screen.getByLabelText(/Select a registered club/i), "club-1");
    expect(screen.getByLabelText(/Club name/i)).toHaveValue("JS Club");

    await user.type(screen.getByLabelText(/Event title/i), "Algorithm Practice");
    await user.type(screen.getByLabelText(/Venue \/ Link/i), "Beta 105");
    await user.click(screen.getByRole("button", { name: "Create event" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        clubId: "club-1",
        clubName: "JS Club",
        title: "Algorithm Practice",
        location: "Beta 105",
      }),
    );
  });
});
