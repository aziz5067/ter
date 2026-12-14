import { api } from "./api.js";
import { initPage, renderAreaHead } from "./layout.js";
import { el, $, $$, clear, openDialog, toast, announce, showFieldErrors, clearErrors, pictureProblem, shrinkPicture } from "./dom.js";

const user = await initPage({ role: "organisation", protectedPage: true });
renderAreaHead(user, "/org-opportunities.html");

const meta = await api("/meta");
let published = [];
let drafts = [];
let editing = null;           // the listing open in the form, or null for a new one

/* ---------- Lists ---------- */

async function load() {
    try {
        const data = await api("/org/opportunities");
        published = data.published;
        drafts = data.drafts;
    } catch (e) { toast(e.message); }
    paint();
}

function button(text, cls, onclick, aria) {
    return el("button", { type: "button", class: "btn btn-small btn-square " + cls, onclick, "aria-label": aria }, text);
}

async function setStatus(opp, status) {
    try {
        await api("/org/opportunities/" + encodeURIComponent(opp.id) + "/status", { method: "POST", body: { status } });
        announce(opp.title + (status === "closed" ? " closed." : " is now published."));
        await load();
    } catch (e) {
        toast(e.message);
        if (status === "published") { announce(e.message); }
    }
}

function paint() {
    const pub = clear($("#published-list"));
    published.forEach(o => {
        const closed = o.status === "closed";
        pub.append(el("li", { class: "listing" },
            el("img", { src: o.image, alt: "" }),
            el("div", { class: "listing-body" },
                el("p", { class: "title" }, o.title),
                el("p", { class: "count" }, o.applicants + (o.applicants === 1 ? " applicant" : " applicants") + (o.pending ? " (" + o.pending + " pending)" : "")),
                el("div", { class: "listing-actions" },
                    el("a", { class: "btn btn-small btn-square", href: "/detail.html?id=" + encodeURIComponent(o.id), "aria-label": "View the " + o.title + " listing" }, "View"),
                    button("Edit", "btn-light", () => openForm(o), "Edit " + o.title),
                    button(closed ? "Reopen listing" : "Close listing", "btn-light", () => setStatus(o, closed ? "published" : "closed"), (closed ? "Reopen " : "Close ") + o.title))),
            el("span", { class: "status pill status-" + o.status }, closed ? "Closed" : "Published")));
    });
    $("#published-empty").hidden = published.length > 0;

    const list = clear($("#draft-list"));
    drafts.forEach(o => {
        const del = button("Delete", "btn-danger", async () => {
            if (del.dataset.confirm !== "yes") {
                del.dataset.confirm = "yes";
                del.textContent = "Sure?";
                setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Delete"; }, 4000);    // asks once, then resets
                return;
            }
            try { await api("/org/opportunities/" + encodeURIComponent(o.id), { method: "DELETE" }); announce(o.title + " deleted."); await load(); }
            catch (e) { toast(e.message); }
        }, "Delete the " + o.title + " draft");

        list.append(el("li", { class: "listing" },
            el("img", { src: o.image, alt: "" }),
            el("div", { class: "listing-body" }, el("p", { class: "title" }, o.title), el("div", { class: "listing-actions" }, del)),
            el("div", { class: "listing-actions" },
                button("Post", "", () => setStatus(o, "published"), "Post " + o.title),
                button("Edit", "btn-light", () => openForm(o), "Edit the " + o.title + " draft"))));
    });
    $("#draft-empty").hidden = drafts.length > 0;
}

/* ---------- The listing form ---------- */

const form = $("#listing-form");
const field = name => $('[name="' + name + '"]', form);

function option(select, items, blank) {
    clear(select);
    if (blank) { select.append(el("option", { value: "" }, blank)); }
    items.forEach(i => select.append(el("option", { value: i.id }, i.label)));
}
option(field("level"), meta.levels);
option(field("groupType"), meta.groupTypes);
option(field("payment"), meta.payments);
meta.categories.forEach(c => $("#f-categories").append(el("label", {}, el("input", { type: "checkbox", name: "categories", value: c.id }), c.label)));

function slotRow(slot = {}) {
    const n = $$(".session-row", form).length;
    const row = el("div", { class: "session-row" },
        el("input", { type: "date", "aria-label": "Session " + (n + 1) + " date", value: slot.date || "", class: "slot-date" }),
        el("input", { type: "time", "aria-label": "Session " + (n + 1) + " start time", value: slot.start || "", class: "slot-start" }),
        el("input", { type: "time", "aria-label": "Session " + (n + 1) + " end time", value: slot.end || "", class: "slot-end" }),
        el("button", { type: "button", class: "btn btn-small btn-light btn-square", "aria-label": "Remove session " + (n + 1), onclick: () => { row.remove(); } }, "Remove"));
    return row;
}
$("#add-slot").addEventListener("click", () => { $("#f-slots").append(slotRow()); });

