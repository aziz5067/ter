// account.js - Part A (accounts + volunteer area)
//
// BACKEND_READY = false keeps accounts in this browser (see "BROWSER ACCOUNTS" at the bottom).
// When the real back end exists, set it to true and delete that block.
const BACKEND_READY = false;

/* ---------- Helpers ---------- */

// Shows a red message under a field and marks the field as invalid.
function showError(field, message) {
    const holder = field.closest(".field");
    let error = holder.querySelector(".field-error");

    if (!error) {
        error = document.createElement("p");
        error.className = "field-error";
        error.id = field.id + "-error";
        holder.appendChild(error);
    }

    error.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute(
        "aria-describedby",
        (field.dataset.hint ? field.dataset.hint + " " : "") + error.id
    );
}

// Removes the error messages from a form.
function clearErrors(form) {
    form.querySelectorAll(".field-error").forEach(function (e) { e.remove(); });
    form.querySelectorAll("[aria-invalid]").forEach(function (f) {
        f.removeAttribute("aria-invalid");
        if (f.dataset.hint) {
            f.setAttribute("aria-describedby", f.dataset.hint);
        } else {
            f.removeAttribute("aria-describedby");
        }
    });
    const notice = form.querySelector(".notice");
    if (notice) { notice.remove(); }
}

// Same rules as our Log 1 risk table: letter + number + symbol, 8+ characters.
function passwordProblem(password) {
    if (password.length < 8) { return "Use at least 8 characters."; }
    if (!/[A-Za-z]/.test(password)) { return "Add at least one letter."; }
    if (!/[0-9]/.test(password)) { return "Add at least one number."; }
    if (!/[^A-Za-z0-9]/.test(password)) {
        return "Add at least one symbol, for example @, # or *.";
    }
    return "";
}

// Finds a field's label text, used in the error messages.
function labelText(form, field) {
    const label = form.querySelector('label[for="' + field.id + '"]');
    return label ? label.textContent.trim().toLowerCase() : "this field";
}

/* ---------- Date of birth dropdowns (month / date / year) ---------- */

(function fillDateOfBirth() {
    const months = ["January", "February", "March", "April", "May", "June",
                    "July", "August", "September", "October", "November", "December"];

    function fill(select, items) {
        select.innerHTML = "";
        const first = document.createElement("option");
        first.value = "";
        first.textContent = "Select";
        select.appendChild(first);
        items.forEach(function (item) {
            const option = document.createElement("option");
            option.value = item.value;
            option.textContent = item.label;
            select.appendChild(option);
        });
    }

    const thisYear = new Date().getFullYear();
    const days = [];
    const years = [];
    for (let d = 1; d <= 31; d++) { days.push({ value: d, label: String(d) }); }
    for (let y = thisYear; y >= thisYear - 100; y--) { years.push({ value: y, label: String(y) }); }

    document.querySelectorAll('select[data-dob="month"]').forEach(function (s) {
        fill(s, months.map(function (name, i) { return { value: i + 1, label: name }; }));
    });
    document.querySelectorAll('select[data-dob="day"]').forEach(function (s) { fill(s, days); });
    document.querySelectorAll('select[data-dob="year"]').forEach(function (s) { fill(s, years); });
})();

/* ---------- Form validation ---------- */

document.querySelectorAll("form[data-form]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
        clearErrors(form);
        let firstBad = null;
        let ok = true;

        function fail(field, message) {
            showError(field, message);
            ok = false;
            if (!firstBad) { firstBad = field; }
        }

        form.querySelectorAll("[required]").forEach(function (field) {
            if (field.type === "checkbox") {
                if (!field.checked) { fail(field, "Tick this box to continue."); }
            } else if (!field.value.trim()) {
                fail(field, "Fill in " + labelText(form, field) + ".");
            }
        });

        form.querySelectorAll('input[type="email"]').forEach(function (field) {
            if (field.value && !field.validity.valid && !field.hasAttribute("aria-invalid")) {
                fail(field, "Enter a valid email address, like name@example.com.");
            }
        });

        if (form.dataset.form === "register") {
            const password = form.querySelector('input[name="password"]');
            const confirm = form.querySelector('input[name="confirm_password"]');

            if (password.value && !password.hasAttribute("aria-invalid")) {
                const problem = passwordProblem(password.value);
                if (problem) { fail(password, problem); }
            }

            if (confirm.value && confirm.value !== password.value &&
                !confirm.hasAttribute("aria-invalid")) {
                fail(confirm, "The passwords do not match.");
            }

            const month = form.querySelector('select[name="dob_month"]');
            if (month) {
                const day = form.querySelector('select[name="dob_day"]');
                const year = form.querySelector('select[name="dob_year"]');

                if (!month.value || !day.value || !year.value) {
                    fail(month, "Choose your month, date and year of birth.");
                } else {
                    const y = Number(year.value);
                    const m = Number(month.value);
                    const d = Number(day.value);
                    const picked = new Date(y, m - 1, d);
                    // getMonth() changes if the day does not exist, e.g. 31 February
                    if (picked.getMonth() !== m - 1 || picked > new Date()) {
                        fail(month, "Enter a real date of birth.");
                    }
                }
            }
        }

        if (!ok) {
            event.preventDefault();
            firstBad.focus();
            return;
        }

        if (!BACKEND_READY) {
            event.preventDefault();
            if (form.dataset.form === "login") {
                localLogin(form);
            } else {
                localRegister(form);
            }
        }
    });
});

