// organisation pages: open the dialog, save a new opportunity and show it on the page
//
// NOTE FOR THE TEAM: the opportunities are kept in the browser with localStorage.
// This is a temporary stand-in for the database, so the pages work before the
// back end exists. When the API is ready, replace readAll() and saveAll() with
// fetch() calls to the server. Nothing else needs to change.

const STORAGE_KEY = "assist-together-opportunities";
const PLACEHOLDER_IMAGE = "https://cdn-icons-png.flaticon.com/512/4994/4994354.png";

// the opportunities that are there the first time the page is opened
const SAMPLE_OPPORTUNITIES = [
    {
        id: 1,
        title: "Community garden helper",
        location: "Jesmond, Newcastle",
        spaces: 10,
        taken: 9,
        datetime: "2026-12-12T10:00",
        image: "https://cdn-icons-png.flaticon.com/512/8615/8615819.png",
        status: "published"
    },
    {
        id: 2,
        title: "Food bank assistant",
        location: "Byker, Newcastle",
        spaces: 10,
        taken: 6,
        datetime: "2026-12-15T14:00",
        image: "https://cdn-icons-png.flaticon.com/512/16848/16848741.png",
        status: "published"
    },
    {
        id: 3,
        title: "Beach clean volunteer",
        location: "Tynemouth",
        spaces: 10,
        taken: 4,
        datetime: "2026-12-20T09:30",
        image: "https://cdn-icons-png.flaticon.com/512/6205/6205309.png",
        status: "published"
    },
    {
        id: 4,
        title: "Reading buddy",
        location: "Heaton, Newcastle",
        spaces: 10,
        taken: 8,
        datetime: "2026-12-18T16:00",
        image: "https://cdn-icons-png.flaticon.com/512/8832/8832880.png",
        status: "published"
    }
];


// --- reading and writing the data -------------------------------------------

// gives back the list of opportunities
function readAll() {
    const saved = localStorage.getItem(STORAGE_KEY);

    // nothing saved yet: start from the sample list
    if (saved === null) {
        saveAll(SAMPLE_OPPORTUNITIES);
        return SAMPLE_OPPORTUNITIES;
    }

    try {
        return JSON.parse(saved);
    } catch (error) {
        // the saved text was broken, so start again instead of crashing
        console.error("Could not read the saved opportunities", error);
        return [];
    }
}

// writes the whole list back
function saveAll(list) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (error) {
        console.error("Could not save the opportunities", error);
    }
}


// --- showing the data on the page -------------------------------------------

// turns "2026-12-12T10:00" into "Saturday 12 December, 10:00"
function formatDate(value) {
    const date = new Date(value);

    if (isNaN(date)) {
        return value;
    }

    const day = date.toLocaleDateString("en-GB", {
        weekday: "long", day: "numeric", month: "long"
    });
    const time = date.toLocaleTimeString("en-GB", {
        hour: "2-digit", minute: "2-digit"
    });

    return day + ", " + time;
}

// one card for the dashboard grid
function opportunityCard(item) {
    const card = document.createElement("li");
    card.className = "opportunity";

    const image = document.createElement("img");
    image.className = "opportunity-image";
    image.src = item.image || PLACEHOLDER_IMAGE;
    image.alt = "";

    const text = document.createElement("div");
    text.className = "opportunity-text";

    // textContent is used instead of innerHTML so that anything typed
    // in the form is shown as plain text and cannot run as code
    const name = document.createElement("p");
    name.className = "opportunity-name";
    name.textContent = item.title;

    const place = document.createElement("p");
    place.className = "opportunity-detail";
    place.textContent = item.location;

    const left = item.spaces - (item.taken || 0);
    const places = document.createElement("p");
    places.className = "opportunity-detail";
    places.textContent = left + " places remaining";

    const when = document.createElement("p");
    when.className = "opportunity-detail";
    when.textContent = formatDate(item.datetime);

    text.append(name, place, places, when);

    const badge = document.createElement("span");
    badge.className = "places";
    badge.textContent = (item.taken || 0) + "/" + item.spaces;

    card.append(image, text, badge);
    return card;
}