function openForm(opp) {
    editing = opp || null;
    clearErrors(form);
    form.reset();
    $("#listing-title").textContent = opp ? "Edit listing" : "List new opportunity";

    const set = (name, value) => { field(name).value = value ?? ""; };
    set("title", opp && opp.title);
    set("description", opp && opp.description);
    set("lookFor", opp && opp.lookFor.join("\n"));
    set("commitment", opp && opp.commitment.join("\n"));
    set("skills", opp && opp.skills.join("\n"));
    set("skillsWanted", opp && opp.skillsWanted.join(", "));
    set("level", opp ? opp.level : "beginner");
    set("groupType", opp ? opp.groupType : "both");
    set("payment", opp ? opp.payment : "unpaid");
    set("note", opp && opp.note);
    set("location", opp && opp.location);
    set("address", opp && opp.address);
    set("places", opp ? opp.places : 10);
    set("deadline", opp && opp.deadline);
    set("email", opp && opp.email);
    set("telephone", opp && opp.telephone);
    $$('input[name="categories"]', form).forEach(i => { i.checked = Boolean(opp && opp.categories.includes(i.value)); });

    const slots = clear($("#f-slots"));
    const existing = opp ? opp.slots : [];
    (existing.length ? existing : [{}]).forEach(s => slots.append(slotRow(s.date ? { date: s.date, start: s.time.slice(0, 5), end: s.time.slice(8) } : {})));

    const image = field("image");
    option(image, meta.presetImages, opp ? "Keep the current picture" : null);
    if (!opp) { image.value = meta.presetImages[0].id; }

    const buttons = clear($("#form-buttons"));
    if (!opp || opp.status === "draft") {
        buttons.append(el("button", { type: "submit", class: "btn", value: "post" }, "Post opportunity"),
            el("button", { type: "submit", class: "btn btn-soft", value: "draft" }, "Save as draft"));
    } else {
        buttons.append(el("button", { type: "submit", class: "btn", value: "save" }, "Save changes"));
    }
    openDialog("dlg-listing");
    field("title").focus();
}

$("#new-listing").addEventListener("click", () => openForm(null));

form.addEventListener("submit", async event => {
    event.preventDefault();
    clearErrors(form);
    const action = (event.submitter && event.submitter.value) || "draft";
    const submitters = $$('#form-buttons button', form);
    submitters.forEach(b => { b.disabled = true; });
    try {
        const file = field("upload").files[0];
        if (pictureProblem(file)) { showFieldErrors(form, { image: pictureProblem(file) }); return; }
        const image = file ? await shrinkPicture(file, { max: 900 }) : field("image").value;

        const body = {
            action,
            title: field("title").value, description: field("description").value,
            lookFor: field("lookFor").value, commitment: field("commitment").value, skills: field("skills").value,
            skillsWanted: field("skillsWanted").value,
            categories: $$('input[name="categories"]:checked', form).map(i => i.value),
            level: field("level").value, groupType: field("groupType").value, payment: field("payment").value, note: field("note").value,
            location: field("location").value, address: field("address").value, places: field("places").value,
            deadline: field("deadline").value, email: field("email").value, telephone: field("telephone").value, image,
            slots: $$(".session-row", form).map(r => ({ date: $(".slot-date", r).value, start: $(".slot-start", r).value, end: $(".slot-end", r).value }))
        };
        const saved = editing
            ? await api("/org/opportunities/" + encodeURIComponent(editing.id), { method: "PUT", body })
            : await api("/org/opportunities", { method: "POST", body });
        $("#dlg-listing").close();
        announce(saved.opportunity.title + (saved.opportunity.status === "published" ? " saved and published." : " saved as a draft."));
        toast(saved.opportunity.status === "published" ? "Listing saved." : "Draft saved.");
        await load();
    } catch (e) {
        showFieldErrors(form, e.fields || {}, e.message);
    } finally {
        submitters.forEach(b => { b.disabled = false; });
    }
});

await load();

const params = new URLSearchParams(location.search);
if (params.get("new") === "1") { openForm(null); }
else if (params.get("edit")) {
    const target = [...published, ...drafts].find(o => o.id === params.get("edit"));
    if (target) { openForm(target); }
}
