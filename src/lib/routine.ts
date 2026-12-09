import type { Recurrence } from "@prisma/client";
import { weekdayOf, ymdFromDate } from "./time";

export type TaskSchedule = {
  recurrence: Recurrence;
  daysOfWeek: number[];
  onceDate: Date | null;
};

/** Does a routine task apply on the given Dubai calendar date? */
export function taskAppliesOn(t: TaskSchedule, date: string): boolean {
  switch (t.recurrence) {
    case "DAILY":
      return true;
    case "WEEKDAYS": {
      const d = weekdayOf(date);
      return d >= 1 && d <= 5;
    }
    case "CUSTOM":
      return t.daysOfWeek.includes(weekdayOf(date));
    case "ONCE":
      return !!t.onceDate && ymdFromDate(t.onceDate) === date;
  }
}
