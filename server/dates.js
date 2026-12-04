// Dates are plain "YYYY-MM-DD" strings in UK time, so they compare correctly
// with < and > and never shift because of the server's time zone.
import { TIME_ZONE } from "./constants.js";

export function todayISO() {
    return new Date().toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}

export function isRealDate(iso) {
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) { return false; }
    const d = new Date(iso + "T12:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === iso;
}

export function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

export function weekday(iso) {
    return new Date(iso + "T12:00:00Z").getUTCDay();   // 0 = Sunday
}

// First date on or after today + minDaysAhead that falls on the given weekday.
export function nextWeekday(dow, minDaysAhead) {
    let d = addDays(todayISO(), minDaysAhead);
    while (weekday(d) !== dow) { d = addDays(d, 1); }
    return d;
}

export function ageOn(dobISO, onISO = todayISO()) {
    if (!isRealDate(dobISO)) { return null; }
    const [by, bm, bd] = dobISO.split("-").map(Number);
    const [y, m, d] = onISO.split("-").map(Number);
    let age = y - by;
    if (m < bm || (m === bm && d < bd)) { age -= 1; }
    return age;
}
