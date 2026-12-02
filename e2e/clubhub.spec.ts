import { expect, test } from "@playwright/test";

test("organizer creates an event, student registers, verifies My Tickets, and cancels registration", async ({
  page,
}) => {
  const uniqueId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const organizerName = `Org Lead ${uniqueId}`;
  const organizerEmail = `org.${uniqueId}@university.edu.vn`;
  const studentName = `Student User ${uniqueId}`;
  const studentEmail = `student.${uniqueId}@university.edu.vn`;
  const password = "Password123!";
  const clubName = `F-Code ${uniqueId}`;
  const eventTitle = `AI Agents E2E Workshop ${uniqueId}`;

  // 1. Open /
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Club Events" })).toBeVisible();

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });

  // 2. Register as Organizer
  await mainNav.getByRole("button", { name: "Sign Up", exact: true }).click();
  const authDialog = page.getByRole("dialog", { name: "Create your ClubHub account" });
  await expect(authDialog).toBeVisible();

  await authDialog.getByLabel(/Full name/i).fill(organizerName);
  await authDialog.getByLabel(/Email/i).fill(organizerEmail);
  await authDialog.getByLabel(/Password/i).fill(password);
  await authDialog.getByRole("radio", { name: /Organizer \(Club Lead\)/i }).check();
  await authDialog.getByRole("button", { name: "Sign Up" }).click();

  await expect(authDialog).toBeHidden();
  await expect(mainNav.getByText(organizerName)).toBeVisible();
  await expect(mainNav.getByRole("button", { name: "Log out" })).toBeVisible();

  // 3. Create an Event
  await expect(page.getByRole("heading", { name: "Create club event" })).toBeVisible();
  await page.getByLabel("Club name *").fill(clubName);
  await page.getByRole("combobox", { name: /Category \*/i }).selectOption("WORKSHOP");
  await page.getByLabel("Event title *").fill(eventTitle);
  await page.getByLabel("Venue / Link *").fill("Gamma Hall 301");
  await page.getByLabel(/Capacity/i).fill("30");
  await page.getByLabel(/Description/i).fill("End-to-end Playwright verification session.");
  await page.getByRole("button", { name: "Create event" }).click();

  // 4. Verify event card appears
  const eventCard = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: eventTitle }),
  });
  await expect(eventCard).toBeVisible();
  await expect(eventCard.getByText(clubName)).toBeVisible();
  await expect(eventCard.getByText("WORKSHOP", { exact: true })).toBeVisible();
  await expect(
    eventCard.getByRole("progressbar", { name: `Seat usage for ${eventTitle}` }),
  ).toHaveAttribute("aria-valuenow", "0");
  await expect(
    eventCard.getByRole("progressbar", { name: `Seat usage for ${eventTitle}` }),
  ).toHaveAttribute("aria-valuemax", "30");
  await expect(eventCard.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(eventCard.getByRole("button", { name: "Delete" })).toBeVisible();

  // 5. Sign out
  await mainNav.getByRole("button", { name: "Log out" }).click();
  await expect(mainNav.getByRole("button", { name: "Sign Up", exact: true })).toBeVisible();

  // 6. Register as Student
  await mainNav.getByRole("button", { name: "Sign Up", exact: true }).click();
  await expect(authDialog).toBeVisible();

  await authDialog.getByLabel(/Full name/i).fill(studentName);
  await authDialog.getByLabel(/Email/i).fill(studentEmail);
  await authDialog.getByLabel(/Password/i).fill(password);
  await authDialog.getByRole("radio", { name: /Member \(Student\)/i }).check();
  await authDialog.getByRole("button", { name: "Sign Up" }).click();

  await expect(authDialog).toBeHidden();
  await expect(mainNav.getByText(studentName)).toBeVisible();

  // 7. Click Register on the event
  await expect(eventCard).toBeVisible();
  await expect(eventCard.getByRole("button", { name: "Edit" })).toBeHidden();
  await expect(eventCard.getByRole("button", { name: "Delete" })).toBeHidden();

  await eventCard.getByRole("button", { name: `Register for ${eventTitle}` }).click();

  // 8. Verify seat count updates & appears in My Tickets
  await expect(
    eventCard.getByRole("progressbar", { name: `Seat usage for ${eventTitle}` }),
  ).toHaveAttribute("aria-valuenow", "1");
  await expect(eventCard.getByText("Registered", { exact: true })).toBeVisible();
  await expect(
    eventCard.getByRole("button", { name: `Cancel registration for ${eventTitle}` }),
  ).toBeVisible();

  await mainNav.getByRole("tab", { name: "My Tickets" }).click();
  await expect(page.getByRole("heading", { name: "My Tickets" })).toBeVisible();

  const ticketCard = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: eventTitle }),
  });
  await expect(ticketCard).toBeVisible();
  await expect(ticketCard.getByText("Registered", { exact: true })).toBeVisible();

  // 9. Cancel registration and verify ticket is removed & seat count decrements
  page.once("dialog", (dialog) => dialog.accept());
  await ticketCard.getByRole("button", { name: `Cancel registration for ${eventTitle}` }).click();
  await expect(ticketCard).toBeHidden();

  await mainNav.getByRole("tab", { name: "Events" }).click();
  await expect(eventCard).toBeVisible();
  await expect(
    eventCard.getByRole("progressbar", { name: `Seat usage for ${eventTitle}` }),
  ).toHaveAttribute("aria-valuenow", "0");
  await expect(
    eventCard.getByRole("button", { name: `Register for ${eventTitle}` }),
  ).toBeVisible();
});