/* ---------- Show / hide password ---------- */

document.querySelectorAll(".toggle-password").forEach(function (button) {
    const label = button.querySelector(".toggle-label");
    const iconShow = button.querySelector(".icon-show");
    const iconHide = button.querySelector(".icon-hide");

    button.addEventListener("click", function () {
        const input = document.getElementById(button.dataset.target);
        const nowVisible = input.type === "password";
        input.type = nowVisible ? "text" : "password";

        const text = nowVisible ? "Hide" : "Show";
        if (label) { label.textContent = text; } else { button.textContent = text; }
        if (iconShow) { iconShow.hidden = nowVisible; }
        if (iconHide) { iconHide.hidden = !nowVisible; }
        button.setAttribute("aria-pressed", String(nowVisible));
    });
});

/* ---------- Saved page: remove an item ---------- */

document.querySelectorAll(".remove-saved").forEach(function (button) {
    button.addEventListener("click", function () {
        const item = button.closest("li");
        const list = item.parentElement;
        item.remove();

        if (list.children.length === 0) {
            const empty = document.createElement("div");
            empty.className = "empty-state";
            empty.innerHTML =
                "<p>You have no history of saved opportunities</p>" +
                "<a href=\"explore/explore.html\" class=\"button\">Explore</a>";
            list.replaceWith(empty);
        }
    });
});

/* =====================================================================
   BROWSER ACCOUNTS - temporary stand-in for the back end.
   Accounts are saved in this browser only (localStorage), so other
   people's computers cannot see them. Passwords are never stored as
   text: only a salted PBKDF2 hash. Delete this whole block when the real
   back end exists (it will do the same job with a database).
   ===================================================================== */

const USERS_KEY = "vf_users";      // list of accounts (localStorage)
const SESSION_KEY = "vf_session";  // email of who is logged in (this tab only)

// Accounts that already exist. Only hashes are written here, not passwords.
const SEED_USERS = [
    {
        name: "Sam Taylor",
        email: "sam.taylor@example.com",
        role: "volunteer",
        salt: "46be0f07c9cbc6d13f8f35777fedb584",
        hash: "0f26a40c5677ea02905640dc0c2883372f5d387d154e0d952725ef84839e0497",
        gender: "",
        dob: null,
        skills: "First aid, communication, cooking",
        photo: "",
        hasHistory: true
    },
    {
        name: "Priya Shah",
        email: "priya.shah@example.com",
        role: "volunteer",
        salt: "d7f2015e010ccb87273e995d2178ba9a",
        hash: "8f979739723e2d7562898590d98549ef2b485f774fb26abc1f6d7b5d8282eb81",
        gender: "",
        dob: null,
        skills: "Teaching, gardening, teamwork",
        photo: "",
        hasHistory: true
    },
    {
        name: "Jordan Lee",
        email: "jordan.lee@example.com",
        role: "volunteer",
        salt: "3e34fff8666c868165c3e805a82f2bd2",
        hash: "d81c0b020ba2691160b7b698c5f1932024aea7eca096a225af2fb29e08d95f9a",
        gender: "",
        dob: null,
        skills: "",
        photo: "",
        hasHistory: false
    },
    {
        name: "Maya Patel",
        email: "maya.patel@eastsidefood.example",
        role: "organisation",
        orgName: "Eastside Food Project",
        salt: "4fb8dec092a7c6a49c7b747bddf31af5",
        hash: "490a8ff7934fa497520a3816d80b62f4a42298ba964ac51ea252e5c5b8fadf09",
        gender: "",
        dob: null,
        skills: "",
        photo: "",
        hasHistory: false
    },
    {
        name: "Tom Reed",
        email: "tom.reed@quaysidecommunity.example",
        role: "organisation",
        orgName: "Quayside Community Group",
        salt: "797393785ba8a1aef41374991c8f96bf",
        hash: "c014d3a7b918e75aea4ff5fa21efe60e395f779f1a05d6341b5f5b689c23552f",
        gender: "",
        dob: null,
        skills: "",
        photo: "",
        hasHistory: false
    }
];

