import { api } from "./api.js";
import { initPage, renderAreaHead } from "./layout.js";
import { el, $, clear, fmtSlot, fmtDay, timeAgo, personIcon } from "./dom.js";

const user = await initPage({ role: "organisation", protectedPage: true });
renderAreaHead(user, "/org-dashboard.html");

let data;
try { data = await api("/org/dashboard"); }
catch (e) { $("#area-head").after(el("p", { class: "form-banner", role: "alert" }, e.message)); throw e; }

const stat = (label, number) => el("div", { class: "stat" }, el("p", { class: "stat-label" }, label), el("p", { class: "stat-number" }, String(number)));
clear($("#stats")).append(
    stat("Active opportunities listed", data.stats.activeListings),
    stat("New applicants (last 7 days)", data.stats.newApplicants),
    stat("Pending applications", data.stats.pending),
    stat("Accepted volunteers", data.stats.accepted));

const recent = clear($("#recent"));
if (data.recent.length === 0) {
    recent.append(el("p", { class: "empty-state" }, "You have no applicant history"));
} else {
    data.recent.forEach(a => recent.append(el("div", { class: "app-row" },
        personIcon(),
        el("div", { class: "app-text" }, el("strong", {}, a.volunteer.name), el("span", { class: "meta" }, a.opportunity.title)),
        el("span", { class: "meta" }, timeAgo(a.createdAt)),
        el("span", { class: "status pill status-" + a.status }, a.status[0].toUpperCase() + a.status.slice(1)),
        el("a", { class: "btn btn-small btn-square", href: "/org-applications.html?review=" + encodeURIComponent(a.id), "aria-label": "Review " + a.volunteer.name + "'s application" }, "Review"))));
}

const listed = clear($("#listed"));
data.opportunities.forEach(o => listed.append(el("li", { class: "org-opp" },
    el("img", { src: o.image, alt: "" }),
    el("div", { class: "text" },
        el("p", {}, o.title), el("p", {}, o.location),
        el("p", {}, o.placesLeft + " places remaining"),
        el("p", {}, o.nextSlotDate ? "Next: " + fmtDay(o.nextSlotDate) : "No upcoming date")),
    el("span", { class: "places", "aria-label": o.applicants + " of " + o.places + " places taken" }, o.applicants + "/" + o.places))));
$("#listed-empty").hidden = data.opportunities.length > 0;
listed.hidden = data.opportunities.length === 0;
