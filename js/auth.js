/* ==========================================
   MEDIAI - AUTHENTICATION (BACKEND SESSIONS)
   Signup / login / logout against the API.
   Sessions are stored in an httpOnly cookie,
   never in localStorage. Passwords are hashed
   on the server with scrypt.
========================================== */

/* Cache of the current user (memory only) */

let currentUser = null;

/* ==========================================
   1. LOW-LEVEL REQUEST HELPER
========================================== */

async function authRequest(method, url, body) {
    const options = {
        method,
        credentials: "same-origin",
        headers: {}
    };

    if (body !== undefined) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    let response;

    try {
        response = await fetch(url, options);
    } catch {
        throw new Error(
            "Unable to connect to the server. Please check your connection."
        );
    }

    const text = await response.text();

    let data = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        data = {};
    }

    if (!response.ok) {
        const error = new Error(
            data.error || `Request failed (${response.status})`
        );
        error.status = response.status;
        throw error;
    }

    return data;
}

/* ==========================================
   2. SESSION STATE
========================================== */

function getCurrentUser() {
    return currentUser;
}

function isLoggedIn() {
    return Boolean(currentUser);
}

async function checkSession() {
    try {
        const data = await authRequest("GET", "/api/auth/me");
        currentUser = data.user || null;
    } catch {
        currentUser = null;
    }
    return currentUser;
}

/* ==========================================
   3. SIGNUP
========================================== */

function validateSignupInput(
    name, email, phone, password, confirmPassword
) {
    name = String(name || "").trim();
    email = String(email || "").trim().toLowerCase();
    phone = String(phone || "").trim();

    if (!name || !email || !phone || !password || !confirmPassword) {
        return { ok: false, message: "Please fill in all fields." };
    }

    if (name.length < 2) {
        return { ok: false, message: "Name must contain at least 2 characters." };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, message: "Please enter a valid email address." };
    }

    if (!/^[0-9]{10}$/.test(phone)) {
        return { ok: false, message: "Please enter a valid 10-digit phone number." };
    }

    if (password.length < 8) {
        return { ok: false, message: "Password must be at least 8 characters." };
    }

    if (password !== confirmPassword) {
        return { ok: false, message: "Passwords do not match." };
    }

    return { ok: true };
}

async function signup(name, email, phone, password, confirmPassword) {
    const validation = validateSignupInput(
        name, email, phone, password, confirmPassword
    );

    if (!validation.ok) {
        return { success: false, message: validation.message };
    }

    try {
        const data = await authRequest("POST", "/api/auth/signup", {
            name: String(name).trim(),
            email: String(email).trim().toLowerCase(),
            phone: String(phone).trim(),
            password,
            confirmPassword
        });

        currentUser = data.user || null;

        return {
            success: true,
            message: data.message || "Account created successfully!"
        };

    } catch (error) {
        return { success: false, message: error.message };
    }
}

/* ==========================================
   4. LOGIN
========================================== */

async function login(email, password) {
    email = String(email || "").trim().toLowerCase();

    if (!email || !password) {
        return {
            success: false,
            message: "Please enter email and password."
        };
    }

    try {
        const data = await authRequest("POST", "/api/auth/login", {
            email,
            password
        });

        currentUser = data.user || null;

        return {
            success: true,
            message: data.message || "Login successful!"
        };

    } catch (error) {
        return { success: false, message: error.message };
    }
}

/* ==========================================
   5. LOGOUT
========================================== */

async function logout() {
    try {
        await authRequest("POST", "/api/auth/logout");
    } catch {
        /* ignore network errors on logout */
    }

    currentUser = null;
    window.location.href = "login.html";
}

/* ==========================================
   6. REDIRECT HELPERS
========================================== */

function redirectToLogin() {
    window.location.href = "login.html";
}

function redirectToDashboard() {
    window.location.href = "dashboard.html";
}

/* ==========================================
   7. FORM ERROR HANDLING
========================================== */

function showFormError(elementId, message) {
    const element = document.getElementById(elementId);

    if (!element) return;

    if (message) {
        element.textContent = message;
        element.style.display = "block";
    } else {
        element.textContent = "";
        element.style.display = "none";
    }
}

/* ==========================================
   8. PASSWORD VISIBILITY TOGGLE
========================================== */

function togglePassword(inputId, button) {
    const passwordInput = document.getElementById(inputId);
    const icon = button.querySelector("i");

    if (!passwordInput || !icon) return;

    const isHidden = passwordInput.type === "password";

    passwordInput.type = isHidden ? "text" : "password";

    icon.classList.toggle("fa-eye", !isHidden);
    icon.classList.toggle("fa-eye-slash", isHidden);

    button.setAttribute(
        "aria-label",
        isHidden ? "Hide password" : "Show password"
    );
}

/* ==========================================
   9. BUTTON LOADING STATE
========================================== */

function setButtonLoading(button, loading, label) {
    if (!button) return;

    if (loading) {
        button.dataset.originalText = button.innerHTML;
        button.disabled = true;
        button.textContent = label || "Please wait...";
    } else {
        button.disabled = false;
        if (button.dataset.originalText) {
            button.innerHTML = button.dataset.originalText;
        }
    }
}

/* ==========================================
   10. INITIALISATION
========================================== */

async function initAuth() {
    const authMode = document.body.dataset.auth;

    /* Protected pages: hide content until the session is verified */

    if (authMode === "required") {
        document.body.style.visibility = "hidden";
    }

    const user = await checkSession();

    if (authMode === "required" && !user) {
        redirectToLogin();
        return;
    }

    if (authMode === "guest" && user) {
        redirectToDashboard();
        return;
    }

    if (authMode === "required") {
        document.body.style.visibility = "";

        const userDisplay = document.getElementById("userDisplay");
        if (userDisplay) {
            userDisplay.textContent = (user.name || "User").split(" ")[0];
        }
    }

    /* Signal that the session state is resolved for shared scripts */

    window.__authReady = true;
    document.dispatchEvent(new Event("auth:ready"));

    /* LOGIN FORM */

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            showFormError("loginError", "");

            const submitButton = loginForm.querySelector(
                'button[type="submit"]'
            );

            const email = document.getElementById("loginEmail").value;
            const password = document.getElementById("loginPassword").value;

            setButtonLoading(submitButton, true, "Logging in...");

            const result = await login(email, password);

            setButtonLoading(submitButton, false);

            if (result.success) {
                window.location.href = "dashboard.html";
            } else {
                showFormError("loginError", result.message);
            }
        });
    }

    /* SIGNUP FORM */

    const signupForm = document.getElementById("signupForm");

    if (signupForm) {
        signupForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            showFormError("signupError", "");

            const submitButton = signupForm.querySelector(
                'button[type="submit"]'
            );

            const name = document.getElementById("signupName").value;
            const email = document.getElementById("signupEmail").value;
            const phone = document.getElementById("signupPhone").value;
            const password = document.getElementById("signupPassword").value;
            const confirmPassword =
                document.getElementById("signupConfirmPassword").value;

            setButtonLoading(submitButton, true, "Creating account...");

            const result = await signup(
                name, email, phone, password, confirmPassword
            );

            setButtonLoading(submitButton, false);

            if (result.success) {
                window.location.href = "dashboard.html";
            } else {
                showFormError("signupError", result.message);
            }
        });
    }

    /* LOGOUT BUTTON */

    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", (event) => {
            event.preventDefault();
            logout();
        });
    }
}

document.addEventListener("DOMContentLoaded", initAuth);
