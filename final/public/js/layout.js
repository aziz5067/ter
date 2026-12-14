// The header, footer, page protection and the volunteer / organisation page
// headers. One copy here replaces the navbar that was pasted into every page
// (and was different on every page).
import { api } from "./api.js";
import { el, $, $$, initialOf, wireDialogs } from "./dom.js";

let mePromise = null;
export const getMe = () => (mePromise ??= api("/auth/me").then(d => d.user).catch(() => null));

export const homeFor = user => !user ? "/login.html" : user.role === "organisation" ? "/org-dashboard.html" : "/dashboard.html";

function avatarContent(node, user) {
    node.textContent = "";
    if (user.photo) { node.append(el("img", { src: user.photo, alt: "" })); }
    else { node.textContent = initialOf(user.role === "organisation" ? user.orgName || user.name : user.name); }
}

export async function logout() {
    try { await api("/auth/logout", { method: "POST" }); } catch (e) { /* the cookie is cleared by the server; go home regardless */ }
    window.location.href = "/";
}

function renderHeader(user) {
    const here = location.pathname.replace(/index\.html$/, "");
    const link = (href, text) => el("a", { href, "aria-current": (href === here || (href === "/" && here === "/")) ? "page" : null }, text);

    const nav = el("nav", { id: "site-nav", "aria-label": "Main" },
        link("/", "Home"), link("/explore.html", "Explore"), link("/map.html", "Map"), el("a", { href: "/#about" }, "About us"));

    if (user) {
        const mini = el("span", { class: "avatar-mini", "aria-hidden": "true" });
        avatarContent(mini, user);
        const name = user.role === "organisation" ? user.orgName || user.name : user.name.split(" ")[0];
        nav.append(el("a", { href: homeFor(user), class: "nav-profile", "aria-label": "My dashboard (" + name + ")" }, mini, name),
            el("button", { type: "button", class: "link-button", onclick: logout }, "Log out"));
    } else {
        nav.append(el("a", { href: "/login.html", class: "login-button" }, "Sign In/Up"));
    }

    const header = $("#site-header");
    if (!header) { return; }
    header.className = "site-header";
    header.textContent = "";
    header.append(el("div", { class: "header-inner" },
        el("a", { href: "/" }, el("img", { class: "logo", src: "/images/logo.jpg", alt: "Assist together - home" })), nav));
}

function renderFooter() {
    const footer = $("#site-footer");
    if (!footer) { return; }
    footer.className = "site-footer";
    footer.textContent = "";
    footer.append(
        el("p", {}, "© 2026 Assist together. All rights reserved."),
        el("p", {}, el("a", { href: "/" }, "Home"), " | ", el("a", { href: "/explore.html" }, "Explore"), " | ",
            el("a", { href: "/map.html" }, "Map"), " | ", el("a", { href: "/#about" }, "About us")));
}

// Back buttons: go back to wherever the person came from, or to a sensible page.
function wireBackButtons() {
    $$("[data-back]").forEach(a => {
        a.setAttribute("href", a.dataset.back);
        a.addEventListener("click", event => {
            const cameFromHere = document.referrer.startsWith(location.origin) && !document.referrer.includes("/login") && !document.referrer.includes("/signup");
            if (cameFromHere && history.length > 1) { event.preventDefault(); history.back(); }
        });
    });
}

// role: "volunteer" | "organisation" - the only role allowed on this page.
// protectedPage: send logged-out people to the right log in page.
// (This is for convenience. The real checks are on the server, on every request.)
export async function initPage({ role = null, protectedPage = false } = {}) {
    const user = await getMe();
    if (protectedPage) {
        if (!user) {
            const door = role === "organisation" ? "/org-login.html" : "/login.html";
            location.replace(door + "?next=" + encodeURIComponent(location.pathname + location.search));
            return new Promise(() => {});
        }
        if (role && user.role !== role) { location.replace(homeFor(user)); return new Promise(() => {}); }
    }
    document.body.prepend(el("a", { href: "#main", class: "skip-link" }, "Skip to content"));
    renderHeader(user);
    renderFooter();
    wireBackButtons();
    wireDialogs();
    return user;
}

/* ---------- The top of the volunteer and organisation pages ---------- */

export function renderAreaHead(user, current) {
    const holder = $("#area-head");
    if (!holder) { return; }
    const isOrg = user.role === "organisation";
    const avatar = el("div", { class: "avatar", "aria-hidden": "true" });
    avatarContent(avatar, user);

    const title = isOrg
        ? el("div", { class: "title-block" }, el("h1", {}, "Welcome back,", el("br"), user.orgName || user.name),
            el("p", { class: "sub" }, "Manage your opportunity listings and applicants"))
        : el("h1", {}, "Hi,", el("br"), user.name.split(" ")[0]);

    const tabs = isOrg
        ? [["/org-dashboard.html", "Dashboard"], ["/org-opportunities.html", "Opportunities"], ["/org-applications.html", "Application management"]]
        : [["/dashboard.html", "Dashboard"], ["/saved.html", "Saved"]];

    holder.textContent = "";
    holder.append(
        el("div", { class: "dash-head" }, avatar, title, el("button", { type: "button", class: "btn btn-small btn-square", onclick: logout }, "Log out")),
        el("nav", { class: "tabs", "aria-label": isOrg ? "Organisation pages" : "Volunteer pages" },
            tabs.map(([href, text]) => el("a", { href, "aria-current": href === current ? "page" : null }, text))));
}
