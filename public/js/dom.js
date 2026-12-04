// Small helpers for building pages safely.
// el() uses textContent for text, so anything a user typed is shown as plain
// text and can never run as code (no innerHTML anywhere on this site).
export function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
        if (value === undefined || value === null || value === false) { continue; }
        if (key === "class") { node.className = value; }
        else if (key === "text") { node.textContent = value; }
        else if (key.startsWith("on") && typeof value === "function") { node.addEventListener(key.slice(2).toLowerCase(), value); }
        else { node.setAttribute(key, value === true ? "" : String(value)); }
    }
    for (const child of children.flat()) {
        if (child === null || child === undefined || child === false) { continue; }
        node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
export const clear = node => { node.textContent = ""; return node; };

/* ---------- Dates ---------- */

const parse = iso => new Date(iso + "T12:00:00");

export const fmtDate = iso => iso ? parse(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
export const fmtDay = iso => iso ? parse(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
export const fmtSlot = (date, time) => fmtDate(date) + ", " + time;

export function timeAgo(isoString) {
    const hours = Math.floor((Date.now() - Date.parse(isoString)) / 3600000);
    if (hours < 1) { return "Applied less than an hour ago"; }
    if (hours < 24) { return "Applied " + hours + (hours === 1 ? " hour ago" : " hours ago"); }
    const days = Math.floor(hours / 24);
    return "Applied " + days + (days === 1 ? " day ago" : " days ago");
}

export const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
export const initialOf = name => (name || "?").trim().charAt(0).toUpperCase();

/* ---------- Where to go after logging in (only paths on this site) ---------- */

export function safeNext(value) {
    return typeof value === "string" && /^\/[A-Za-z0-9_\-./?=&%,#]*$/.test(value) && !value.startsWith("//") ? value : null;
}

/* ---------- Messages ---------- */

export function toast(message) {
    let box = $("#toast");
    if (!box) { box = el("div", { id: "toast", class: "toast", role: "status", "aria-live": "polite" }); document.body.append(box); }
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => box.classList.remove("show"), 4000);
}

export function announce(message) {
    let live = $("#live");
    if (!live) { live = el("p", { id: "live", class: "sr-only", role: "status", "aria-live": "polite" }); document.body.append(live); }
    live.textContent = "";
    setTimeout(() => { live.textContent = message; }, 30);
}

/* ---------- Forms ---------- */

export function clearErrors(form) {
    $$(".field-error", form).forEach(e => e.remove());
    $$("[aria-invalid]", form).forEach(f => f.removeAttribute("aria-invalid"));
    const banner = $(".form-banner", form);
    if (banner) { banner.hidden = true; }
}

// fields = { inputName: "message" } from the server (or from our own checks).
export function showFieldErrors(form, fields, fallbackMessage) {
    clearErrors(form);
    let first = null;
    for (const [name, message] of Object.entries(fields || {})) {
        if (typeof message !== "string" || !message) { continue; }
        const target = $('[name="' + name + '"]', form) || $('[data-field="' + name + '"]', form)
            || (name === "dob" ? $('[name="dobMonth"]', form) : null);
        if (!target) { continue; }
        const holder = target.closest(".field") || target.parentElement;
        const id = "err-" + name;
        holder.append(el("p", { class: "field-error", id }, message));
        if (target.matches("input, select, textarea")) {
            target.setAttribute("aria-invalid", "true");
            target.setAttribute("aria-describedby", id);
        }
        if (!first) { first = target; }
    }
    const banner = $(".form-banner", form);
    if (banner && (!first || fallbackMessage)) {
        banner.textContent = fallbackMessage || "Please check the form and try again.";
        banner.hidden = false;
    }
    const focusTarget = first && (first.matches("input, select, textarea") ? first : $("input, select, textarea", first));
    if (focusTarget) { focusTarget.focus(); }
}

/* ---------- Pictures: shrink before sending ---------- */

export function pictureProblem(file) {
    if (!file) { return ""; }
    if (!/^image\/(png|jpeg)$/.test(file.type) || file.size > 5 * 1024 * 1024) { return "Choose a PNG or JPEG picture under 5 MB."; }
    return "";
}

export function shrinkPicture(file, { max = 800, square = false } = {}) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("That picture could not be read."));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("That picture could not be read."));
            img.onload = () => {
                let sx = 0, sy = 0, sw = img.width, sh = img.height, w, h;
                if (square) { const side = Math.min(img.width, img.height); sx = (img.width - side) / 2; sy = (img.height - side) / 2; sw = sh = side; w = h = Math.min(max, side); }
                else { const scale = Math.min(1, max / Math.max(img.width, img.height)); w = Math.round(img.width * scale); h = Math.round(img.height * scale); }
                const canvas = document.createElement("canvas");
                canvas.width = w; canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
                resolve(canvas.toDataURL("image/jpeg", 0.8));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

/* ---------- Dialogs (the browser's own <dialog>: focus stays inside, Esc closes) ---------- */

export function wireDialogs(root = document) {
    $$("dialog.dialog", root).forEach(dialog => {
        if (dialog.dataset.wired) { return; }
        dialog.dataset.wired = "1";
        dialog.addEventListener("click", event => { if (event.target === dialog) { dialog.close(); } });
        $$(".dialog-close, [data-close]", dialog).forEach(b => b.addEventListener("click", () => dialog.close()));
    });
}

export function openDialog(id) {
    const dialog = typeof id === "string" ? document.getElementById(id) : id;
    $$("dialog[open]").forEach(d => { if (d !== dialog) { d.close(); } });
    if (!dialog.open) { dialog.showModal(); }
    return dialog;
}

export function personIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("aria-hidden", "true"); svg.classList.add("app-icon");
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "12"); circle.setAttribute("cy", "8"); circle.setAttribute("r", "4");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7");
    svg.append(circle, path);
    return svg;
}
