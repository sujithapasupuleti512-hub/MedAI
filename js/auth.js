const AUTH_SESSION_KEY = "mediai_session";
const USERS_KEY = "mediai_users";

function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {
        return [];
    }
}

function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getSession() {
    return localStorage.getItem(AUTH_SESSION_KEY);
}

function setSession(email) {
    localStorage.setItem(AUTH_SESSION_KEY, email);
}

function clearSession() {
    localStorage.removeItem(AUTH_SESSION_KEY);
}

function isLoggedIn() {
    const email = getSession();
    if (!email) return false;
    return getUsers().some((user) => user.email === email);
}

function getCurrentUser() {
    const email = getSession();
    if (!email) return null;
    return getUsers().find((user) => user.email === email) || null;
}

function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = "login.html";
        return false;
    }
    return true;
}

function redirectIfLoggedIn() {
    if (isLoggedIn()) {
        window.location.href = "dashboard.html";
        return true;
    }
    return false;
}

function signup(name, email, phone, password, confirmPassword) {
    name = name.trim();
    email = email.trim().toLowerCase();
    phone = phone.trim();

    if (!name || !email || !phone || !password || !confirmPassword) {
        return { success: false, message: "Please fill in all fields." };
    }

    if (password.length < 6) {
        return { success: false, message: "Password must be at least 6 characters." };
    }

    if (password !== confirmPassword) {
        return { success: false, message: "Passwords do not match." };
    }

    const users = getUsers();
    if (users.some((user) => user.email === email)) {
        return { success: false, message: "An account with this email already exists." };
    }

    users.push({ name, email, phone, password });
    saveUsers(users);

    localStorage.setItem("name", name);
    localStorage.setItem("email", email);
    localStorage.setItem("phone", phone);

    return { success: true, message: "Account created successfully!" };
}

function login(email, password) {
    email = email.trim().toLowerCase();
    password = password.trim();

    if (!email || !password) {
        return { success: false, message: "Please enter email and password." };
    }

    const user = getUsers().find(
        (u) => u.email === email && u.password === password
    );

    if (!user) {
        return { success: false, message: "Invalid email or password." };
    }

    setSession(user.email);
    localStorage.setItem("name", user.name);
    localStorage.setItem("email", user.email);
    localStorage.setItem("phone", user.phone);

    return { success: true, message: "Login successful!" };
}

function logout() {
    clearSession();
    window.location.href = "login.html";
}

function showFormError(elementId, message) {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (message) {
        el.textContent = message;
        el.style.display = "block";
    } else {
        el.textContent = "";
        el.style.display = "none";
    }
}

function initAuth() {
    const authMode = document.body.dataset.auth;

    if (authMode === "required" && !requireAuth()) return;
    if (authMode === "guest" && redirectIfLoggedIn()) return;

    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        loginForm.addEventListener("submit", function (e) {
            e.preventDefault();
            showFormError("loginError", "");
            const result = login(
                document.getElementById("loginEmail").value,
                document.getElementById("loginPassword").value
            );
            if (result.success) {
                window.location.href = "dashboard.html";
            } else {
                showFormError("loginError", result.message);
            }
        });
    }

    const signupForm = document.getElementById("signupForm");
    if (signupForm) {
        signupForm.addEventListener("submit", function (e) {
            e.preventDefault();
            showFormError("signupError", "");
            const result = signup(
                document.getElementById("signupName").value,
                document.getElementById("signupEmail").value,
                document.getElementById("signupPhone").value,
                document.getElementById("signupPassword").value,
                document.getElementById("signupConfirmPassword").value
            );
            if (result.success) {
                alert(result.message);
                window.location.href = "login.html";
            } else {
                showFormError("signupError", result.message);
            }
        });
    }

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function (e) {
            e.preventDefault();
            logout();
        });
    }

    const userDisplay = document.getElementById("userDisplay");
    if (userDisplay) {
        const user = getCurrentUser();
        const name = user?.name || localStorage.getItem("name") || "User";
        userDisplay.textContent = name.split(" ")[0];
    }
}

document.addEventListener("DOMContentLoaded", initAuth);
