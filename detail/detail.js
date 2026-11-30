// Opportunity Detail page + Register / Apply / Confirmation pop-ups (Mutraf - part C)
//
// For now (no back end yet) applications are kept in the browser (localStorage).
// When the back end is ready, saveApplication() is the only function that changes.
//
// Who is logged in: Orville's log in should do
//     localStorage.setItem("loggedInUser", <email or id>)
// For testing without log in, open:  detail.html?id=gardening&test-login


// ---------- Read the opportunity from the link ----------

const params = new URLSearchParams(window.location.search);
const opportunity = findOpportunity(params.get("id"));

if (params.has("test-login")) {
    localStorage.setItem("loggedInUser", "test.volunteer@example.com");
}

function currentUser() {
    return localStorage.getItem("loggedInUser");
}


// ---------- Saved applications (browser storage for now) ----------

function loadApplications() {
    try {
        return JSON.parse(localStorage.getItem("applications")) || [];
    } catch {
        return [];
    }
}

function placesLeft(opp) {
    const taken = loadApplications().filter(a => a.opportunityId === opp.id).length;
    return Math.max(opp.places - taken, 0);
}

function hasApplied(opp, user) {
    return loadApplications().some(a => a.opportunityId === opp.id && a.user === user);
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
        slot: slot,
        emailPermission: emailPermission,   // true only if the box was ticked
        status: "Pending",                  // Orville shows this on the dashboard
        date: new Date().toISOString()
    };

    const list = loadApplications();
    list.push(application);
    localStorage.setItem("applications", JSON.stringify(list));
    return application;
}


// ---------- Show the page ----------

function placesText(left) {
    if (left === 0) return "Full - no spaces left";
    return left + (left === 1 ? " space available" : " spaces available");
}

function updateApplyButton() {
    const button = document.getElementById("apply-button");
    const left = placesLeft(opportunity);
    const user = currentUser();

    document.getElementById("detail-places").textContent = placesText(left);

    if (user && hasApplied(opportunity, user)) {
        button.textContent = "You have applied";
        button.disabled = true;
    } else if (left === 0) {
        button.textContent = "Full";
        button.disabled = true;
    } else {
        button.textContent = "Apply";
        button.disabled = false;
    }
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

    // textContent (not innerHTML) so text can never run as code (XSS)
    document.getElementById("detail-organisation").textContent = opportunity.organisation;
    document.getElementById("detail-title").textContent = opportunity.title;
    document.getElementById("detail-category").textContent = opportunity.category;
    document.getElementById("detail-type").textContent = opportunity.type;
    document.getElementById("detail-paid").textContent = opportunity.paid ? "Paid" : "Unpaid";
    document.getElementById("detail-description").textContent = opportunity.description;
    document.getElementById("detail-expectations").textContent = opportunity.expectations;
    document.getElementById("detail-location").textContent = opportunity.location;
    document.getElementById("detail-deadline").textContent = opportunity.deadline;

    const slotList = document.getElementById("detail-slots");
    const slotOptions = document.getElementById("slot-options");

    opportunity.slots.forEach((slot, i) => {
        const li = document.createElement("li");
        li.textContent = slot;
        slotList.appendChild(li);

        const label = document.createElement("label");
        label.className = "radio";
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "slot";
        radio.value = String(i);
        label.append(radio, " " + slot);
        slotOptions.appendChild(label);
    });

    document.getElementById("apply-title").textContent = "Apply for " + opportunity.title;
    document.getElementById("detail").hidden = false;
    updateApplyButton();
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

document.getElementById("apply-button").addEventListener("click", () => {
    openPopup(currentUser() ? "popup-apply" : "popup-register");
});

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

    if (result.error) {
        error.textContent = result.error;
        submit.disabled = false;
        updateApplyButton();
        return;
    }

    document.getElementById("reference").textContent = result.reference;
    updateApplyButton();
    openPopup("popup-confirm");
});

showOpportunity();
