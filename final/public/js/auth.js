// Log in and sign up forms (volunteers and organisations).
// The checks here are only for quick feedback; the server checks everything again.
import { api } from "./api.js";
import { initPage, homeFor } from "./layout.js";
import { el, $, $$, clearErrors, showFieldErrors, safeNext, pictureProblem, shrinkPicture } from "./dom.js";

const user = await initPage();
if (user) {                      // already logged in: go to your own page
    location.replace(homeFor(user));
    await new Promise(() => {});
}

const next = safeNext(new URLSearchParams(location.search).get("next"));
if (next) {
    $$("[data-keep-next]").forEach(a => { a.href += "?next=" + encodeURIComponent(next); });
}

/* ---------- Show / hide password ---------- */

$$("[data-password]").forEach(field => {
    const input = $("input", field);
    const label = $("label", field);
    const head = el("div", { class: "field-head" });
    label.before(head);
    head.append(label);
    const button = el("button", { type: "button", class: "toggle-password", "aria-pressed": "false", "aria-controls": input.id, "aria-label": "Show password" }, "Show");
    button.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        button.textContent = show ? "Hide" : "Show";
        button.setAttribute("aria-pressed", String(show));
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
    head.append(button);
});

/* ---------- Date of birth drop-downs ---------- */

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fill = (select, items) => {
    select.append(el("option", { value: "" }, "Select"), ...items.map(([value, text]) => el("option", { value }, String(text))));
};
const thisYear = new Date().getFullYear();
$$('select[data-dob="month"]').forEach(s => fill(s, months.map((m, i) => [i + 1, m])));
$$('select[data-dob="day"]').forEach(s => fill(s, Array.from({ length: 31 }, (_, i) => [i + 1, i + 1])));
$$('select[data-dob="year"]').forEach(s => fill(s, Array.from({ length: 101 }, (_, i) => [thisYear - i, thisYear - i])));

/* ---------- CAPTCHA (organisation sign-up) ---------- */

let captchaToken = "";
async function loadCaptcha() {
    const question = $("#captcha-q");
    if (!question) { return; }
    try {
        const data = await api("/captcha");
        captchaToken = data.token;
        question.textContent = data.question;
        $("#captcha-answer").value = "";
    } catch (e) { question.textContent = "Could not load the question. Refresh the page."; }
}
loadCaptcha();

/* ---------- Checks ---------- */

function passwordProblem(p) {
    if (p.length < 8) { return "Use at least 8 characters."; }
    if (!/[A-Za-z]/.test(p)) { return "Add at least one letter."; }
    if (!/[0-9]/.test(p)) { return "Add at least one number."; }
    if (!/[^A-Za-z0-9]/.test(p)) { return "Add at least one symbol, for example @, # or *."; }
    return "";
}

function checkForm(form, isRegister, role) {
    const errors = {};
    const val = name => ($('[name="' + name + '"]', form) || { value: "" }).value.trim();
    if (!val("email")) { errors.email = "Fill in your email."; }
    else if (!$('[name="email"]', form).validity.valid) { errors.email = "Enter a valid email address, like name@example.com."; }
    const password = ($('[name="password"]', form) || { value: "" }).value;
    if (!password) { errors.password = "Fill in your password."; }

    if (isRegister) {
        if (!val("name")) { errors.name = "Fill in your name."; }
        const problem = password && passwordProblem(password);
        if (problem) { errors.password = problem; }
        const again = $('[name="confirmPassword"]', form).value;
        if (!again) { errors.confirmPassword = "Enter your password again."; }
        else if (again !== password) { errors.confirmPassword = "The passwords do not match."; }
        if (role === "volunteer") {
            if (!val("dobMonth") || !val("dobDay") || !val("dobYear")) { errors.dob = "Choose your month, date and year of birth."; }
        } else {
            if (!val("orgName")) { errors.orgName = "Fill in your organisation or group."; }
            if (!val("captcha")) { errors.captcha = "Answer the quick question."; }
        }
        if (!$('[name="terms"]', form).checked) { errors.terms = "Tick this box to continue."; }
        const photo = $('[name="photo"]', form).files[0];
        if (pictureProblem(photo)) { errors.photo = pictureProblem(photo); }
    }
    return errors;
}

$$("form[data-form]").forEach(form => {
    const isRegister = form.dataset.form === "register";
    const role = form.dataset.role;

    form.addEventListener("submit", async event => {
        event.preventDefault();
        clearErrors(form);
        const errors = checkForm(form, isRegister, role);
        if (Object.keys(errors).length) { showFieldErrors(form, errors); return; }

        const submit = $('[type="submit"]', form);
        submit.disabled = true;
        const value = name => ($('[name="' + name + '"]', form) || { value: "" }).value.trim();
        try {
            let body;
            if (isRegister) {
                const file = $('[name="photo"]', form).files[0];
                body = {
                    role, name: value("name"), email: value("email"),
                    password: $('[name="password"]', form).value, confirmPassword: $('[name="confirmPassword"]', form).value,
                    terms: $('[name="terms"]', form).checked,
                    photo: file ? await shrinkPicture(file, { max: 160, square: true }) : ""
                };
                if (role === "volunteer") {
                    body.dob = { month: value("dobMonth"), day: value("dobDay"), year: value("dobYear") };
                    body.skills = value("skills");
                } else {
                    body.orgName = value("orgName");
                    body.regNumber = value("regNumber");
                    body.marketing = $('[name="marketing"]', form).checked;
                    body.captchaToken = captchaToken;
                    body.captchaAnswer = value("captcha");
                }
            } else {
                body = { role, email: value("email"), password: $('[name="password"]', form).value };
            }
            const data = await api(isRegister ? "/auth/register" : "/auth/login", { method: "POST", body });
            location.href = next || homeFor(data.user);
        } catch (e) {
            showFieldErrors(form, e.fields || {}, e.fields ? "" : e.message);
            if (e.fields && e.fields.newCaptcha) { loadCaptcha(); }
        } finally {
            submit.disabled = false;
        }
    });
});
