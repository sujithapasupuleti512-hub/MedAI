require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8080;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..")));

const SYSTEM_PROMPTS = {
    chat: `You are MediAI, a helpful and empathetic AI medical assistant. Provide clear, accurate general health information. Always remind users that your advice is not a substitute for professional medical diagnosis or treatment. Keep responses concise, well-structured, and easy to understand. If symptoms sound serious or urgent, strongly recommend seeing a doctor immediately.`,

    symptoms: `You are MediAI, an AI symptom analysis assistant. Analyze the provided symptoms and give a structured response with:
1. Possible general explanations (not diagnoses)
2. Recommended next steps
3. When to seek immediate medical care
4. Self-care suggestions if appropriate
Always include a clear disclaimer that this is NOT a medical diagnosis and the user should consult a healthcare professional. Be empathetic and cautious.`
};

async function callGemini(message, type = "chat") {
    if (!GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is not configured. Add it to your .env file.");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            system_instruction: {
                parts: [{ text: SYSTEM_PROMPTS[type] || SYSTEM_PROMPTS.chat }]
            },
            contents: [{
                parts: [{ text: message }]
            }],
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 1024
            }
        })
    });

    const data = await response.json();

    if (!response.ok) {
        const errMsg = data?.error?.message || `Gemini API error (${response.status})`;
        throw new Error(errMsg);
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
        throw new Error("No response received from Gemini API.");
    }

    return text;
}

app.post("/api/chat", async (req, res) => {
    try {
        const { message, type } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({ error: "Message is required." });
        }

        const reply = await callGemini(message.trim(), type || "chat");
        res.json({ reply });
    } catch (error) {
        console.error("Chat API error:", error.message);
        res.status(500).json({ error: error.message });
    }
});

app.get("/api/health", (_req, res) => {
    res.json({
        status: "ok",
        geminiConfigured: !!GEMINI_API_KEY
    });
});

app.listen(PORT, () => {
    console.log(`MediAI server running at http://localhost:${PORT}`);
    if (!GEMINI_API_KEY) {
        console.warn("Warning: GEMINI_API_KEY not set. AI features will not work.");
    }
});
