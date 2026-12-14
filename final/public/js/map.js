import { api } from "./api.js";
import { initPage } from "./layout.js";
import { el, $, clear, fmtDay } from "./dom.js";

await initPage();

const L = window.L;
if (!L) {
    $("#map-error").textContent = "The map could not load. Check your connection. You can still use the list.";
}

let all = [];
try {
    all = (await api("/opportunities")).results;
} catch (e) {
    $("#map-error").textContent = e.message;
}

let map = null;
const markers = new Map();      // opportunity id -> Leaflet marker

if (L) {
    map = L.map("map").setView([54.978, -1.6178], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18, attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
}

function popup(opp) {
    return el("div", { class: "map-popup" },
        el("strong", {}, opp.title), el("div", {}, opp.organisation),
        el("div", {}, "📍 " + opp.location),
        el("div", {}, opp.placesLeft > 0 ? opp.placesLeft + " places left" : "Full"),
        el("a", { href: "/detail.html?id=" + encodeURIComponent(opp.id) }, "View details"));
}

function select(opp) {
    document.querySelectorAll("#map-items button").forEach(b => b.classList.toggle("active", b.dataset.id === opp.id));
    const marker = markers.get(opp.id);
    if (marker && map) { map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15)); marker.openPopup(); }
}

function draw(list) {
    if (map) { markers.forEach(m => m.remove()); }
    markers.clear();

    $("#map-count").textContent = list.length + (list.length === 1 ? " opportunity" : " opportunities");
    const ul = clear($("#map-items"));
    list.forEach(opp => {
        ul.append(el("li", {}, el("button", { type: "button", "data-id": opp.id, onclick: () => select(opp) },
            el("strong", {}, opp.title),
            el("span", {}, opp.organisation + " · " + opp.location),
            el("span", {}, "Deadline " + fmtDay(opp.deadline) + " · " + (opp.placesLeft > 0 ? opp.placesLeft + " places left" : "Full")))));
        if (map && opp.lat != null && opp.lng != null) {
            markers.set(opp.id, L.marker([opp.lat, opp.lng], { title: opp.title, alt: opp.title })
                .bindPopup(popup(opp)).addTo(map).on("click", () => select(opp)));
        }
    });
    if (map && markers.size > 0) { map.fitBounds(L.featureGroup([...markers.values()]).getBounds().pad(0.3), { maxZoom: 15 }); }
}

$("#map-filter").addEventListener("input", event => {
    const words = event.target.value.toLowerCase().split(/\s+/).filter(Boolean);
    draw(all.filter(o => words.every(w => (o.title + " " + o.organisation + " " + o.location + " " + o.address).toLowerCase().includes(w))));
});
$("#map-search").addEventListener("submit", e => e.preventDefault());

draw(all);
