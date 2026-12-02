const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTING = /[",\r\n]/;

export interface AttendeeCsvRow {
  name: string;
  email: string;
  status: string;
  registeredAt: Date | string;
}

export function escapeCsvCell(value: string): string {
  const neutralized = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  if (NEEDS_QUOTING.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function formatAttendeesCsv(rows: readonly AttendeeCsvRow[]): string {
  const header = ["Name", "Email", "Status", "Registered At"].map(escapeCsvCell).join(",");
  const lines = rows.map((row) => {
    const registeredAt =
      row.registeredAt instanceof Date ? row.registeredAt.toISOString() : row.registeredAt;
    return [row.name, row.email, row.status, registeredAt].map(escapeCsvCell).join(",");
  });
  return [header, ...lines].join("\r\n");
}