/* ---------- Storage helpers ---------- */

// Reads the list of accounts saved in this browser.
function loadUsers() {
    try {
        const list = JSON.parse(localStorage.getItem(USERS_KEY));
        return Array.isArray(list) ? list : [];
    } catch (e) {
        return [];
    }
}

// Saves the list of accounts. Returns false if the browser blocks storage.
function saveUsers(users) {
    try {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        return true;
    } catch (e) {
        return false;
    }
}

// Adds the three existing accounts if they are missing.
function ensureSeedUsers() {
    const users = loadUsers();
    let changed = false;
    SEED_USERS.forEach(function (seed) {
        if (!users.some(function (u) { return u.email === seed.email; })) {
            users.push(seed);
            changed = true;
        }
    });
    if (changed) { saveUsers(users); }
}

// Who is logged in (kept only for this browser tab).
function getSessionEmail() {
    try { return sessionStorage.getItem(SESSION_KEY); } catch (e) { return null; }
}

function setSession(email) {
    try { sessionStorage.setItem(SESSION_KEY, email); } catch (e) { /* blocked */ }
}

function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* nothing to clear */ }
}

// Finds the account of the logged-in person.
function currentUser() {
    const email = getSessionEmail();
    if (!email) { return null; }
    return loadUsers().find(function (u) { return u.email === email; }) || null;
}

/* ---------- Password hashing (PBKDF2 with a random salt) ---------- */

// Helpers that turn bytes into text and back, and make a random salt.
function bytesToHex(bytes) {
    return Array.prototype.map.call(bytes, function (b) {
        return b.toString(16).padStart(2, "0");
    }).join("");
}

function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
}

function randomHex(length) {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
}

// Turns a password and a salt into a hash (PBKDF2, 100,000 rounds).
async function hashPassword(password, saltHex) {
    const key = await crypto.subtle.importKey(
        "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: 100000, hash: "SHA-256" },
        key, 256);
    return bytesToHex(new Uint8Array(bits));
}

// Checks the browser can hash passwords (needs localhost or https).
function cryptoAvailable() {
    return !!(window.crypto && window.crypto.subtle);
}

const NO_CRYPTO_MESSAGE =
    "This browser can't protect passwords on this address. Open the site with Live Server (http://localhost).";

/* ---------- Profile picture: shrink to a small square before saving ---------- */

// Checks the chosen picture is a PNG or JPEG under 5 MB.
function pictureProblem(input) {
    const file = input && input.files && input.files[0];
    if (!file) { return ""; }
    if (!/^image\/(png|jpeg)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
        return "Choose a PNG or JPEG picture under 5 MB.";
    }
    return "";
}

