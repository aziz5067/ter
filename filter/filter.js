
// Get page elements

const keywordInput = document.getElementById("keyword");
const locationInput = document.getElementById("location");
const searchForm = document.getElementById("search-form");

const cards = document.querySelectorAll(".opportunity-card");
const checkboxes = document.querySelectorAll(".sidebar input");

const resultsTitle = document.getElementById("results-title");
const resultsCount = document.getElementById("results-count");
const activeFilters = document.getElementById("active-filters");
const noResults = document.getElementById("no-results");


// Read search information from Explore page

const params = new URLSearchParams(window.location.search);

keywordInput.value = params.get("keyword") || "";
locationInput.value = params.get("location") || "";

const selectedCategory = params.get("category");

if (selectedCategory) {
    checkboxes.forEach(checkbox => {
        if (checkbox.name === "category" &&
            checkbox.value === selectedCategory) {
            checkbox.checked = true;
        }
    });
}


// Get selected filter values

function getSelected(name) {
    return Array.from(checkboxes)
        .filter(checkbox =>
            checkbox.name === name && checkbox.checked
        )
        .map(checkbox => checkbox.value);
}


// Search and filter opportunities

function filterOpportunities() {

    const keyword = keywordInput.value.trim().toLowerCase();
    const location = locationInput.value.trim().toLowerCase();

    const categories = getSelected("category");
    const skills = getSelected("skill");
    const types = getSelected("type");

    let count = 0;

    cards.forEach(card => {

        const matchesKeyword =
            card.textContent.toLowerCase().includes(keyword);

        const matchesLocation =
            card.dataset.location.toLowerCase().includes(location);

        const matchesCategory =
            categories.length === 0 ||
            categories.includes(card.dataset.category);

        const matchesSkill =
            skills.length === 0 ||
            skills.includes(card.dataset.skill);

        const matchesType =
            types.length === 0 ||
            types.includes(card.dataset.type);

        const visible =
            matchesKeyword &&
            matchesLocation &&
            matchesCategory &&
            matchesSkill &&
            matchesType;

        card.hidden = !visible;

        if (visible) {
            count++;
        }

    });

    resultsCount.textContent =
        count + (count === 1 ? " find" : " finds");

    const categoryNames = {
    community: "Community Service",
    sports: "Sports",
    wildlife: "Wildlife and Animals",
    health: "Health and Social Care"
};

if (categories.length > 0) {
    resultsTitle.textContent = "Results for " +
        categories.map(category => categoryNames[category] || category).join(", ");
} else if (keywordInput.value.trim()) {
    resultsTitle.textContent = "Results for " +
        keywordInput.value.trim();
} else {
    resultsTitle.textContent = "Results for all opportunities";
}

    noResults.hidden = count !== 0;

    updateFilterTags();
}


// Display selected filter tags

function updateFilterTags() {

    activeFilters.innerHTML = "";

    checkboxes.forEach(checkbox => {

        if (checkbox.checked) {

            const tag = document.createElement("button");

            tag.className = "filter-tag";

            tag.textContent =
                checkbox.parentElement.textContent.trim() + " ×";

            tag.addEventListener("click", () => {
                checkbox.checked = false;
                filterOpportunities();
            });

            activeFilters.appendChild(tag);

        }

    });
}


// Search button

searchForm.addEventListener("submit", event => {
    event.preventDefault();
    filterOpportunities();
});


// Filter checkboxes

checkboxes.forEach(checkbox => {
    checkbox.addEventListener("change", filterOpportunities);
});


// Favourite buttons

document.querySelectorAll(".favourite").forEach(button => {

    button.addEventListener("click", () => {

        button.classList.toggle("active");

        const isFavourite = button.classList.contains("active");

        button.textContent = isFavourite ? "♥" : "♡";

        button.setAttribute("aria-pressed", isFavourite);

    });

});


// Run filters when the page loads

filterOpportunities();
