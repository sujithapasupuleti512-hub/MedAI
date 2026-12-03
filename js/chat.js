
/* ==========================================
   MEDIAI - CHAT SYSTEM
   Conversation history is stored on the
   backend per authenticated user and served
   through /api/chat/history.
========================================== */

let chatMessages = [];


/* ==========================================
   1. LOAD CHAT HISTORY
========================================== */

async function loadChatHistory() {

    const chatBox = document.getElementById("chatBox");

    if (!chatBox) return;

    try {

        const data = await apiRequest("GET", "/api/chat/history");

        chatMessages = Array.isArray(data.messages)
            ? data.messages
            : [];

    } catch (error) {

        console.error("Chat history error:", error);

        chatMessages = [];
    }


    chatBox.innerHTML = "";

    // General health disclaimer

    const disclaimer = document.createElement("p");

    disclaimer.className = "disclaimer";

    disclaimer.textContent =
        "⚠️ General health information only — not a medical diagnosis. Consult a qualified healthcare professional for medical concerns.";

    chatBox.appendChild(disclaimer);


    // Default welcome message

    if (chatMessages.length === 0) {

        const welcome = document.createElement("div");

        welcome.className = "bot-message fade-in";

        welcome.textContent =
            "👋 Hello! I'm MediAI, your AI health assistant. How can I help you today?";

        chatBox.appendChild(welcome);

        return;
    }


    // Restore previous messages

    chatMessages.forEach((msg) => {

        if (
            !msg ||
            !["user", "bot"].includes(msg.role) ||
            typeof msg.text !== "string"
        ) {
            return;
        }

        appendMessage(msg.role, msg.text, false);
    });

    chatBox.scrollTop = chatBox.scrollHeight;
}


/* ==========================================
   2. APPEND MESSAGE
========================================== */

function appendMessage(role, text, animate = true) {

    const chatBox = document.getElementById("chatBox");

    if (!chatBox) return;

    const messageElement = document.createElement("div");

    const animClass = animate ? " fade-in" : "";


    if (role === "user") {

        messageElement.className =
            `user-message${animClass}`;

        const messageText = document.createElement("span");

        messageText.textContent = String(text);

        messageElement.appendChild(messageText);

    } else {

        messageElement.className =
            `bot-message${animClass}`;

        // Uses existing formatter from api.js

        messageElement.innerHTML =
            formatAIResponse(String(text));
    }


    chatBox.appendChild(messageElement);

    chatBox.scrollTop = chatBox.scrollHeight;
}


/* ==========================================
   3. SHOW TYPING INDICATOR
========================================== */

function showTypingIndicator() {

    const chatBox = document.getElementById("chatBox");

    if (!chatBox) return;

    removeTypingIndicator();

    const indicator = document.createElement("div");

    indicator.className =
        "bot-message typing-indicator fade-in";

    indicator.id = "typingIndicator";

    for (let i = 0; i < 3; i++) {

        const dot = document.createElement("span");

        indicator.appendChild(dot);
    }

    chatBox.appendChild(indicator);

    chatBox.scrollTop = chatBox.scrollHeight;
}


/* ==========================================
   4. REMOVE TYPING INDICATOR
========================================== */

function removeTypingIndicator() {

    const indicator =
        document.getElementById("typingIndicator");

    if (indicator) {

        indicator.remove();
    }
}


/* ==========================================
   5. SEND MESSAGE
========================================== */

async function sendMessage() {

    const input =
        document.getElementById("userInput");

    const sendBtn =
        document.getElementById("sendBtn");

    const chatBox =
        document.getElementById("chatBox");


    if (!input || !sendBtn || !chatBox) return;


    // Prevent duplicate requests

    if (sendBtn.disabled) return;


    const message = input.value.trim();


    // Validate empty message

    if (!message) return;


    // Display user message

    appendMessage("user", message);


    // Clear input

    input.value = "";


    // Disable send button

    sendBtn.disabled = true;

    showTypingIndicator();


    try {

        // Request AI response (persisted server-side)

        const reply = await askAI(message, "chat");


        removeTypingIndicator();


        // Display bot response

        appendMessage("bot", reply);


    } catch (error) {

        removeTypingIndicator();

        console.error("Chat error:", error);


        const errorMessage =
            `Sorry, I couldn't respond: ${error.message}`;

        appendMessage("bot", errorMessage);


    } finally {

        // Re-enable send button

        sendBtn.disabled = false;

        input.focus();

        chatBox.scrollTop = chatBox.scrollHeight;
    }
}


/* ==========================================
   6. CLEAR CHAT
========================================== */

async function clearChat() {

    const confirmed = confirm(
        "Are you sure you want to clear this conversation?"
    );

    if (!confirmed) return;


    try {

        await apiRequest("DELETE", "/api/chat/history");

        await loadChatHistory();

    } catch (error) {

        console.error("Unable to clear chat:", error);

        alert(error.message || "Unable to clear chat. Please try again.");
    }
}


/* ==========================================
   7. INITIALIZE CHAT
========================================== */

async function initChat() {

    // Load previous chat messages

    await loadChatHistory();


    // Chat form submit

    const form = document.getElementById("chatForm");

    if (form) {

        form.addEventListener("submit", (event) => {

            event.preventDefault();

            sendMessage();
        });
    }


    // Clear chat button

    const clearBtn =
        document.getElementById("clearChatBtn");

    if (clearBtn) {

        clearBtn.addEventListener("click", clearChat);
    }
}


if (window.__authReady) {

    initChat();

} else {

    document.addEventListener("auth:ready", initChat, {
        once: true
    });
}
