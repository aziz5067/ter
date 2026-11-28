const seeMoreBtn = document.getElementById("seeMoreBtn");
const extraStories = document.querySelectorAll(".extra-story");

let expanded = false;

seeMoreBtn.addEventListener("click", function () {
    expanded = !expanded;

    extraStories.forEach(function (story) {
        story.hidden = !expanded;
    });

    seeMoreBtn.textContent = expanded ? "Hide" : "See More";
});