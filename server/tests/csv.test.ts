import { describe, expect, it } from "vitest";
import { escapeCsvCell, formatAttendeesCsv } from "../src/lib/csv.js";

describe("CSV utilities", () => {
  describe("escapeCsvCell", () => {
    it("leaves plain strings untouched", () => {
      expect(escapeCsvCell("Nguyen Van A")).toBe("Nguyen Van A");
      expect(escapeCsvCell("student@fpt.edu.vn")).toBe("student@fpt.edu.vn");
    });

    it("neutralizes spreadsheet formula injection prefixes (=, +, -, @)", () => {
      expect(escapeCsvCell("=SUM(A1:A10)")).toBe("'=SUM(A1:A10)");
      expect(escapeCsvCell("+1+2")).toBe("'+1+2");
      expect(escapeCsvCell("-2+3")).toBe("'-2+3");
      expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    });

    it("neutralizes leading tab and carriage return characters", () => {
      expect(escapeCsvCell("\t=cmd")).toBe("'\t=cmd");
      expect(escapeCsvCell("\r=cmd")).toBe(`"'\r=cmd"`);
    });

    it("wraps values containing commas in double quotes", () => {
      expect(escapeCsvCell("Tran, Minh")).toBe('"Tran, Minh"');
    });

    it("escapes embedded double quotes by doubling them", () => {
      expect(escapeCsvCell('Le "Ace" Huy')).toBe('"Le ""Ace"" Huy"');
    });

    it("wraps values containing newlines (LF and CRLF) in double quotes", () => {
      expect(escapeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
      expect(escapeCsvCell("Line 1\r\nLine 2")).toBe('"Line 1\r\nLine 2"');
    });

    it("both neutralizes formula prefix and quotes when combined with special characters", () => {
      expect(escapeCsvCell('=HYPERLINK("https://example.com","Click")')).toBe(
        `"'=HYPERLINK(""https://example.com"",""Click"")"`,
      );
    });
  });

  describe("formatAttendeesCsv", () => {
    it("returns only the header row when attendee list is empty", () => {
      expect(formatAttendeesCsv([])).toBe("Name,Email,Status,Registered At");
    });

    it("formats rows with CRLF endings, ISO dates, and sanitized cells", () => {
      const csv = formatAttendeesCsv([
        {
          name: "Nguyen, Minh",
          email: "minh@fpt.edu.vn",
          status: "CHECKED_IN",
          registeredAt: new Date("2026-12-20T10:30:00.000Z"),
        },
        {
          name: '=CMD("calc")',
          email: "huy@fpt.edu.vn",
          status: "REGISTERED",
          registeredAt: "2026-12-20T11:00:00.000Z",
        },
        {
          name: "+42\nMultiline",
          email: "truong@fpt.edu.vn",
          status: "REGISTERED",
          registeredAt: "2026-12-20T11:15:00.000Z",
        },
      ]);

      const expected = [
        "Name,Email,Status,Registered At",
        '"Nguyen, Minh",minh@fpt.edu.vn,CHECKED_IN,2026-12-20T10:30:00.000Z',
        `"'=CMD(""calc"")",huy@fpt.edu.vn,REGISTERED,2026-12-20T11:00:00.000Z`,
        `"'+42\nMultiline",truong@fpt.edu.vn,REGISTERED,2026-12-20T11:15:00.000Z`,
      ].join("\r\n");

      expect(csv).toBe(expected);
    });
  });
});
