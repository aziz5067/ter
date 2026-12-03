// Organisation side: managing the people who applied to this organisation's roles.
// Fake data for now, the same way opportunities.js works. Later this comes from
// the database, and the organisation will be read from the logged-in account.

const BACKEND_READY = false;

// The organisation looking at this page.
const ORG = {
    name: "Green Spaces Newcastle"
};

// The roles this organisation has posted.
// "gardening" is the same role as in detail/opportunities.js. "pond-build" is
// only used here for now, so add it to OPPORTUNITIES if it should also show up
// on Explore and Detail.
const ROLES = [
    {
        id: "gardening",
        title: "Community Garden Day",
        skills: ["Gardening skills", "Teamwork", "Problem solving", "Time management"]
    },
    {
        id: "pond-build",
        title: "Wildlife Pond Build",
        skills: ["Gardening skills", "Teamwork", "Environmental awareness"]
    }
];

// The applications. appliedHoursAgo is used instead of a fixed date so the
// "Applied 2 hours ago" line still makes sense whenever the page is opened.
const APPLICATIONS = [
    {
        id: "a1",
        name: "Priya Shah",
        email: "priya.shah@example.com",
        age: 34,
        roleId: "gardening",
        slot: { date: "2027-01-09", time: "10:00 - 13:00" },
        skills: ["Teaching", "Gardening skills", "Teamwork"],
        appliedHoursAgo: 2,
        status: "pending"
    },
    {
        id: "a2",
        name: "Daniel Okafor",
        email: "daniel.okafor@example.com",
        age: 19,
        roleId: "gardening",
        slot: { date: "2027-01-09", time: "10:00 - 13:00" },
        skills: ["Teamwork", "Problem solving", "Photography"],
        appliedHoursAgo: 5,
        status: "pending"
    },
    {
        id: "a3",
        name: "Megan Hollis",
        email: "megan.hollis@example.com",
        age: 27,
        roleId: "pond-build",
        slot: { date: "2027-01-16", time: "10:00 - 13:00" },
        skills: ["Environmental awareness", "Teamwork", "First aid", "Gardening skills"],
        appliedHoursAgo: 26,
        status: "pending"
    },
    {
        id: "a4",
        name: "Sam Taylor",
        email: "sam.taylor@example.com",
        age: 45,
        roleId: "gardening",
        slot: { date: "2027-01-16", time: "10:00 - 13:00" },
        skills: ["First aid", "Communication", "Cooking"],
        appliedHoursAgo: 50,
        status: "accepted"
    },
    {
        id: "a5",
        name: "Jordan Lee",
        email: "jordan.lee@example.com",
        age: 22,
        roleId: "pond-build",
        slot: { date: "2027-01-16", time: "10:00 - 13:00" },
        skills: [],
        appliedHoursAgo: 74,
        status: "rejected"
    },
    {
        id: "a6",
        name: "Aisha Rahman",
        email: "aisha.rahman@example.com",
        age: 31,
        roleId: "gardening",
        slot: { date: "2027-01-23", time: "10:00 - 13:00" },
        skills: ["Time management", "Gardening skills", "Teamwork", "Problem solving"],
        appliedHoursAgo: 96,
        status: "pending"
    }
];

const DECISIONS_KEY = "vf_decisions";

let activeFilter = "all";
let lastReviewButton = null;


// Saving the decisions

// Reads the accept / reject decisions saved in this browser.
function loadDecisions() {
    try {
        const saved = JSON.parse(localStorage.getItem(DECISIONS_KEY));
        return saved && typeof saved === "object" ? saved : {};
    } catch (e) {
        return {};
    }
}

// Saves one decision so it is still there after a refresh.
function saveDecision(id, status) {
    try {
        const saved = loadDecisions();
        saved[id] = status;
        localStorage.setItem(DECISIONS_KEY, JSON.stringify(saved));
    } catch (e) {
        // Storage is full or blocked. The page still works for this visit.
    }
}

// Puts the saved decisions back onto the applications.
function applySavedDecisions() {
    const saved = loadDecisions();
    APPLICATIONS.forEach(function (application) {
        if (saved[application.id]) { application.status = saved[application.id]; }
    });
}


// Small helpers

function findRole(id) {
    return ROLES.find(function (role) { return role.id === id; }) || null;
}

// 2 -> "2 hours ago",  50 -> "2 days ago"
function timeAgo(hours) {
    if (hours < 1) { return "Applied less than an hour ago"; }
    if (hours < 24) {
        return "Applied " + hours + (hours === 1 ? " hour ago" : " hours ago");
    }
    const days = Math.floor(hours / 24);
    return "Applied " + days + (days === 1 ? " day ago" : " days ago");
}

