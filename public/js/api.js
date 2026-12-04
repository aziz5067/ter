// The only place the pages talk to the server.
// Every call goes through here, so errors look the same everywhere.
export async function api(path, { method = "GET", body } = {}) {
    let response;
    try {
        response = await fetch("/api" + path, {
            method,
            credentials: "same-origin",
            headers: body ? { "Content-Type": "application/json" } : {},
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (e) {
        const error = new Error("Can't reach the server. Check your connection and try again.");
        error.network = true;
        throw error;
    }
    let data = null;
    try { data = await response.json(); } catch (e) { /* no body */ }
    if (!response.ok) {
        const error = new Error((data && data.error) || "Something went wrong. Please try again.");
        error.status = response.status;
        error.fields = (data && data.fields) || null;
        throw error;
    }
    return data;
}