// Shrinks the picture to a small square and returns it as text.
function readPicture(input) {
    return new Promise(function (resolve) {
        const file = input && input.files && input.files[0];
        if (!file) { resolve(""); return; }

        // If the picture cannot be read in time, sign up without it instead of hanging
        setTimeout(function () { resolve(""); }, 5000);

        const reader = new FileReader();
        reader.onerror = function () { resolve(""); };
        reader.onload = function () {
            const img = new Image();
            img.onerror = function () { resolve(""); };
            img.onload = function () {
                try {
                    const size = 160;
                    const canvas = document.createElement("canvas");
                    canvas.width = size;
                    canvas.height = size;
                    const side = Math.min(img.width, img.height);
                    canvas.getContext("2d").drawImage(
                        img,
                        (img.width - side) / 2, (img.height - side) / 2, side, side,
                        0, 0, size, size);
                    resolve(canvas.toDataURL("image/jpeg", 0.8));
                } catch (e) {
                    resolve("");
                }
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

/* ---------- Sign up and log in ---------- */

// Creates an account from the sign up form, then logs the person in.
async function localRegister(form) {
    const field = function (name) { return form.querySelector('[name="' + name + '"]'); };
    const emailField = field("email");
    const button = form.querySelector('[type="submit"]');

    if (!cryptoAvailable()) { showError(emailField, NO_CRYPTO_MESSAGE); return; }

    const photoField = field("photo");
    const photoProblem = pictureProblem(photoField);
    if (photoProblem) { showError(photoField, photoProblem); photoField.focus(); return; }

    button.disabled = true;
    try {
        ensureSeedUsers();
        const users = loadUsers();
        const email = emailField.value.trim().toLowerCase();

        if (users.some(function (u) { return u.email === email; })) {
            showError(emailField, "An account with this email already exists. Try logging in.");
            emailField.focus();
            return;
        }

        const role = form.dataset.role || "volunteer";
        const salt = randomHex(16);
        const gender = form.querySelector('input[name="gender"]:checked');

        const account = {
            name: field("name").value.trim(),
            email: email,
            role: role,
            salt: salt,
            hash: await hashPassword(field("password").value, salt),
            gender: gender ? gender.value : "",
            dob: field("dob_month")
                ? { month: field("dob_month").value, day: field("dob_day").value, year: field("dob_year").value }
                : null,
            skills: field("skills") ? field("skills").value.trim() : "",
            photo: await readPicture(photoField),
            hasHistory: false,
            createdAt: new Date().toISOString()
        };

        if (role === "organisation") {
            account.orgName = field("org_name").value.trim();
            account.regNumber = field("reg_number") ? field("reg_number").value.trim() : "";
            account.marketing = field("marketing") ? field("marketing").checked : false;
        }

        users.push(account);

        if (!saveUsers(users)) {
            showError(emailField, "Your account could not be saved in this browser (storage is full or blocked).");
            return;
        }

        setSession(email);
        // A brand new account has no history, so volunteers see the "no history" version
        window.location.href = role === "organisation" ? "org-dashboard.html" : "dashboard-empty.html";
    } finally {
        button.disabled = false;
    }
}

// The first page a person sees after logging in.
function homePageFor(user) {
    if (user.role === "organisation") { return "org-dashboard.html"; }
    return user.hasHistory ? "dashboard.html" : "dashboard-empty.html";
}

// Checks the email and password, then opens the right dashboard.
async function localLogin(form) {
    const emailField = form.querySelector('input[name="email"]');
    const passwordField = form.querySelector('input[name="password"]');
    const button = form.querySelector('[type="submit"]');

    if (!cryptoAvailable()) { showError(emailField, NO_CRYPTO_MESSAGE); return; }

    button.disabled = true;
    try {
        ensureSeedUsers();
        const email = emailField.value.trim().toLowerCase();
        const user = loadUsers().find(function (u) { return u.email === email; });

        // Hash even when the email is unknown, so both cases take the same time
        const hash = await hashPassword(passwordField.value, user ? user.salt : "00".repeat(16));

        if (user && hash === user.hash) {
            const accountRole = user.role || "volunteer";
            const pageRole = form.dataset.role || "volunteer";

            // A volunteer account can't use the organisation log in, and the other way round
            if (accountRole !== pageRole) {
                showError(passwordField, accountRole === "organisation"
                    ? "This is an organisation account. Use Organisation log in."
                    : "This is a volunteer account. Use the volunteer log in.");
                passwordField.focus();
                return;
            }

            setSession(user.email);
            window.location.href = homePageFor(user);
        } else {
            showError(passwordField, "Email or password is not right.");
            passwordField.focus();
        }
    } finally {
        button.disabled = false;
    }
}

/* ---------- Every page: protect, fill in the user, log out ---------- */

if (!BACKEND_READY) {
    ensureSeedUsers();
    const user = currentUser();

    // Pages marked data-protected need a logged-in user
    if (document.body.hasAttribute("data-protected") && !user) {
        window.location.replace("login.html");
    }

    // Pages made for one kind of account send the other kind to their own home page
    if (user && document.body.dataset.role && (user.role || "volunteer") !== document.body.dataset.role) {
        window.location.replace(homePageFor(user));
    }

    // Show the version of the page that matches the account (history or no history)
    if (user && document.body.dataset.history) {
        const pageHasHistory = document.body.dataset.history === "yes";
        if (Boolean(user.hasHistory) !== pageHasHistory) {
            window.location.replace(document.body.dataset.alt);
        }
    }

    if (user) {
        const first = user.name.split(" ")[0] || "there";
        const values = {
            firstName: first,
            orgName: user.orgName || first,
            email: user.email,
            skills: user.skills || "No skills added yet"
        };
        document.querySelectorAll("[data-user]").forEach(function (el) {
            const value = values[el.dataset.user];
            if (value) { el.textContent = value; }
        });

        document.querySelectorAll("[data-avatar]").forEach(function (el) {
            if (user.photo) {
                const img = document.createElement("img");
                img.src = user.photo;
                img.alt = "";
                el.textContent = "";
                el.appendChild(img);
            } else {
                const initialSource = user.role === "organisation" && user.orgName ? user.orgName : first;
                el.textContent = initialSource.charAt(0).toUpperCase();
            }
        });
    }

    document.querySelectorAll("[data-logout]").forEach(function (link) {
        link.addEventListener("click", clearSession);
    });
}