// { date: "2027-01-09", time: "10:00 - 13:00" } -> "Sat 9 Jan 2027, 10:00 - 13:00"
function formatSlot(slot) {
    const date = new Date(slot.date + "T00:00:00");
    const text = date.toLocaleDateString("en-GB", {
        weekday: "short", day: "numeric", month: "short", year: "numeric"
    });
    return text + ", " + slot.time;
}

// The skills this person gave that the role actually asks for.
function matchedSkills(application) {
    const role = findRole(application.roleId);
    if (!role) { return []; }
    const wanted = role.skills.map(function (s) { return s.toLowerCase(); });
    return application.skills.filter(function (skill) {
        return wanted.indexOf(skill.toLowerCase()) !== -1;
    });
}

// The person outline icon used next to each applicant, as in the wireframe.
function personIcon() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("app-icon");
    svg.innerHTML =
        '<circle cx="12" cy="8" r="4"></circle>' +
        '<path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"></path>';
    return svg;
}

// Tells screen reader users what just changed.
function announce(message) {
    const live = document.getElementById("announce");
    if (live) { live.textContent = message; }
}


// Drawing the list

function statusLabel(status) {
    if (status === "accepted") { return "Accepted"; }
    if (status === "rejected") { return "Rejected"; }
    return "Pending";
}

function visibleApplications() {
    if (activeFilter === "all") { return APPLICATIONS; }
    return APPLICATIONS.filter(function (a) { return a.status === activeFilter; });
}

// Builds one row of the list.
function buildRow(application) {
    const role = findRole(application.roleId);

    const item = document.createElement("li");
    item.className = "app-row";

    // Icon, name and role
    const icon = personIcon();

    const text = document.createElement("div");
    text.className = "app-text";
    const name = document.createElement("strong");
    name.textContent = application.name;
    const roleLine = document.createElement("span");
    roleLine.className = "meta";
    roleLine.textContent = role ? role.title : "Role removed";
    text.append(name, roleLine);

    // Accept and Reject, or the decision already made
    const decision = document.createElement("div");
    decision.className = "app-decision";

    if (application.status === "pending") {
        decision.append(
            decisionButton(application, "accepted", "Accept"),
            decisionButton(application, "rejected", "Reject")
        );
    } else {
        const badge = document.createElement("span");
        badge.className = "decided decided-" + application.status;
        badge.textContent = statusLabel(application.status);

        const undo = document.createElement("button");
        undo.type = "button";
        undo.className = "undo";
        undo.textContent = "Undo";
        undo.setAttribute("aria-label", "Undo the decision on " + application.name);
        undo.addEventListener("click", function () {
            setStatus(application, "pending");
            announce("Decision on " + application.name + " undone.");
        });

        decision.append(badge, undo);
    }

    // Applied time and the Review button
    const review = document.createElement("div");
    review.className = "app-review";
    const applied = document.createElement("p");
    applied.className = "applied";
    applied.textContent = timeAgo(application.appliedHoursAgo);

    const reviewButton = document.createElement("button");
    reviewButton.type = "button";
    reviewButton.className = "button button-review";
    reviewButton.textContent = "Review";
    reviewButton.setAttribute("aria-label", "Review " + application.name + "'s application");
    reviewButton.addEventListener("click", function () {
        openReview(application, reviewButton);
    });

    review.append(applied, reviewButton);

    item.append(icon, text, decision, review);
    return item;
}

function decisionButton(application, status, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button-" +
        (status === "accepted" ? "accept" : "reject");
    button.textContent = label;
    button.setAttribute("aria-label", label + " " + application.name);
    button.addEventListener("click", function () {
        setStatus(application, status);
        announce(application.name + " " + statusLabel(status).toLowerCase() + ".");
    });
    return button;
}

// Changes a decision, saves it and redraws.
function setStatus(application, status) {
    application.status = status;
    saveDecision(application.id, status);
    render();
}

function render() {
    const list = document.getElementById("app-list");
    const empty = document.getElementById("filter-empty");
    if (!list) { return; }

    // Mark which filter is chosen
    document.querySelectorAll(".chip").forEach(function (chip) {
        chip.setAttribute("aria-pressed", String(chip.dataset.filter === activeFilter));
    });

    const shown = visibleApplications();
    list.textContent = "";
    shown.forEach(function (application) { list.append(buildRow(application)); });

    // "No rejected applications yet" when a filter has nothing in it
    if (empty) {
        empty.hidden = shown.length > 0;
        empty.textContent = "No " + (activeFilter === "all" ? "" : activeFilter + " ") +
            "applications to show.";
    }
}


