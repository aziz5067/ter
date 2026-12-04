// Turns an address into map coordinates using OpenStreetMap's free Nominatim
// service. It is best-effort: if the lookup fails the listing is still saved,
// it just has no map pin. (Nominatim's rules: identify the app, max 1 request
// a second, no bulk use - fine for organisations saving a listing now and then.)
const cache = new Map();

export async function geocode(address) {
    const key = address.trim().toLowerCase();
    if (cache.has(key)) { return cache.get(key); }

    let result = null;
    try {
        const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=gb&q=" + encodeURIComponent(address);
        const response = await fetch(url, {
            headers: { "User-Agent": "assist-together-student-project/1.0" },
            signal: AbortSignal.timeout(4000)
        });
        if (response.ok) {
            const rows = await response.json();
            if (Array.isArray(rows) && rows[0]) {
                const lat = Number(rows[0].lat);
                const lng = Number(rows[0].lon);
                if (Number.isFinite(lat) && Number.isFinite(lng)) { result = { lat, lng }; }
            }
        }
    } catch (e) {
        // offline or too slow: no pin
    }
    cache.set(key, result);
    return result;
}
