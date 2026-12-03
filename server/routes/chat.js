/* ==========================================
   MEDIAI - AI CHAT & SYMPTOM ROUTES
========================================== */

const express = require("express");
const { db } = require("../db");
const { requireAuth, rateLimit, cleanString } = require("../security");
const ai = require("../ai");

const router = express.Router();

router.use(requireAuth);

/* Limit AI usage per user/IP */

const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20
});

const ALLOWED_TYPES = ["chat", "symptoms"];

/* ==========================================
   CHAT
========================================== */

router.post("/chat", aiLimiter, async (req, res, next) => {
    try {
        const body = req.body || {};
        const message = cleanString(body.message);
        const type = cleanString(body.type) || "chat";

        if (!message) {
            return res.status(400).json({
                success: false,
                error: "Please enter a valid message."
            });
        }

        if (message.length > 5000) {
            return res.status(400).json({
                success: false,
                error: "Message is too long. Maximum 5000 characters."
            });
        }

        if (!ALLOWED_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                error: "Invalid request type."
            });
        }

        const reply = await ai.generateText({
            system: ai.SYSTEM_PROMPTS[type],
            prompt: message
        });

        // Persist conversation for the authenticated user
        const insert = db.prepare(
            `INSERT INTO chat_messages (user_id, role, text)
             VALUES (?, ?, ?)`
        );
        insert.run(req.user.id, "user", message);
        insert.run(req.user.id, "bot", reply);

        return res.status(200).json({ success: true, reply });

    } catch (error) {
        next(error);
    }
});

/* ==========================================
   CHAT HISTORY
========================================== */

router.get("/chat/history", (req, res) => {
    const messages = db.prepare(
        `SELECT role, text, created_at FROM chat_messages
         WHERE user_id = ?
         ORDER BY id DESC LIMIT 100`
    ).all(req.user.id);

    messages.reverse();

    return res.status(200).json({ success: true, messages });
});

router.delete("/chat/history", (req, res) => {
    db.prepare(
        "DELETE FROM chat_messages WHERE user_id = ?"
    ).run(req.user.id);

    return res.status(200).json({ success: true });
});

/* ==========================================
   SYMPTOM ANALYSIS
========================================== */

router.post("/symptoms", aiLimiter, async (req, res, next) => {
    try {
        const body = req.body || {};

        const symptoms = cleanString(body.symptoms);
        const duration = cleanString(body.duration);
        const severity = Number(body.severity);
        const age = Number(body.age);

        if (!symptoms || !duration || !body.age) {
            return res.status(400).json({
                success: false,
                error: "Please fill in symptoms, duration, and age."
            });
        }

        if (!Number.isInteger(age) || age < 1 || age > 120) {
            return res.status(400).json({
                success: false,
                error: "Please enter a valid age."
            });
        }

        if (!Number.isInteger(severity) || severity < 1 || severity > 10) {
            return res.status(400).json({
                success: false,
                error: "Please select a severity between 1 and 10."
            });
        }

        if (symptoms.length > 1000 || duration.length > 200) {
            return res.status(400).json({
                success: false,
                error: "Please keep your answers within the allowed length."
            });
        }

        const prompt = `
The user has provided the following information:

Age: ${age}
Symptoms: ${symptoms}
Duration: ${duration}
User-reported severity: ${severity}/10

Provide general health information following your instructions.
`;

        const reply = await ai.generateText({
            system: ai.SYSTEM_PROMPTS.symptoms,
            prompt,
            temperature: 0.3,
            maxOutputTokens: 1024
        });

        return res.status(200).json({ success: true, reply });

    } catch (error) {
        next(error);
    }
});

module.exports = { router };