// Review panel

function openReview(application, trigger) {
    const overlay = document.getElementById("review");
    const role = findRole(application.roleId);
    const matched = matchedSkills(application);
    lastReviewButton = trigger;

    document.getElementById("review-name").textContent = application.name;
    document.getElementById("review-role").textContent =
        "Applied for " + (role ? role.title : "a role that has been removed");
    document.getElementById("review-email").textContent = application.email;
    document.getElementById("review-slot").textContent = formatSlot(application.slot);
    document.getElementById("review-age").textContent = application.age;

    // Skills: a tick next to the ones the role asks for
    const skills = document.getElementById("review-skills");
    skills.textContent = "";

    if (application.skills.length === 0) {
        const none = document.createElement("li");
        none.className = "extra";
        none.textContent = "This volunteer has not added any skills yet.";
        skills.append(none);
    } else {
        // Skills the role asks for go first, the rest underneath
        const ordered = matched.concat(application.skills.filter(function (skill) {
            return matched.indexOf(skill) === -1;
        }));

        ordered.forEach(function (skill) {
            const isMatch = matched.indexOf(skill) !== -1;
            const item = document.createElement("li");

            const mark = document.createElement("span");
            mark.className = isMatch ? "tick" : "no-tick";
            mark.setAttribute("aria-hidden", "true");
            mark.textContent = isMatch ? "\u2713" : "\u2022";

            const label = document.createElement("span");
            label.className = isMatch ? "" : "extra";
            label.textContent = skill;
            // Said in words as well, for screen reader users
            if (isMatch) {
                const note = document.createElement("span");
                note.className = "sr-only";
                note.textContent = " (asked for in this role)";
                label.append(note);
            }

            item.append(mark, label);
            skills.append(item);
        });
    }

    // Anything the role wants that this person did not list
    const missing = document.getElementById("review-missing");
    if (role) {
        const notGiven = role.skills.filter(function (skill) {
            return matched.indexOf(skill) === -1 &&
                !application.skills.some(function (s) {
                    return s.toLowerCase() === skill.toLowerCase();
                });
        });
        missing.hidden = notGiven.length === 0;
        missing.textContent = "Not listed by this volunteer: " + notGiven.join(", ") + ".";
    } else {
        missing.hidden = true;
    }

    // The Accept and Reject buttons inside the panel
    const actions = document.getElementById("review-actions");
    actions.textContent = "";

    if (application.status === "pending") {
        ["accepted", "rejected"].forEach(function (status) {
            const button = decisionButton(
                application, status, status === "accepted" ? "Accept" : "Reject");
            button.addEventListener("click", closeReview);
            actions.append(button);
        });
    } else {
        const badge = document.createElement("span");
        badge.className = "decided decided-" + application.status;
        badge.textContent = statusLabel(application.status);
        actions.append(badge);
    }

    overlay.hidden = false;
    setPageInert(true);
    document.getElementById("review-close").focus();
}

// Stops the page behind the panel being clicked or tabbed into.
function setPageInert(on) {
    document.querySelectorAll("header, main, footer").forEach(function (part) {
        part.inert = on;
    });
}

function closeReview() {
    const overlay = document.getElementById("review");
    if (!overlay || overlay.hidden) { return; }
    overlay.hidden = true;
    setPageInert(false);
    if (lastReviewButton && document.body.contains(lastReviewButton)) {
        lastReviewButton.focus();
    }
    lastReviewButton = null;
}

// Keeps Tab inside the panel while it is open.
function trapTab(event) {
    const overlay = document.getElementById("review");
    if (event.key !== "Tab" || !overlay || overlay.hidden) { return; }

    const focusable = overlay.querySelectorAll("button, [href], input, select, textarea");
    if (focusable.length === 0) { return; }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}


// Start up

(function start() {
    // Organisation name in the welcome line
    document.querySelectorAll("[data-org]").forEach(function (el) {
        el.textContent = ORG.name;
    });

    const list = document.getElementById("app-list");
    if (!list) { return; }   // the empty page has no list to fill

    applySavedDecisions();

    document.querySelectorAll(".chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
            activeFilter = chip.dataset.filter;
            render();
        });
    });

    const overlay = document.getElementById("review");
    document.getElementById("review-close").addEventListener("click", closeReview);
    overlay.addEventListener("click", function (event) {
        if (event.target === overlay) { closeReview(); }
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { closeReview(); }
        trapTab(event);
    });

    render();
})();
