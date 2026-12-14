// Input checking. Every value from the browser is checked here, because the
// browser can always be bypassed.
import { isRealDate } from "./dates.js";

export class HttpError extends Error {
    constructor(status, message, fields) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const cap = text => text.charAt(0).toUpperCase() + text.slice(1);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export function checker() {
    const fields = {};
    const fail = (name, message) => { if (!fields[name]) { fields[name] = message; } };

    return {
        fields,
        fail,
        ok: () => Object.keys(fields).length === 0,
        throwIfBad() {
            if (Object.keys(fields).length > 0) {
                throw new HttpError(400, "Please check the highlighted fields.", fields);
            }
        },

        text(name, value, { label = "this field", min = 0, max = 200 } = {}) {
            const s = typeof value === "string" ? value.replace(CONTROL, "").trim() : "";
            if (s.length < min) { fail(name, min <= 1 ? "Fill in " + label + "." : cap(label) + " must be at least " + min + " characters."); }
            else if (s.length > max) { fail(name, cap(label) + " must be " + max + " characters or fewer."); }
            return s;
        },

        email(name, value, { label = "your email address", required = true } = {}) {
            const s = typeof value === "string" ? value.trim().toLowerCase() : "";
            if (!s) { if (required) { fail(name, "Fill in " + label + "."); } return ""; }
            if (!EMAIL.test(s) || s.length > 254) { fail(name, "Enter a valid email address, like name@example.com."); }
            return s;
        },

        // One text box, one item per line (or an array) -> clean array
        list(name, value, { label = "this list", maxItems = 12, maxLen = 160, min = 0 } = {}) {
            let items = Array.isArray(value) ? value : (typeof value === "string" ? value.split(/\r?\n/) : []);
            items = items.filter(i => typeof i === "string").map(i => i.replace(CONTROL, "").trim()).filter(Boolean);
            if (items.length < min) { fail(name, "Add at least " + min + " item to " + label + "."); }
            if (items.length > maxItems) { fail(name, cap(label) + " can have at most " + maxItems + " items."); }
            if (items.some(i => i.length > maxLen)) { fail(name, "Each item in " + label + " must be " + maxLen + " characters or fewer."); }
            return items.slice(0, maxItems);
        },

        oneOf(name, value, allowed, label = "this field", required = true) {
            const ids = allowed.map(a => (typeof a === "string" ? a : a.id));
            if (!ids.includes(value)) { if (required) { fail(name, "Choose " + label + "."); } return null; }
            return value;
        },

        date(name, value, label = "a date") {
            if (!isRealDate(value)) { fail(name, "Enter " + label + "."); return ""; }
            return value;
        }
    };
}

// 8+ characters with a letter, a number and a symbol (the team's rule).
export function passwordProblem(password) {
    if (typeof password !== "string") { return "Enter a password."; }
    if (password.length < 8) { return "Use at least 8 characters."; }
    if (password.length > 200) { return "Use 200 characters or fewer."; }
    if (!/[A-Za-z]/.test(password)) { return "Add at least one letter."; }
    if (!/[0-9]/.test(password)) { return "Add at least one number."; }
    if (!/[^A-Za-z0-9]/.test(password)) { return "Add at least one symbol, for example @, # or *."; }
    return "";
}

// Accepts a PNG or JPEG sent as a data URL (the page shrinks it first).
// Checks the real file signature, not just the text at the front.
export function imageDataUrl(value, maxBytes = 400 * 1024) {
    if (typeof value !== "string" || value === "") { return { value: "" }; }
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) { return { error: "Choose a PNG or JPEG picture." }; }
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > maxBytes) { return { error: "That picture is too large." }; }
    const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const isJpg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if ((match[1] === "png" && !isPng) || (match[1] === "jpeg" && !isJpg)) {
        return { error: "That file is not a real PNG or JPEG picture." };
    }
    return { value };
}