// one row for the opportunities page
function listingRow(item) {
    const row = document.createElement("li");
    row.className = "listing";

    const image = document.createElement("img");
    image.className = "listing-image";
    image.src = item.image || PLACEHOLDER_IMAGE;
    image.alt = "";

    const text = document.createElement("div");
    text.className = "listing-text";

    const name = document.createElement("p");
    name.className = "listing-name";
    name.textContent = item.title;

    text.append(name);

    if (item.status === "published") {
        const applicants = document.createElement("p");
        applicants.className = "listing-detail";
        applicants.textContent = (item.taken || 0) + " applicants";
        text.append(applicants);
    }

    const actions = document.createElement("div");
    actions.className = "listing-actions";

    if (item.status === "published") {
        const view = document.createElement("a");
        view.className = "button";
        view.href = "opportunity-detail.html";
        view.textContent = "View";

        const edit = document.createElement("a");
        edit.className = "button button-soft";
        edit.href = "opportunity-edit.html";
        edit.textContent = "Edit";

        const close = document.createElement("button");
        close.type = "button";
        close.className = "button button-light";
        close.textContent = "close listing";
        close.addEventListener("click", function () {
            changeStatus(item.id, "closed");
        });

        actions.append(view, edit, close);
    } else {
        // a draft can be posted or deleted
        const post = document.createElement("button");
        post.type = "button";
        post.className = "button";
        post.textContent = "Post";
        post.addEventListener("click", function () {
            changeStatus(item.id, "published");
        });

        const edit = document.createElement("a");
        edit.className = "button button-soft";
        edit.href = "opportunity-edit.html";
        edit.textContent = "Edit";

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "button button-danger";
        remove.textContent = "Delete";
        remove.addEventListener("click", function () {
            removeOpportunity(item.id);
        });

        text.append(remove);
        actions.append(post, edit);
    }

    const status = document.createElement("span");
    status.className = "status status-" + item.status;
    status.textContent = item.status === "closed" ? "Closed" : "Published";

    row.append(image, text, actions);

    if (item.status !== "draft") {
        row.append(status);
    }

    return row;
}

// empties a list and fills it again from the saved data
function render() {
    const all = readAll();

    // dashboard: the four most recent published opportunities
    const grid = document.querySelector('[data-list="opportunities"]');

    if (grid) {
        const published = all.filter(item => item.status === "published");
        grid.textContent = "";

        if (published.length === 0) {
            const empty = document.createElement("li");
            empty.className = "list-empty";
            empty.textContent = "No opportunities listed yet. Use the button below to add one.";
            grid.append(empty);
        } else {
            published.slice(0, 4).forEach(item => grid.append(opportunityCard(item)));
        }

        // the counter at the top of the page
        const counter = document.querySelector('[data-count="opportunities"]');
        if (counter) {
            counter.textContent = published.length;
        }
    }

    // opportunities page: published rows and draft rows
    fillList('[data-list="published"]', all.filter(item => item.status !== "draft"),
             "No published opportunities yet.");
    fillList('[data-list="drafts"]', all.filter(item => item.status === "draft"),
             "No drafts saved.");
}

function fillList(selector, items, emptyText) {
    const list = document.querySelector(selector);

    if (!list) {
        return;
    }

    list.textContent = "";

    if (items.length === 0) {
        const empty = document.createElement("li");
        empty.className = "list-empty";
        empty.textContent = emptyText;
        list.append(empty);
        return;
    }

    items.forEach(item => list.append(listingRow(item)));
}


// --- changing the data ------------------------------------------------------

function changeStatus(id, status) {
    const all = readAll();
    const item = all.find(entry => entry.id === id);

    if (item) {
        item.status = status;
        saveAll(all);
        render();
    }
}

function removeOpportunity(id) {
    const all = readAll().filter(entry => entry.id !== id);
    saveAll(all);
    render();
}

// adds a new opportunity and shows it straight away
function addOpportunity(form, status, image) {
    const all = readAll();

    all.unshift({
        // Date.now() gives a number that is different every time, so ids do not repeat
        id: Date.now(),
        title: form.title.value.trim(),
        location: form.location.value.trim(),
        spaces: Number(form.spaces.value),
        taken: 0,
        datetime: form.datetime.value,
        description: form.description.value.trim(),
        commitments: form.commitments.value.trim(),
        type: form.type.value,
        skills: form.skills.value.trim(),
        image: image,
        status: status
    });

    saveAll(all);
    render();
}


// --- the dialog -------------------------------------------------------------

document.querySelectorAll("[data-open-dialog]").forEach(function (button) {
    button.addEventListener("click", function () {
        const dialog = document.getElementById(button.dataset.openDialog);

        if (dialog) {
            dialog.showModal();
        }
    });
});

// clicking the dark area outside the box closes the dialog
document.querySelectorAll("dialog").forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});


// --- the form ---------------------------------------------------------------

const opportunityForm = document.querySelector('[data-form="opportunity"]');

if (opportunityForm) {
    opportunityForm.addEventListener("submit", function (event) {

        // stops the browser from reloading the page
        event.preventDefault();

        // "post" or "draft", taken from the button that was pressed
        const status = event.submitter && event.submitter.value === "draft"
            ? "draft"
            : "published";

        const message = opportunityForm.querySelector("[data-error]");

        // a draft can be incomplete, but a posted opportunity cannot
        if (status === "published" && !opportunityForm.checkValidity()) {
            message.textContent = "Please fill in the title, location, spaces, date and description.";
            message.hidden = false;
            return;
        }

        message.hidden = true;

        const file = opportunityForm.cover.files[0];

        if (file) {
            // FileReader turns the chosen picture into text that can be saved
            const reader = new FileReader();
            reader.onload = function () {
                finish(reader.result);
            };
            reader.readAsDataURL(file);
        } else {
            finish(PLACEHOLDER_IMAGE);
        }

        function finish(image) {
            addOpportunity(opportunityForm, status, image);
            opportunityForm.reset();
            opportunityForm.closest("dialog").close();
        }
    });
}


// draw the lists when the page opens
render();
