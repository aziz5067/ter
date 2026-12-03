// Organisation side: managing the roles this organisation has listed.
// Fake data for now, the same way applications.js works. Later this comes
// from the database and the organisation is read from the logged-in account.

const BACKEND_READY = false;

const ORG = {
    name: "Green Spaces Newcastle"
};

// Every listing this organisation has. status is published, closed or draft.
// The applicant counts match the applications in applications.js.
const LISTINGS = [
    {
        id: "gardening",
        title: "Community Garden Day",
        summary: "Planting, weeding and general tidying at the community garden.",
        image: "images/opp-gardening.jpg",
        applicants: 4,
        status: "published"
    },
    {
        id: "pond-build",
        title: "Wildlife Pond Build",
        summary: "Digging and lining a new wildlife pond on the allotment site.",
        image: "images/opp-litter-picking.jpg",
        applicants: 2,
        status: "published"
    },
    {
        id: "riverside",
        title: "Riverside Litter Pick",
        summary: "A morning clearing litter along the riverside path.",
        image: "images/opp-transport.jpg",
        applicants: 0,
        status: "closed"
    },
    {
        id: "tool-shed",
        title: "Tool Shed Tidy-up",
        summary: "Sorting, cleaning and labelling the shared tool store.",
        image: "images/opp-soup-kitchen.jpg",
        applicants: 1,
        status: "published"
    },
    {
        id: "spring-bulbs",
        title: "Spring Bulb Planting",
        summary: "",
        image: "images/opp-gardening.jpg",
        applicants: 0,
        status: "draft"
    },
    {
        id: "hedgerow",
        title: "Hedgerow Survey",
        summary: "",
        image: "images/opp-litter-picking.jpg",
        applicants: 0,
        status: "draft"
    },
    {
        id: "compost",
        title: "Compost Workshop",
        summary: "",
        image: "images/opp-transport.jpg",
        applicants: 0,
        status: "draft"
    }
];

const STORE_KEY = "vf_listings";

let editingId = null;       // the listing open in the panel, or null for a new one
let lastTrigger = null;     // the button the panel was opened from
let listings = [];


// Saving

// Reads the listings saved in this browser, or falls back to the ones above.
function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE_KEY));
        if (Array.isArray(saved) && saved.length > 0) { return saved; }
    } catch (e) {
        // nothing saved yet, or storage is blocked
    }
    return LISTINGS.map(function (listing) { return Object.assign({}, listing); });
}

function save() {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(listings));
    } catch (e) {
        // storage is full or blocked. The page still works for this visit.
    }
}


// Small helpers

function findListing(id) {
    return listings.find(function (listing) { return listing.id === id; }) || null;
}

// "Community Garden Day" -> "community-garden-day", used as the id of a new draft
function makeId(title) {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    let id = base || "listing";
    let n = 2;
    while (findListing(id)) { id = base + "-" + n; n = n + 1; }
    return id;
}

function applicantLine(listing) {
    if (listing.applicants === 1) { return "1 applicant"; }
    return listing.applicants + " applicants";
}

function announce(message) {
    const live = document.getElementById("announce");
    if (live) { live.textContent = message; }
}

// Builds one button.
function makeButton(label, classes, onClick, ariaLabel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button " + classes;
    button.textContent = label;
    if (ariaLabel) { button.setAttribute("aria-label", ariaLabel); }
    button.addEventListener("click", onClick);
    return button;
}

function thumbnail(listing) {
    const image = document.createElement("img");
    image.className = "opp-thumb";
    image.src = listing.image;
    image.alt = "";
    return image;
}


// Published and closed listings

function buildPublishedRow(listing) {
    const item = document.createElement("li");
    item.className = "opp-row";

    const body = document.createElement("div");
    body.className = "opp-body";

    const title = document.createElement("p");
    title.className = "opp-title";
    title.textContent = listing.title;

    const count = document.createElement("p");
    count.className = "opp-count";
    count.textContent = applicantLine(listing);

    const actions = document.createElement("div");
    actions.className = "opp-actions";

    // View opens the public listing page, which is the group's detail page
    const view = document.createElement("a");
    view.className = "button button-solid button-view";
    view.href = "detail.html?id=" + encodeURIComponent(listing.id);
    view.textContent = "View";
    view.setAttribute("aria-label", "View the " + listing.title + " listing");

    const edit = makeButton("Edit", "button-outline button-edit", function (event) {
        openEditor(listing.id, event.currentTarget);
    }, "Edit " + listing.title);

    const closed = listing.status === "closed";
    const toggle = makeButton(
        closed ? "reopen listing" : "close listing",
        "button-outline button-closelisting",
        function () {
            listing.status = closed ? "published" : "closed";
            save();
            render();
            announce(listing.title + (closed ? " reopened." : " closed."));
        },
        (closed ? "Reopen " : "Close ") + listing.title);

    actions.append(view, edit, toggle);
    body.append(title, count, actions);

    const status = document.createElement("span");
    status.className = "opp-status opp-status-" + listing.status;
    status.textContent = closed ? "Closed" : "Published";

    item.append(thumbnail(listing), body, status);
    return item;
}


// Drafts

