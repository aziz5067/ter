import { api } from "./api.js";
import { initPage } from "./layout.js";
import { el, $, $$, clear } from "./dom.js";
import { opportunityCard } from "./cards.js";

const user = await initPage();
const meta = await api("/meta");

const state = { keyword: "", location: "", category: [], level: "", type: "", available: false };

/* ---------- Build the filter boxes ---------- */

const checkbox = (name, value, label, type = "checkbox") =>
    el("label", {}, el("input", { type, name, value }), label);

meta.categories.forEach(c => $("#category-filters").append(checkbox("category", c.id, c.label)));
$("#level-filters").append(checkbox("level", "", "Any", "radio"), ...meta.levels.map(l => checkbox("level", l.id, l.label, "radio")));
$("#type-filters").append(checkbox("type", "", "Anyone", "radio"), ...meta.groupTypes.filter(g => g.id !== "both").map(g => checkbox("type", g.id, g.id === "individual" ? "Individuals" : "Groups", "radio")));

/* ---------- Read the address bar (so a refreshed or shared link still works) ---------- */

const params = new URLSearchParams(location.search);
state.keyword = (params.get("keyword") || "").slice(0, 100);
state.location = (params.get("location") || "").slice(0, 100);
state.category = (params.get("category") || "").split(",").filter(id => meta.categories.some(c => c.id === id));
state.level = meta.levels.some(l => l.id === params.get("level")) ? params.get("level") : "";
state.type = ["individual", "group"].includes(params.get("type")) ? params.get("type") : "";
state.available = params.get("available") === "1";

function paintControls() {
    $("#keyword").value = state.keyword;
    $("#location").value = state.location;
    $$('input[name="category"]').forEach(i => { i.checked = state.category.includes(i.value); });
    $$('input[name="level"]').forEach(i => { i.checked = i.value === state.level; });
    $$('input[name="type"]').forEach(i => { i.checked = i.value === state.type; });
    $('input[name="available"]').checked = state.available;
    // keep any section that has something chosen open
    $$(".sidebar details").forEach(d => { if ($$("input:checked", d).some(i => i.value !== "")) { d.open = true; } });
}

function readControls() {
    state.keyword = $("#keyword").value.trim();
    state.location = $("#location").value.trim();
    state.category = $$('input[name="category"]:checked').map(i => i.value);
    state.level = ($('input[name="level"]:checked') || {}).value || "";
    state.type = ($('input[name="type"]:checked') || {}).value || "";
    state.available = $('input[name="available"]').checked;
}

/* ---------- Search ---------- */

let latest = 0;

async function run() {
    const id = ++latest;
    const query = new URLSearchParams();
    if (state.keyword) { query.set("keyword", state.keyword); }
    if (state.location) { query.set("location", state.location); }
    if (state.category.length) { query.set("category", state.category.join(",")); }
    if (state.level) { query.set("level", state.level); }
    if (state.type) { query.set("type", state.type); }
    if (state.available) { query.set("available", "1"); }
    history.replaceState(null, "", query.toString() ? "?" + query : location.pathname);

    const apiQuery = new URLSearchParams(query);
    if (apiQuery.has("keyword")) { apiQuery.set("q", apiQuery.get("keyword")); apiQuery.delete("keyword"); }

    $("#load-error").hidden = true;
    try {
        const data = await api("/opportunities?" + apiQuery);
        if (id !== latest) { return; }      // a newer search has already replaced this one
        const holder = clear($("#results"));
        data.results.forEach(opp => holder.append(opportunityCard(opp, user)));
        $("#result-count").textContent = data.count + (data.count === 1 ? " result" : " results");
        $("#no-results").hidden = data.count !== 0;
    } catch (e) {
        if (id !== latest) { return; }
        clear($("#results"));
        $("#result-count").textContent = "";
        $("#load-error").textContent = e.message;
        $("#load-error").hidden = false;
    }
    paintTitle();
    paintTags();
}

function paintTitle() {
    const names = state.category.map(id => meta.categories.find(c => c.id === id).label);
    $("#results-title").textContent = names.length ? "Results for " + names.join(", ")
        : state.keyword ? 'Results for "' + state.keyword + '"' : "Results for all opportunities";
}

function paintTags() {
    const box = clear($("#active-filters"));
    const tag = (label, remove) => box.append(el("button", { type: "button", class: "filter-tag", "aria-label": "Remove filter: " + label, onclick: () => { remove(); paintControls(); run(); } }, label + " ×"));
    if (state.keyword) { tag('Keyword: "' + state.keyword + '"', () => { state.keyword = ""; }); }
    if (state.location) { tag("Location: " + state.location, () => { state.location = ""; }); }
    state.category.forEach(id => tag(meta.categories.find(c => c.id === id).label, () => { state.category = state.category.filter(x => x !== id); }));
    if (state.level) { tag(meta.levels.find(l => l.id === state.level).label, () => { state.level = ""; }); }
    if (state.type) { tag(state.type === "individual" ? "Individuals" : "Groups", () => { state.type = ""; }); }
    if (state.available) { tag("Spaces left", () => { state.available = false; }); }
}

$("#search-form").addEventListener("submit", event => { event.preventDefault(); readControls(); run(); });
$("#filters").addEventListener("change", () => { readControls(); run(); });
$("#filters").addEventListener("submit", event => event.preventDefault());

paintControls();
run();
