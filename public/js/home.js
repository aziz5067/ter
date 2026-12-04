import { initPage } from "./layout.js";
import { $, $$ } from "./dom.js";

await initPage();

const button = $("#see-more");
const extras = $$(".extra-story");
let open = false;

button.addEventListener("click", () => {
    open = !open;
    extras.forEach(story => { story.hidden = !open; });
    button.textContent = open ? "Show less" : "See more";
    button.setAttribute("aria-expanded", String(open));
});
