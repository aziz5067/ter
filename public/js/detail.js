import { api } from "./api.js";
import { initPage } from "./layout.js";
import { el, $, $$, clear, fmtDay, fmtSlot, openDialog, clearErrors, showFieldErrors, toast, announce } from "./dom.js";

const user = await initPage();
const meta = await api("/meta");
const id = new URLSearchParams(location.search).get("id");
const here = location.pathname + location.search;

let opp;
try {
    opp = (await api("/opportunities/" + encodeURIComponent(id || ""))).opportunity;
} catch (e) {
    $("#not-found-text").textContent = e.status === 404 ? "Sorry, this opportunity could not be found." : e.message;
    $("#not-found").hidden = false;
    throw e;    // nothing more to do on this page
}

const isVolunteer = Boolean(user && user.role === "volunteer");
const isOrg = Boolean(user && user.role === "organisation");
const label = (list, value) => (list.find(x => x.id === value) || {}).label || "";

/* ---------- Fill in the page ---------- */

function fillList(selector, items, block) {
    const list = clear($(selector));
    items.forEach(text => list.append(el("li", {}, text)));      // textContent, so text can never run as code
    if (block) { $(block).hidden = items.length === 0; }
}

function fill() {
    document.title = opp.title + " - Assist together";
    $("#detail-image").src = opp.image;
    $("#detail-image").alt = "";
    $("#detail-organisation").textContent = opp.organisation;
    $("#detail-title").textContent = opp.title;
    $("#detail-description").textContent = opp.description;
    fillList("#detail-look-for", opp.lookFor, "#look-for-block");
    fillList("#detail-commitment", opp.commitment);
    fillList("#detail-skills", opp.skills, "#skills-block");
    $("#detail-type").textContent = label(meta.payments, opp.payment) + ". " + label(meta.groupTypes, opp.groupType) + "." + (opp.note ? " " + opp.note : "");
    $("#detail-deadline").textContent = fmtDay(opp.deadline);
    $("#detail-address").textContent = opp.address;
    $("#detail-telephone").textContent = opp.telephone || "Not given";
    const email = $("#detail-email");
    email.textContent = opp.email;
    email.href = "mailto:" + opp.email;
    $("#ask-organisation").textContent = opp.organisation;
    $("#ask-contact").textContent = [opp.email, opp.telephone].filter(Boolean).join(" · ");
    $("#detail").hidden = false;
}

function paintStatusAndButtons() {
    const notice = $("#status-notice");
    notice.hidden = true;
    if (isOrg) {
        notice.textContent = opp.status === "draft" ? "Draft preview: this is how volunteers will see your listing once you post it."
            : "You are viewing this as an organisation, so applying and saving are turned off.";
        notice.hidden = false;
        if (opp.ownedByViewer) {
            notice.append(" ", el("a", { href: "/org-opportunities.html?edit=" + encodeURIComponent(opp.id) }, "Edit this listing"));
        }
        $("#action-buttons").hidden = true;
        $("#apply-button").hidden = true;
        $("#apply-note").textContent = "";
    } else if (opp.status === "closed") {
        notice.textContent = "This listing is closed and is no longer taking applications.";
        notice.hidden = false;
    }

    // places and apply button
    $("#detail-places").textContent = opp.placesLeft > 0 ? opp.placesLeft : "Full";
    const button = $("#apply-button");
    const note = $("#apply-note");
    note.textContent = "";
    if (isVolunteer && opp.applied) {
        button.textContent = "You have applied";
        button.disabled = true;
        note.textContent = "Status: " + opp.applied + ". Follow it on your dashboard.";
    } else if (opp.unavailableReason) {
        button.textContent = opp.unavailableReason === "Spaces full" ? "Full" : "Not available";
        button.disabled = true;
        note.textContent = opp.unavailableReason + ".";
    } else {
        button.textContent = "Apply now";
        button.disabled = false;
    }

    // save button
    const saved = Boolean(opp.saved);
    $("#save-heart").textContent = saved ? "♥" : "♡";
    $("#save-text").textContent = saved ? "Saved" : "Save opportunity";
    $("#save-button").setAttribute("aria-pressed", String(saved));
}

/* ---------- Calendar (only upcoming sessions can be picked) ---------- */

const upcoming = opp.slots.filter(s => !s.past);
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const firstMonth = upcoming.length ? new Date(upcoming[0].date + "T12:00:00") : new Date();
const lastMonth = upcoming.length ? new Date(upcoming[upcoming.length - 1].date + "T12:00:00") : new Date();
let shown = new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1);

