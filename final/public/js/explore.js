import { api } from "./api.js";
import { initPage } from "./layout.js";
import { el, $, clear } from "./dom.js";
import { opportunityCard } from "./cards.js";

const user = await initPage();

const meta = await api("/meta");
const grid = $("#category-grid");
meta.categories.forEach(category => {
    grid.append(el("a", { class: "category", href: "/filter.html?category=" + encodeURIComponent(category.id) },
        el("img", { src: "/images/cat-" + category.id + ".jpg", alt: "", loading: "lazy" }),
        el("h3", {}, category.label)));
});

// "Based on your interest" is only for logged-in volunteers
if (user && user.role === "volunteer") {
    try {
        const { results } = await api("/recommendations");
        if (results.length > 0) {
            const holder = $("#recommended-grid");
            clear(holder);
            results.forEach(opp => holder.append(opportunityCard(opp, user)));
            $("#recommended").hidden = false;
        }
    } catch (e) { /* the categories below still work */ }
}
