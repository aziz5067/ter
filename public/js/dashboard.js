import { api } from "./api.js";
import { initPage, renderAreaHead } from "./layout.js";
import { el, $, clear, fmtDay, fmtSlot, plural } from "./dom.js";

const user = await initPage({ role: "volunteer", protectedPage: true });

let data;
try { data = await api("/me/dashboard"); }
catch (e) { $("#area-head").after(el("p", { class: "form-banner", role: "alert" }, e.message)); throw e; }

renderAreaHead(user, "/dashboard.html");
$("#user-email").textContent = user.email;
$("#user-skills").textContent = user.skills || "No skills added yet";

/* ---------- Achievements ---------- */

const medal = (cls, unlocked, number, lockedText, label) =>
    el("div", { class: "medal" },
        el("div", { class: "medal-circle " + (unlocked ? cls : "medal-locked"), "aria-hidden": "true" }, unlocked ? String(number) : lockedText),
        label);

const medals = clear($("#medals"));
medals.append(
    medal("medal-bronze", data.applied >= 1, 1, "Apply to start achieving", "Applied to 1 opportunity" + (data.applied >= 1 ? " (earned)" : " (locked)")),
    medal("medal-silver", data.completed >= 5, 5, "Complete 5 to earn this", "Completed 5 (" + Math.min(data.completed, 5) + "/5)"),
    medal("medal-gold", data.completed >= 10, 10, "Complete 10 to earn this", "Completed 10 (" + Math.min(data.completed, 10) + "/10)"));

/* ---------- Applications: one page for both "history" and "no history" ---------- */

function row(app, extra) {
    const url = "/detail.html?id=" + encodeURIComponent(app.opportunityId);
    return el("li", { class: "row-item" },
        el("img", { class: "row-thumb", src: app.image, alt: "" }),
        el("div", { class: "row-text" },
            el("strong", {}, el("a", { href: url }, app.title)),
            el("span", { class: "meta" }, "Location: " + app.location),
            el("span", { class: "meta" }, "Date: " + fmtSlot(app.slotDate, app.slotTime))),
        extra);
}

function weekCalendar(app) {
    const date = new Date(app.slotDate + "T12:00:00");
    const sunday = new Date(date);
    sunday.setDate(date.getDate() - date.getDay());
    const days = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(sunday);
        d.setDate(sunday.getDate() + i);
        const on = d.toDateString() === date.toDateString();
        days.push(el("div", { class: on ? "on" : "", "aria-current": on ? "date" : null },
            d.toLocaleDateString("en-GB", { weekday: "short" }), el("b", {}, d.getDate())));
    }
    return el("div", { class: "shift-week" },
        el("p", { class: "month" }, date.toLocaleDateString("en-GB", { month: "short", year: "numeric" })),
        el("div", { class: "week", role: "group", "aria-label": "Week of " + fmtDay(sunday.toISOString().slice(0, 10)) }, days),
        el("p", { class: "time" }, app.slotTime));
}

if (!data.hasHistory) {
    $("#no-history").hidden = false;
} else {
    $("#history-sections").hidden = false;

    const upcoming = clear($("#upcoming"));
    if (data.upcoming.length === 0) { upcoming.append(el("p", { class: "empty-state" }, "No upcoming shifts yet. Once an organisation accepts you, your shift appears here.")); }
    data.upcoming.slice(0, 3).forEach(app => upcoming.append(el("div", { class: "shift" }, row(app), weekCalendar(app))));

    const list = clear($("#status-list"));
    if (data.statusList.length === 0) { list.append(el("li", { class: "empty-state" }, "Nothing waiting for a decision.")); }
    data.statusList.forEach(app => list.append(row(app, el("span", { class: "status status-" + app.status }, app.status[0].toUpperCase() + app.status.slice(1)))));

    const history = clear($("#history-list"));
    if (data.history.length === 0) { history.append(el("li", { class: "empty-state" }, "Roles you have completed will appear here.")); }
    data.history.forEach(app => history.append(row(app)));
}

/* ---------- Questions you asked ---------- */

if (data.questions.length > 0) {
    $("#questions-section").hidden = false;
    const box = clear($("#questions"));
    data.questions.forEach(q => box.append(el("div", { class: "q-item" },
        el("strong", {}, q.title),
        el("p", {}, "You asked: " + q.text),
        q.answer ? el("p", { class: "q-answer" }, "Answer: " + q.answer) : el("p", { class: "meta" }, "Waiting for an answer."))));
}
