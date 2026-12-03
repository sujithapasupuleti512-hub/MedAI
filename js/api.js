/* ==========================================
   MEDIAI - SHARED API CLIENT
   Used by all feature pages to talk to the
   backend REST API with the session cookie.
========================================== */

/* ==========================================
   1. GENERIC REQUEST HELPER
========================================== */

async function apiRequest(method, url, body) {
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

    // Session expired / not authenticated
    if (response.status === 401) {
        window.location.href = "login.html";
        throw new Error("Your session has expired. Please log in again.");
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
   2. AI CHAT
========================================== */

async function askAI(message, type = "chat") {
    if (typeof message !== "string" || !message.trim()) {
        throw new Error("Please enter a message.");
    }

    const data = await apiRequest("POST", "/api/chat", {
        message: message.trim(),
        type
    });

    if (!data.reply || typeof data.reply !== "string") {
        throw new Error("AI response is empty or invalid.");
    }

    return data.reply;
}

/* ==========================================
   3. HTML ESCAPE & FORMATTERS
========================================== */

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text ?? "");
    return div.innerHTML;
}

function formatAIResponse(text) {
    if (typeof text !== "string") return "";

    return escapeHtml(text)
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
}
