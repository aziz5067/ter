import { api } from "./api.js";
import { initPage, renderAreaHead } from "./layout.js";
import { el, $, clear, fmtDay, toast, announce } from "./dom.js";

const user = await initPage({ role: "volunteer", protectedPage: true });
renderAreaHead(user, "/saved.html");

let data;
try { data = await api("/saved"); }
catch (e) { $("#saves-title").after(el("p", { class: "form-banner", role: "alert" }, e.message)); throw e; }

const details = opp => {
    const url = "/detail.html?id=" + encodeURIComponent(opp.id);
    return el("div", { class: "row-text" },
        el("strong", {}, el("a", { href: url }, opp.title)),
        el("span", { class: "meta" }, "Location: " + opp.location));
};

function paint() {
    const saved = clear($("#saved-list"));
    data.available.forEach(opp => {
        const item = el("li", { class: "row-item" },
            el("img", { class: "row-thumb", src: opp.image, alt: "" }), details(opp), null);
        item.querySelector(".row-text").append(
            el("span", { class: "meta" }, "Places remaining: " + opp.placesLeft),
            el("span", { class: "meta" }, "Next date: " + fmtDay(opp.nextSlotDate)));
        item.append(el("div", { class: "row-actions" },
            el("span", { class: "heart", "aria-hidden": "true" }, "♥"),
            el("a", { class: "btn btn-small btn-square", href: "/detail.html?id=" + encodeURIComponent(opp.id) }, "View"),
            el("button", { type: "button", class: "btn btn-small btn-square btn-danger", "aria-label": "Remove " + opp.title + " from saved",
                onclick: async event => {
                    event.currentTarget.disabled = true;
                    try {
                        await api("/saved/" + encodeURIComponent(opp.id), { method: "DELETE" });
                        data.available = data.available.filter(o => o.id !== opp.id);
                        announce(opp.title + " removed from saved.");
                        paint();
                    } catch (e) { toast(e.message); event.currentTarget.disabled = false; }
                } }, "Remove")));
        saved.append(item);
    });
    $("#saved-empty").hidden = data.available.length > 0 || data.unavailable.length > 0;

    const gone = clear($("#unavailable-list"));
    data.unavailable.forEach(opp => gone.append(el("li", { class: "row-item" },
        el("img", { class: "row-thumb", src: opp.image, alt: "" }), details(opp),
        el("span", { class: "unavailable-note" }, opp.unavailableReason))));
    $("#unavailable-section").hidden = data.unavailable.length === 0;
}
paint();
