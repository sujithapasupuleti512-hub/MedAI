const CHAT_HISTORY_KEY = "mediai_chat_history";

function loadChatHistory() {
    const chatBox = document.getElementById("chatBox");
    if (!chatBox) return;

    const history = JSON.parse(sessionStorage.getItem(CHAT_HISTORY_KEY) || "[]");
    if (history.length === 0) {
        chatBox.innerHTML = `
        <div class="bot-message fade-in">
            👋 Hello! I'm MediAI, your AI health assistant. How can I help you today?
        </div>
        <p class="disclaimer">⚠️ I provide general health information only — not medical diagnoses. Always consult a doctor for serious concerns.</p>`;
        return;
    }

    chatBox.innerHTML = `<p class="disclaimer">⚠️ General health information only — not a medical diagnosis.</p>`;
    history.forEach((msg) => {
        appendMessage(msg.role, msg.text, false);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
}

function saveChatHistory(role, text) {
    const history = JSON.parse(sessionStorage.getItem(CHAT_HISTORY_KEY) || "[]");
    history.push({ role, text });
    sessionStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(history));
}

function appendMessage(role, text, animate = true) {
    const chatBox = document.getElementById("chatBox");
    const animClass = animate ? " fade-in" : "";

    if (role === "user") {
        chatBox.innerHTML += `
        <div class="user-message${animClass}">
            <span>${escapeHtml(text)}</span>
        </div>`;
    } else {
        chatBox.innerHTML += `
        <div class="bot-message${animClass}">
            ${formatAIResponse(text)}
        </div>`;
    }
}

function showTypingIndicator() {
    const chatBox = document.getElementById("chatBox");
    chatBox.innerHTML += `
    <div class="bot-message typing-indicator fade-in" id="typingIndicator">
        <span></span><span></span><span></span>
    </div>`;
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById("typingIndicator");
    if (indicator) indicator.remove();
}

async function sendMessage() {
    const input = document.getElementById("userInput");
    const sendBtn = document.getElementById("sendBtn");
    const message = input.value.trim();
    if (!message) return;

    appendMessage("user", message);
    saveChatHistory("user", message);
    input.value = "";
    sendBtn.disabled = true;
    showTypingIndicator();

    try {
        const reply = await askAI(message, "chat");
        removeTypingIndicator();
        appendMessage("bot", reply);
        saveChatHistory("bot", reply);
    } catch (error) {
        removeTypingIndicator();
        appendMessage("bot", `Sorry, I couldn't respond: ${error.message}`);
    }

    sendBtn.disabled = false;
    input.focus();
    document.getElementById("chatBox").scrollTop = document.getElementById("chatBox").scrollHeight;
}

function clearChat() {
    sessionStorage.removeItem(CHAT_HISTORY_KEY);
    loadChatHistory();
}

document.addEventListener("DOMContentLoaded", () => {
    loadChatHistory();

    const input = document.getElementById("userInput");
    if (input) {
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
    }

    const clearBtn = document.getElementById("clearChatBtn");
    if (clearBtn) {
        clearBtn.addEventListener("click", clearChat);
    }
});
