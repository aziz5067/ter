import { api } from "./api.js";
import { initPage, renderAreaHead } from "./layout.js";
import { el, $, $$, clear, fmtSlot, timeAgo, personIcon, openDialog, toast, announce, showFieldErrors, clearErrors } from "./dom.js";

const user = await initPage({ role: "organisation", protectedPage: true });
renderAreaHead(user, "/org-applications.html");

let apps = [];
let filter = "all";
let reviewing = null;

const label = s => s[0].toUpperCase() + s.slice(1);

try { apps = (await api("/org/applications")).applications; }
catch (e) { $("#app-list").before(el("p", { class: "form-banner", role: "alert" }, e.message)); }

/* ---------- Filters and list ---------- */

function paintChips() {
    const box = clear($("#chips"));
    ["all", "accepted", "rejected", "pending"].forEach(f => {
        const count = f === "all" ? apps.length : apps.filter(a => a.status === f).length;
        box.append(el("button", { type: "button", class: "chip", "aria-pressed": String(filter === f), onclick: () => { filter = f; paint(); } }, label(f) + " (" + count + ")"));
    });
}

async function decide(app, status) {
    try {
        const { application } = await api("/org/applications/" + encodeURIComponent(app.id) + "/decision", { method: "POST", body: { status } });
        Object.assign(app, application);
        announce(app.volunteer.name + (status === "pending" ? ": decision undone." : " " + status + "."));
    } catch (e) { toast(e.message); }
    paint();
}

function decisionControls(app) {
    if (app.status === "pending") {
        return [
            el("button", { type: "button", class: "btn btn-small btn-ok", "aria-label": "Accept " + app.volunteer.name, onclick: () => decide(app, "accepted") }, "Accept"),
            el("button", { type: "button", class: "btn btn-small btn-no", "aria-label": "Reject " + app.volunteer.name, onclick: () => decide(app, "rejected") }, "Reject")];
    }
    return [el("span", { class: "decided decided-" + app.status }, label(app.status)),
        el("button", { type: "button", class: "undo", "aria-label": "Undo the decision on " + app.volunteer.name, onclick: () => decide(app, "pending") }, "Undo")];
}

function paint() {
    paintChips();
    const shown = filter === "all" ? apps : apps.filter(a => a.status === filter);
    const list = clear($("#app-list"));
    shown.forEach(app => list.append(el("li", { class: "app-row" },
        personIcon(),
        el("div", { class: "app-text" }, el("strong", {}, app.volunteer.name), el("span", { class: "meta" }, app.opportunity.title)),
        el("div", { class: "app-decision" }, decisionControls(app)),
        el("div", { class: "app-review" },
            el("p", { class: "applied" }, timeAgo(app.createdAt)),
            el("button", { type: "button", class: "btn btn-small btn-square", "aria-label": "Review " + app.volunteer.name + "'s application", onclick: () => openReview(app) }, "Review")))));
    const empty = $("#app-empty");
    empty.hidden = shown.length > 0;
    empty.textContent = apps.length === 0 ? "You have no applicants" : "No " + (filter === "all" ? "" : filter + " ") + "applications to show.";
    if (reviewing && $("#dlg-review").open) { fillReview(reviewing); }
}

/* ---------- Review panel ---------- */

function fillReview(app) {
    $("#review-name").textContent = app.volunteer.name;
    $("#review-role").textContent = "Applied for " + app.opportunity.title;
    $("#review-email").textContent = app.volunteer.email;
    $("#review-slot").textContent = fmtSlot(app.slotDate, app.slotTime);
    $("#review-age").textContent = app.volunteer.age == null ? "Not given" : app.volunteer.age;

    const skills = clear($("#review-skills"));
    const ordered = [...app.matchedSkills.map(s => [s, true]), ...app.otherSkills.map(s => [s, false])];
    if (ordered.length === 0) { skills.append(el("li", { class: "extra" }, "This volunteer has not added any skills yet.")); }
    ordered.forEach(([skill, match]) => skills.append(el("li", {},
        el("span", { class: match ? "tick" : "extra", "aria-hidden": "true" }, match ? "✓" : "•"),
        el("span", { class: match ? "" : "extra" }, skill, match ? el("span", { class: "sr-only" }, " (asked for in this role)") : null))));
    const missing = $("#review-missing");
    missing.hidden = app.missingSkills.length === 0;
    missing.textContent = "Not listed by this volunteer: " + app.missingSkills.join(", ") + ".";

    const photo = clear($("#review-photo"));
    if (app.volunteer.photo) { photo.append(el("img", { src: app.volunteer.photo, alt: "" })); } else { photo.append(personIcon()); }

    const actions = clear($("#review-actions"));
    if (app.status === "pending") {
        actions.append(
            el("button", { type: "button", class: "btn btn-ok", onclick: async () => { await decide(app, "accepted"); $("#dlg-review").close(); } }, "Accept"),
            el("button", { type: "button", class: "btn btn-no", onclick: async () => { await decide(app, "rejected"); $("#dlg-review").close(); } }, "Reject"));
    } else {
        actions.append(el("span", { class: "decided decided-" + app.status }, label(app.status)));
    }
}

function openReview(app) {
    reviewing = app;
    fillReview(app);
    openDialog("dlg-review");
}
$("#dlg-review").addEventListener("close", () => { reviewing = null; });

/* ---------- Questions ---------- */

async function loadQuestions() {
    let questions = [];
    try { questions = (await api("/org/questions")).questions; } catch (e) { toast(e.message); }
    const box = clear($("#questions"));
    $("#questions-empty").hidden = questions.length > 0;
    questions.forEach(q => {
        const item = el("div", { class: "q-item" },
            el("strong", {}, q.title), el("p", {}, q.from + " asked: " + q.text));
        if (q.answer) {
            item.append(el("p", { class: "q-answer" }, "Your answer: " + q.answer));
        } else {
            const area = el("textarea", { id: "answer-" + q.id, name: "answer", maxlength: "1000", "aria-label": "Your answer to " + q.from });
            const form = el("form", { class: "field", novalidate: true }, area, el("button", { type: "submit", class: "btn btn-small btn-square" }, "Send answer"));
            form.addEventListener("submit", async event => {
                event.preventDefault();
                clearErrors(form);
                try {
                    await api("/org/questions/" + encodeURIComponent(q.id) + "/answer", { method: "POST", body: { answer: area.value } });
                    announce("Answer sent.");
                    loadQuestions();
                } catch (e) { showFieldErrors(form, e.fields || {}, e.message); }
            });
            item.append(form);
        }
        box.append(item);
    });
}

paint();
loadQuestions();

const wanted = new URLSearchParams(location.search).get("review");
if (wanted) {
    const app = apps.find(a => a.id === wanted);
    if (app) { openReview(app); }
}