function drawCalendar() {
    const grid = clear($("#calendar-grid"));
    $("#month-name").textContent = shown.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    $("#prev-month").disabled = shown <= new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1);
    $("#next-month").disabled = shown >= new Date(lastMonth.getFullYear(), lastMonth.getMonth(), 1);

    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(n => grid.append(el("span", { class: "day-name" }, n)));
    const start = new Date(shown);
    start.setDate(1 - ((start.getDay() + 6) % 7));

    for (let i = 0; i < 42; i++) {
        const day = new Date(start);
        day.setDate(start.getDate() + i);
        const slots = upcoming.filter(s => s.date === iso(day));
        const inMonth = day.getMonth() === shown.getMonth();
        const classes = "day" + (inMonth ? "" : " other-month") + (slots.length ? " available" : "");
        if (slots.length && !isOrg) {
            grid.append(el("button", { type: "button", class: classes, "aria-label": slots.map(s => fmtSlot(s.date, s.time)).join(", ") + ". Apply for this time.",
                onclick: () => startApply(slots[0].id) }, day.getDate()));
        } else {
            grid.append(el("span", { class: classes + (slots.length ? "" : "") }, day.getDate()));
        }
    }
}
$("#prev-month").addEventListener("click", () => { shown.setMonth(shown.getMonth() - 1); drawCalendar(); });
$("#next-month").addEventListener("click", () => { shown.setMonth(shown.getMonth() + 1); drawCalendar(); });

/* ---------- Map (local Leaflet, no CDN) ---------- */

function drawMap() {
    const box = $("#detail-map");
    if (!window.L || opp.lat == null || opp.lng == null) { $("#no-map").hidden = false; return; }
    box.hidden = false;
    const map = window.L.map(box, { scrollWheelZoom: false }).setView([opp.lat, opp.lng], 15);
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
    window.L.marker([opp.lat, opp.lng], { title: opp.title, alt: opp.title }).addTo(map);
}

/* ---------- Apply, save, ask ---------- */

function needLogin() {
    $("#register-signup").href = "/signup.html?next=" + encodeURIComponent(here);
    $("#register-login").href = "/login.html?next=" + encodeURIComponent(here);
    openDialog("dlg-register");
}

function startApply(slotId) {
    if (!user) { needLogin(); return; }
    if (!isVolunteer || $("#apply-button").disabled) { return; }
    $("#apply-title").textContent = "Apply for " + opp.title;
    const options = clear($("#slot-options"));
    upcoming.forEach((slot, i) => {
        options.append(el("label", {}, el("input", { type: "radio", name: "slotId", value: slot.id, checked: slot.id === slotId ? true : null }), fmtSlot(slot.date, slot.time)));
    });
    clearErrors($("#apply-form"));
    $("#apply-error").hidden = true;
    openDialog("dlg-apply");
}

$("#apply-button").addEventListener("click", () => startApply());

$("#apply-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const chosen = $('input[name="slotId"]:checked', form);
    clearErrors(form);
    if (!chosen) { showFieldErrors(form, { slotId: "Please choose a time." }); return; }

    const submit = $("#submit-button");
    submit.disabled = true;                                    // stops a double click
    try {
        const result = await api("/opportunities/" + encodeURIComponent(opp.id) + "/apply", {
            method: "POST", body: { slotId: chosen.value, emailPermission: $("#email-permission").checked }
        });
        opp.applied = "pending";
        opp.placesLeft = result.placesLeft;
        if (result.placesLeft <= 0) { opp.unavailableReason = "Spaces full"; }
        $("#reference").textContent = result.reference;
        paintStatusAndButtons();
        openDialog("dlg-confirm");
    } catch (e) {
        showFieldErrors(form, e.fields || {}, e.message);
        if (e.status === 409) { try { opp = (await api("/opportunities/" + encodeURIComponent(opp.id))).opportunity; paintStatusAndButtons(); } catch (err) { /* keep what we have */ } }
    } finally {
        submit.disabled = false;
    }
});

$("#save-button").addEventListener("click", async () => {
    if (!user) { needLogin(); return; }
    const want = !opp.saved;
    const button = $("#save-button");
    button.disabled = true;
    try {
        await api("/saved/" + encodeURIComponent(opp.id), { method: want ? "PUT" : "DELETE" });
        opp.saved = want;
        paintStatusAndButtons();
        announce(want ? "Saved." : "Removed from saved.");
    } catch (e) { toast(e.message); }
    finally { button.disabled = false; }
});

$("#ask-button").addEventListener("click", () => {
    if (!user) { needLogin(); return; }
    clearErrors($("#ask-form"));
    $("#ask-error").hidden = true;
    openDialog("dlg-ask");
});

$("#ask-text").addEventListener("input", event => {
    $("#ask-counter").textContent = (500 - event.target.value.length) + " characters left";
});

$("#ask-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    clearErrors(form);
    try {
        await api("/opportunities/" + encodeURIComponent(opp.id) + "/questions", { method: "POST", body: { text: $("#ask-text").value } });
        $("#ask-text").value = "";
        $("#ask-counter").textContent = "500 characters left";
        $("#dlg-ask").close();
        toast("Question sent. You'll see the answer on your dashboard.");
    } catch (e) { showFieldErrors(form, e.fields || {}, e.message); }
});

fill();
paintStatusAndButtons();
drawCalendar();
drawMap();
