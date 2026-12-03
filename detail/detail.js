// Opportunity Detail page + pop-ups (Mutraf - part C)
//
// For now (no back end yet) applications and saved roles are kept in the browser (localStorage).
//   - applications        -> list of { reference, opportunityId, user, slot, emailPermission, status, date }
//   - savedOpportunities  -> list of { user, opportunityId }   (Orville's Saved page can read this)
//
// Who is logged in: Orville's log in (account.js) keeps the email of the
// logged-in person in sessionStorage under "vf_session". We read the same key.
// For testing without log in, open:  detail.html?id=gardening&test-login
//   (logs in as Orville's test account Sam Taylor)


// ---------- Read the opportunity from the link ----------

const params = new URLSearchParams(window.location.search);
const opportunity = findOpportunity(params.get("id"));

const SESSION_KEY = "vf_session";   // same key as account.js

if (params.has("test-login")) {
    try { sessionStorage.setItem(SESSION_KEY, "sam.taylor@example.com"); } catch (e) { /* blocked */ }
}

function currentUser() {
    try { return sessionStorage.getItem(SESSION_KEY); } catch (e) { return null; }
}

function loadList(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

function saveList(key, list) {
    localStorage.setItem(key, JSON.stringify(list));
}


// ---------- Applications ----------

function placesLeft(opp) {
    const taken = loadList("applications").filter(a => a.opportunityId === opp.id).length;
    return Math.max(opp.places - taken, 0);
}

function hasApplied(opp, user) {
    return loadList("applications").some(a => a.opportunityId === opp.id && a.user === user);
}

function makeReference() {
    const n = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase();
    return "VOL-" + n.padStart(8, "0").slice(0, 6);
}

// Saves only once per user, and only if there is a place left
function saveApplication(opp, user, slot, emailPermission) {
    if (hasApplied(opp, user)) return { error: "You have already applied for this role." };
    if (placesLeft(opp) <= 0) return { error: "Sorry, this role is now full." };

    const application = {
        reference: makeReference(),
        opportunityId: opp.id,
        user: user,
        slot: slotLabel(slot),
        emailPermission: emailPermission,   // true only if the box was ticked
        status: "Pending",                  // Orville shows this on the dashboard
        date: new Date().toISOString()
    };

    const list = loadList("applications");
    list.push(application);
    saveList("applications", list);
    return application;
}


// ---------- Save Opportunity (heart) ----------

function isSaved(opp, user) {
    return loadList("savedOpportunities").some(s => s.opportunityId === opp.id && s.user === user);
}

function toggleSaved(opp, user) {
    let list = loadList("savedOpportunities");
    if (isSaved(opp, user)) {
        list = list.filter(s => !(s.opportunityId === opp.id && s.user === user));
    } else {
        list.push({ user: user, opportunityId: opp.id });
    }
    saveList("savedOpportunities", list);
}

function updateSaveButton() {
    const user = currentUser();
    const saved = user && isSaved(opportunity, user);
    const button = document.getElementById("save-button");
    document.getElementById("save-heart").innerHTML = saved ? "&#9829;" : "&#9825;";
    document.getElementById("save-text").textContent = saved ? "Saved" : "Save Opportunity";
    button.classList.toggle("saved", Boolean(saved));
    button.setAttribute("aria-pressed", String(Boolean(saved)));
}


// ---------- Apply Now button and spaces ----------

function updateApplyButton() {
    const button = document.getElementById("apply-button");
    const left = placesLeft(opportunity);
    const user = currentUser();

    document.getElementById("detail-places").textContent = left > 0 ? left : "Full";

    if (user && hasApplied(opportunity, user)) {
        button.textContent = "You have applied";
        button.disabled = true;
    } else if (left === 0) {
        button.textContent = "Full";
        button.disabled = true;
    } else {
        button.textContent = "Apply Now";
        button.disabled = false;
    }
}


// ---------- Calendar ----------

const availableDates = opportunity ? opportunity.slots.map(s => s.date) : [];
let shownMonth = availableDates.length
    ? new Date(availableDates[0] + "T00:00:00")
    : new Date();
shownMonth.setDate(1);

function isoDate(d) {
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
}

function drawCalendar() {
    const grid = document.getElementById("calendar-grid");
    grid.innerHTML = "";

    document.getElementById("month-name").textContent =
        shownMonth.toLocaleDateString("en-GB", { month: "short", year: "numeric" });

    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(name => {
        const cell = document.createElement("span");
        cell.className = "day-name";
        cell.textContent = name;
        grid.appendChild(cell);
    });

    // Start on the Monday before (or on) the 1st of the month
    const start = new Date(shownMonth);
    start.setDate(1 - ((start.getDay() + 6) % 7));

    for (let i = 0; i < 42; i++) {
        const day = new Date(start);
        day.setDate(start.getDate() + i);

        const slotIndex = availableDates.indexOf(isoDate(day));
        const inMonth = day.getMonth() === shownMonth.getMonth();

        const cell = document.createElement(slotIndex >= 0 ? "button" : "span");
        cell.className = "day" + (inMonth ? "" : " other-month") + (slotIndex >= 0 ? " available" : "");
        cell.textContent = day.getDate();

        if (slotIndex >= 0) {
            cell.type = "button";
            cell.title = slotLabel(opportunity.slots[slotIndex]);
            cell.addEventListener("click", () => startApply(slotIndex));
        }

        grid.appendChild(cell);
    }
}

document.getElementById("prev-month").addEventListener("click", () => {
    shownMonth.setMonth(shownMonth.getMonth() - 1);
    drawCalendar();
});

document.getElementById("next-month").addEventListener("click", () => {
    shownMonth.setMonth(shownMonth.getMonth() + 1);
    drawCalendar();
});


// ---------- Small location map ----------

function drawMap() {
    if (typeof L === "undefined") return;   // no internet: skip the map
    const map = L.map("detail-map", { scrollWheelZoom: false })
        .setView([opportunity.lat, opportunity.lng], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
    L.marker([opportunity.lat, opportunity.lng]).addTo(map);
}


// ---------- Show the page ----------

function fillList(id, items) {
    const list = document.getElementById(id);
    items.forEach(text => {
        const li = document.createElement("li");
        li.textContent = text;          // textContent so text can never run as code (XSS)
        list.appendChild(li);
    });
}

function showOpportunity() {
    if (!opportunity) {
        document.getElementById("not-found").hidden = false;
        return;
    }

    document.title = opportunity.title + " - Volunteering Website";

    const image = document.getElementById("detail-image");
    image.src = opportunity.image;
    image.alt = opportunity.title;

    document.getElementById("detail-organisation").textContent = opportunity.organisation;
    document.getElementById("detail-title").textContent = opportunity.title;
    document.getElementById("detail-description").textContent = opportunity.description;
    document.getElementById("detail-type").textContent = opportunity.volunteeringType;
    document.getElementById("detail-deadline").textContent = opportunity.deadline;
    document.getElementById("detail-address").textContent = opportunity.address;
    document.getElementById("detail-telephone").textContent = opportunity.telephone;
    document.getElementById("ask-organisation").textContent = opportunity.organisation;
    document.getElementById("ask-telephone").textContent = opportunity.telephone;

    ["detail-email", "ask-email"].forEach(id => {
        const link = document.getElementById(id);
        link.textContent = opportunity.email;
        link.href = "mailto:" + opportunity.email;
    });
    document.getElementById("ask-send").href =
        "mailto:" + opportunity.email + "?subject=" + encodeURIComponent("Question about: " + opportunity.title);

    fillList("detail-look-for", opportunity.lookFor);
    fillList("detail-commitment", opportunity.commitment);
    fillList("detail-skills", opportunity.skills);

    // Time choices in the Apply pop-up
    const slotOptions = document.getElementById("slot-options");
    opportunity.slots.forEach((slot, i) => {
        const label = document.createElement("label");
        label.className = "radio";
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "slot";
        radio.value = String(i);
        label.append(radio, " " + slotLabel(slot));
        slotOptions.appendChild(label);
    });

    document.getElementById("apply-title").textContent = "Apply for " + opportunity.title;
    document.getElementById("detail").hidden = false;

    updateApplyButton();
    updateSaveButton();
    drawCalendar();
    drawMap();
}


// ---------- Pop-ups ----------

function openPopup(id) {
    closePopups();
    document.getElementById(id).hidden = false;
}

function closePopups() {
    document.querySelectorAll(".popup").forEach(p => p.hidden = true);
}

document.querySelectorAll(".close-button").forEach(b => b.addEventListener("click", closePopups));
document.querySelectorAll(".popup").forEach(p =>
    p.addEventListener("click", e => { if (e.target === p) closePopups(); }));
document.addEventListener("keydown", e => { if (e.key === "Escape") closePopups(); });

// Open the Apply pop-up (or Register pop-up for guests). slotIndex is optional.
function startApply(slotIndex) {
    if (!currentUser()) {
        openPopup("popup-register");
        return;
    }
    if (document.getElementById("apply-button").disabled) return;   // full or already applied

    document.getElementById("apply-error").textContent = "";
    document.querySelectorAll('input[name="slot"]').forEach(r => {
        r.checked = (slotIndex !== undefined && Number(r.value) === slotIndex);
    });
    openPopup("popup-apply");
}

document.getElementById("apply-button").addEventListener("click", () => startApply());

document.getElementById("save-button").addEventListener("click", () => {
    const user = currentUser();
    if (!user) {
        openPopup("popup-register");
        return;
    }
    toggleSaved(opportunity, user);
    updateSaveButton();
});

document.getElementById("ask-button").addEventListener("click", () => openPopup("popup-ask"));

// Clear the error when a time is chosen
document.getElementById("slot-options").addEventListener("change", () => {
    document.getElementById("apply-error").textContent = "";
});

document.getElementById("apply-form").addEventListener("submit", event => {
    event.preventDefault();

    const error = document.getElementById("apply-error");
    const submit = document.getElementById("submit-button");
    const chosen = document.querySelector('input[name="slot"]:checked');
    error.textContent = "";

    if (!chosen) {
        error.textContent = "Please choose a time.";
        return;
    }

    submit.disabled = true;   // stops a double click

    const result = saveApplication(
        opportunity,
        currentUser(),
        opportunity.slots[Number(chosen.value)],
        document.getElementById("email-permission").checked
    );

    submit.disabled = false;

    if (result.error) {
        error.textContent = result.error;
        updateApplyButton();
        return;
    }

    document.getElementById("reference").textContent = result.reference;
    updateApplyButton();
    openPopup("popup-confirm");
});

showOpportunity();
