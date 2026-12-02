const heartButtons = document.querySelectorAll(".heart-button");

heartButtons.forEach(function (button) {
    button.addEventListener("click", function () {

        button.classList.toggle("active");

        if (button.classList.contains("active")) {
            button.textContent = "♥";
        } else {
            button.textContent = "♡";
        }

    });
});