function buildDraftRow(listing) {
    const item = document.createElement("li");
    item.className = "draft-row";

    const body = document.createElement("div");
    body.className = "draft-body";

    const title = document.createElement("p");
    title.className = "opp-title";
    title.textContent = listing.title;

    // Delete asks once before it removes anything
    const remove = makeButton("Delete", "button-delete", function (event) {
        const button = event.currentTarget;
        if (button.dataset.confirm === "yes") {
            listings = listings.filter(function (l) { return l.id !== listing.id; });
            save();
            render();
            announce(listing.title + " deleted.");
        } else {
            button.dataset.confirm = "yes";
            button.textContent = "Sure?";
        }
    }, "Delete the " + listing.title + " draft");

    body.append(title, remove);

    const actions = document.createElement("div");
    actions.className = "draft-actions";

    const post = makeButton("Post", "button-solid button-post", function () {
        listing.status = "published";
        save();
        render();
        announce(listing.title + " published.");
    }, "Post " + listing.title);

    const edit = makeButton("Edit", "button-outline button-edit", function (event) {
        openEditor(listing.id, event.currentTarget);
    }, "Edit the " + listing.title + " draft");

    actions.append(post, edit);

    item.append(thumbnail(listing), body, actions);
    return item;
}


// Drawing both lists

function render() {
    const publishedList = document.getElementById("published-list");
    const draftList = document.getElementById("draft-list");

    const published = listings.filter(function (l) { return l.status !== "draft"; });
    const drafts = listings.filter(function (l) { return l.status === "draft"; });

    publishedList.textContent = "";
    published.forEach(function (l) { publishedList.append(buildPublishedRow(l)); });

    draftList.textContent = "";
    drafts.forEach(function (l) { draftList.append(buildDraftRow(l)); });

    // With a section empty, show the rule and the message from the
    // no-history wireframe and drop the lavender panel.
    showEmpty("published", published.length === 0);
    showEmpty("draft", drafts.length === 0);
    document.getElementById("published-panel")
        .classList.toggle("is-empty", published.length === 0);
}


// Shows or hides one section's rule and "nothing here" message.
function showEmpty(section, isEmpty) {
    document.getElementById(section + "-rule").hidden = !isEmpty;
    document.getElementById(section + "-empty").hidden = !isEmpty;
}


// The edit / new listing panel

// id is null when writing a new draft.
function openEditor(id, trigger) {
    const overlay = document.getElementById("editor");
    const listing = id ? findListing(id) : null;

    editingId = id;
    lastTrigger = trigger;

    document.getElementById("editor-title").textContent =
        listing ? "Edit listing" : "New listing";
    document.getElementById("editor-name").value = listing ? listing.title : "";
    document.getElementById("editor-summary").value = listing ? listing.summary : "";
    document.getElementById("editor-image").value =
        listing ? listing.image : "images/opp-gardening.jpg";
    document.getElementById("editor-name-error").hidden = true;

    overlay.hidden = false;
    setPageInert(true);
    document.getElementById("editor-name").focus();
}

function closeEditor() {
    const overlay = document.getElementById("editor");
    if (!overlay || overlay.hidden) { return; }
    overlay.hidden = true;
    setPageInert(false);
    if (lastTrigger && document.body.contains(lastTrigger)) { lastTrigger.focus(); }
    lastTrigger = null;
    editingId = null;
}

function saveEditor() {
    const name = document.getElementById("editor-name").value.trim();
    const summary = document.getElementById("editor-summary").value.trim();
    const image = document.getElementById("editor-image").value;

    // A listing with no name would show as a blank row
    if (name === "") {
        document.getElementById("editor-name-error").hidden = false;
        document.getElementById("editor-name").focus();
        return;
    }

    if (editingId) {
        const listing = findListing(editingId);
        listing.title = name;
        listing.summary = summary;
        listing.image = image;
        announce(listing.title + " saved.");
    } else {
        listings.push({
            id: makeId(name),
            title: name,
            summary: summary,
            image: image,
            applicants: 0,
            status: "draft"
        });
        announce(name + " added to your drafts.");
    }

    save();
    render();
    closeEditor();
}

// Stops the page behind the panel being clicked or tabbed into.
function setPageInert(on) {
    document.querySelectorAll("header, main, footer").forEach(function (part) {
        part.inert = on;
    });
}

// Keeps Tab inside the panel while it is open.
function trapTab(event) {
    const overlay = document.getElementById("editor");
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
    document.querySelectorAll("[data-org]").forEach(function (el) {
        el.textContent = ORG.name;
    });

    // Listing creation belongs to another group member's page. The button stays
    // on screen but does nothing except explain itself. This runs before the
    // check below so it also works on the no-history page.
    const newListing = document.getElementById("new-listing");
    if (newListing) {
        newListing.addEventListener("click", function () {
            const note = document.getElementById("new-listing-note");
            if (note) { note.hidden = false; }
        });
    }

    if (!document.getElementById("published-list")) { return; }

    listings = load();

    const overlay = document.getElementById("editor");
    document.getElementById("editor-close").addEventListener("click", closeEditor);
    document.getElementById("editor-cancel").addEventListener("click", closeEditor);
    document.getElementById("editor-save").addEventListener("click", saveEditor);
    overlay.addEventListener("click", function (event) {
        if (event.target === overlay) { closeEditor(); }
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { closeEditor(); }
        trapTab(event);
    });

    render();
})();
