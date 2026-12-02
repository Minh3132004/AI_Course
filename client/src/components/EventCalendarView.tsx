import { useMemo, useState } from "react";
import type { ClubEvent } from "../types/event";

interface EventCalendarViewProps {
  events: ClubEvent[];
  onSelectEvent: (event: ClubEvent) => void;
  initialDate?: Date;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function toDateKey(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function getEventDateKey(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return "";
  return toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function EventCalendarView({
  events,
  onSelectEvent,
  initialDate,
}: EventCalendarViewProps) {
  const defaultAnchor = useMemo(() => {
    if (initialDate) {
      return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [initialDate]);

  const [viewMonth, setViewMonth] = useState<Date>(defaultAnchor);

  const year = viewMonth.getFullYear();
  const monthIndex = viewMonth.getMonth();

  const monthHeading = viewMonth.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });

  const eventsByDay = useMemo(() => {
    const map = new Map<string, ClubEvent[]>();
    for (const ev of events) {
      const key = getEventDateKey(ev.startsAt);
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.push(ev);
      } else {
        map.set(key, [ev]);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    }
    return map;
  }, [events]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;

    const cells: Array<{
      key: string;
      dayNumber: number | null;
      dateKey: string;
      events: ClubEvent[];
    }> = [];

    for (let i = 0; i < totalCells; i += 1) {
      const dayNumber = i - firstDayOfWeek + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) {
        cells.push({
          key: `empty-${year}-${monthIndex}-${i}`,
          dayNumber: null,
          dateKey: "",
          events: [],
        });
      } else {
        const dateKey = toDateKey(year, monthIndex, dayNumber);
        cells.push({
          key: dateKey,
          dayNumber,
          dateKey,
          events: eventsByDay.get(dateKey) ?? [],
        });
      }
    }

    return cells;
  }, [year, monthIndex, eventsByDay]);

  const monthEventCount = useMemo(
    () => calendarCells.reduce((sum, cell) => sum + cell.events.length, 0),
    [calendarCells],
  );

  const today = new Date();
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  function goPrevMonth() {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }

  function goNextMonth() {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }

  function goToday() {
    const now = new Date();
    setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  return (
    <section className="panel calendar-panel" aria-label="Events calendar view">
      <div className="calendar-toolbar">
        <div className="calendar-heading-group">
          <h2 className="calendar-month-title">{monthHeading}</h2>
          <span className="calendar-month-count">
            {monthEventCount} {monthEventCount === 1 ? "event" : "events"} this month
          </span>
        </div>

        <div className="calendar-nav-controls" role="group" aria-label="Calendar navigation">
          <button
            type="button"
            className="btn secondary btn-sm"
            onClick={goPrevMonth}
            aria-label="Previous month"
          >
            &larr; Prev
          </button>
          <button
            type="button"
            className="btn secondary btn-sm"
            onClick={goToday}
            aria-label="Go to current month"
          >
            Today
          </button>
          <button
            type="button"
            className="btn secondary btn-sm"
            onClick={goNextMonth}
            aria-label="Next month"
          >
            Next &rarr;
          </button>
        </div>
      </div>

      <div className="calendar-grid-wrap">
        <div className="calendar-weekdays" role="row">
          {WEEKDAYS.map((day) => (
            <div key={day} className="calendar-weekday" role="columnheader">
              {day}
            </div>
          ))}
        </div>

        <div className="calendar-grid" role="grid" aria-label={`Calendar for ${monthHeading}`}>
          {calendarCells.map((cell) => {
            const isToday = cell.dateKey === todayKey;
            return (
              <div
                key={cell.key}
                role="gridcell"
                className={`calendar-cell${cell.dayNumber === null ? " is-empty" : ""}${
                  isToday ? " is-today" : ""
                }`}
              >
                {cell.dayNumber !== null && (
                  <>
                    <span className="calendar-day-number">{cell.dayNumber}</span>
                    {cell.events.length > 0 && (
                      <ul className="calendar-day-events">
                        {cell.events.map((ev) => {
                          const timeText = new Date(ev.startsAt).toLocaleTimeString(undefined, {
                            hour: "2-digit",
                            minute: "2-digit",
                          });
                          return (
                            <li key={ev.id}>
                              <button
                                type="button"
                                className={`calendar-event-chip status-${ev.status.toLowerCase()}`}
                                onClick={() => onSelectEvent(ev)}
                                aria-label={`Open details for ${ev.title} at ${timeText}`}
                              >
                                <span className="calendar-event-time">{timeText}</span>
                                <span className="calendar-event-title">{ev.title}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
