// The opportunity card used on Explore, Search results and "Based on your interest".
import { api } from "./api.js";
import { el, fmtDay, toast, announce } from "./dom.js";

export function heartButton(opp, user, { onChange } = {}) {
    if (user && user.role !== "volunteer") { return null; }    // organisations cannot save roles
    const button = el("button", { type: "button", class: "heart" });
    const paint = saved => {
        button.textContent = saved ? "♥" : "♡";
        button.setAttribute("aria-pressed", String(saved));
        button.setAttribute("aria-label", (saved ? "Remove from saved: " : "Save: ") + opp.title);
    };
    paint(Boolean(opp.saved));

    button.addEventListener("click", async () => {
        if (!user) { location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search); return; }
        const want = button.getAttribute("aria-pressed") !== "true";
        button.disabled = true;
        try {
            await api("/saved/" + encodeURIComponent(opp.id), { method: want ? "PUT" : "DELETE" });
            opp.saved = want;
            paint(want);
            announce(want ? opp.title + " saved." : opp.title + " removed from saved.");
            if (onChange) { onChange(want); }
        } catch (e) { toast(e.message); }
        finally { button.disabled = false; }
    });
    return button;
}

export function opportunityCard(opp, user) {
    const url = "/detail.html?id=" + encodeURIComponent(opp.id);
    const left = opp.placesLeft;
    const spaces = left <= 0 ? el("span", { class: "full" }, "Full")
        : el("span", {}, left + (left === 1 ? " space" : " spaces") + " available");

    return el("article", { class: "card" },
        el("a", { class: "card-image", href: url, tabindex: "-1", "aria-hidden": "true" }, el("img", { src: opp.image, alt: "", loading: "lazy" })),
        el("h3", {}, el("a", { href: url }, opp.title)),
        el("p", { class: "card-org" }, opp.organisation),
        el("div", { class: "card-info" }, el("span", {}, "Deadline: " + fmtDay(opp.deadline)), spaces),
        el("p", { class: "card-text" }, opp.summary),
        el("div", { class: "card-bottom" }, el("span", { class: "card-place" }, "📍 " + opp.location), heartButton(opp, user)));
}
