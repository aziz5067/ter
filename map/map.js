// Map page (Mutraf - part C). Uses Leaflet + OpenStreetMap (free, no API key).

if (typeof L === "undefined") {
    document.getElementById("map-error").textContent =
        "The map could not load. Please check your internet connection.";
} else {

    // Start on Newcastle
    const map = L.map("map").setView([54.978, -1.6178], 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);

    // Pop-up for each pin, built with textContent so data cannot run as code (XSS)
    function makePopup(opp) {
        const box = document.createElement("div");
        box.className = "map-popup";

        const title = document.createElement("strong");
        title.textContent = opp.title;

        const org = document.createElement("div");
        org.textContent = opp.organisation;

        const place = document.createElement("div");
        place.textContent = "📍 " + opp.location;

        const link = document.createElement("a");
        link.href = "../detail/detail.html?id=" + encodeURIComponent(opp.id);
        link.textContent = "View details";

        box.append(title, org, place, link);
        return box;
    }

    const pins = OPPORTUNITIES.map(opp =>
        L.marker([opp.lat, opp.lng]).bindPopup(makePopup(opp)).addTo(map)
    );

    if (pins.length > 0) {
        map.fitBounds(L.featureGroup(pins).getBounds().pad(0.3));
    }
}
