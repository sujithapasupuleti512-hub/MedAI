/* ==========================================
   MEDIAI - VISUAL AI ROUTES
   Synthetic sample workflow, visual question
   answering, answer verification, ground truth
   and model evaluation.
========================================== */

const express = require("express");
const { db } = require("../db");
const { requireAuth, rateLimit, cleanString } = require("../security");
const ai = require("../ai");

const router = express.Router();

router.use(requireAuth);

const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20
});

/* Similarity threshold for an accepted match */

const MATCH_THRESHOLD = 0.8;

/* ==========================================
   ANSWER NORMALISATION & SCORING
========================================== */

function normalize(text) {
    return String(text || "")
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function tokenize(text) {
    const normalized = normalize(text);
    return normalized ? normalized.split(" ") : [];
}

/* Dice coefficient over token sets (0..1) */

function similarityScore(a, b) {
    const tokensA = tokenize(a);
    const tokensB = tokenize(b);

    if (tokensA.length === 0 && tokensB.length === 0) return 1;
    if (tokensA.length === 0 || tokensB.length === 0) return 0;

    const setA = new Set(tokensA);
    const setB = new Set(tokensB);

    let intersection = 0;
    for (const token of setA) {
        if (setB.has(token)) intersection += 1;
    }

    return (2 * intersection) / (setA.size + setB.size);
}

function verifyPair(aiAnswer, referenceAnswer) {
    const exact =
        normalize(aiAnswer) === normalize(referenceAnswer) &&
        normalize(aiAnswer) !== "";

    const similarity = similarityScore(aiAnswer, referenceAnswer);
    const isMatch = exact || similarity >= MATCH_THRESHOLD;

    return {
        isMatch,
        similarity: Number(similarity.toFixed(4)),
        score: Number(similarity.toFixed(4))
    };
}

/* ==========================================
   SYNTHETIC SAMPLES
========================================== */

router.get("/samples", (req, res) => {
    const samples = db.prepare(
        `SELECT id, name, code, category, created_at
         FROM visual_samples WHERE user_id = ? ORDER BY id DESC`
    ).all(req.user.id);

    return res.status(200).json({ success: true, samples });
});

router.post("/samples", (req, res) => {
    const body = req.body || {};
    const name = cleanString(body.name);
    const code = cleanString(body.code);
    const category = cleanString(body.category);

    if (!name || !code || !category) {
        return res.status(400).json({
            success: false,
            error: "Sample name, code and category are required."
        });
    }

    if (name.length > 100 || code.length > 50 || category.length > 50) {
        return res.status(400).json({
            success: false,
            error: "One or more fields are too long."
        });
    }

    const result = db.prepare(
        `INSERT INTO visual_samples (user_id, name, code, category)
         VALUES (?, ?, ?, ?)`
    ).run(req.user.id, name, code, category);

    const sample = db.prepare(
        "SELECT * FROM visual_samples WHERE id = ?"
    ).get(result.lastInsertRowid);

    return res.status(201).json({ success: true, sample });
});

router.delete("/samples/:id", (req, res) => {
    const id = Number(req.params.id);

    const result = db.prepare(
        "DELETE FROM visual_samples WHERE id = ? AND user_id = ?"
    ).run(id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Sample not found."
        });
    }

    return res.status(200).json({ success: true });
});

/* ==========================================
   VISUAL QUESTION ANSWERING
========================================== */

router.post("/vqa", aiLimiter, async (req, res, next) => {
    try {
        const body = req.body || {};
        const image = body.image;
        const question = cleanString(body.question);

        if (!image || typeof image !== "string") {
            return res.status(400).json({
                success: false,
                error: "Please upload an image."
            });
        }

        if (!question) {
            return res.status(400).json({
                success: false,
                error: "Please enter a question."
            });
        }

        if (question.length > 1000) {
            return res.status(400).json({
                success: false,
                error: "Question is too long."
            });
        }

        if (!ai.parseImageDataUrl(image)) {
            return res.status(400).json({
                success: false,
                error: "Unsupported image format."
            });
        }

        const answer = await ai.answerVisualQuestion({
            imageDataUrl: image,
            question
        });

        return res.status(200).json({ success: true, answer });

    } catch (error) {
        next(error);
    }
});

/* ==========================================
   ANSWER VERIFICATION
========================================== */

router.post("/verify", (req, res) => {
    const body = req.body || {};
    const aiAnswer = cleanString(body.aiAnswer);
    const referenceAnswer = cleanString(body.referenceAnswer);

    if (!aiAnswer || !referenceAnswer) {
        return res.status(400).json({
            success: false,
            error: "Please enter both the AI answer and the reference answer."
        });
    }

    const result = verifyPair(aiAnswer, referenceAnswer);

    return res.status(200).json({
        success: true,
        ...result,
        threshold: MATCH_THRESHOLD
    });
});

/* ==========================================
   GROUND TRUTH
========================================== */

router.get("/ground-truth", (req, res) => {
    const items = db.prepare(
        `SELECT id, question, reference_answer, created_at
         FROM ground_truth WHERE user_id = ? ORDER BY id DESC`
    ).all(req.user.id);

    return res.status(200).json({ success: true, items });
});

router.post("/ground-truth", (req, res) => {
    const body = req.body || {};
    const question = cleanString(body.question);
    const referenceAnswer = cleanString(body.referenceAnswer);

    if (!question || !referenceAnswer) {
        return res.status(400).json({
            success: false,
            error: "Question and reference answer are required."
        });
    }

    if (question.length > 1000 || referenceAnswer.length > 2000) {
        return res.status(400).json({
            success: false,
            error: "Input is too long."
        });
    }

    const result = db.prepare(
        `INSERT INTO ground_truth (user_id, question, reference_answer)
         VALUES (?, ?, ?)`
    ).run(req.user.id, question, referenceAnswer);

    const item = db.prepare(
        "SELECT * FROM ground_truth WHERE id = ?"
    ).get(result.lastInsertRowid);

    return res.status(201).json({ success: true, item });
});

router.delete("/ground-truth/:id", (req, res) => {
    const id = Number(req.params.id);

    const result = db.prepare(
        "DELETE FROM ground_truth WHERE id = ? AND user_id = ?"
    ).run(id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Ground truth entry not found."
        });
    }

    return res.status(200).json({ success: true });
});

/* ==========================================
   MODEL EVALUATION
========================================== */

function buildMetrics(rows) {
    const total = rows.length;

    if (total === 0) {
        return {
            total: 0,
            matches: 0,
            accuracy: 0,
            averageSimilarity: 0,
            consistency: 0
        };
    }

    const matches = rows.filter((row) => row.is_match).length;
    const similarities = rows.map((row) => row.similarity);
    const average = similarities.reduce((a, b) => a + b, 0) / total;
    const consistent = similarities.filter(
        (value) => value >= MATCH_THRESHOLD
    ).length;

    return {
        total,
        matches,
        accuracy: Number((matches / total).toFixed(4)),
        averageSimilarity: Number(average.toFixed(4)),
        consistency: Number((consistent / total).toFixed(4))
    };
}

router.get("/evaluations", (req, res) => {
    const rows = db.prepare(
        `SELECT id, question, ai_answer, reference_answer,
                is_match, similarity, created_at
         FROM evaluations WHERE user_id = ? ORDER BY id DESC`
    ).all(req.user.id);

    const items = rows.map((row) => ({
        ...row,
        is_match: Boolean(row.is_match)
    }));

    return res.status(200).json({
        success: true,
        items,
        metrics: buildMetrics(items)
    });
});

/* Evaluate an AI answer against a reference answer and store it */

router.post("/evaluations", (req, res) => {
    const body = req.body || {};
    const question = cleanString(body.question);
    const aiAnswer = cleanString(body.aiAnswer);
    const referenceAnswer = cleanString(body.referenceAnswer);

    if (!question || !aiAnswer || !referenceAnswer) {
        return res.status(400).json({
            success: false,
            error: "Question, AI answer and reference answer are required."
        });
    }

    const result = verifyPair(aiAnswer, referenceAnswer);

    db.prepare(
        `INSERT INTO evaluations
         (user_id, question, ai_answer, reference_answer, is_match, similarity)
         VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
        req.user.id,
        question,
        aiAnswer,
        referenceAnswer,
        result.isMatch ? 1 : 0,
        result.similarity
    );

    return res.status(201).json({
        success: true,
        result: {
            question,
            aiAnswer,
            referenceAnswer,
            ...result
        }
    });
});

/* Run VQA and immediately evaluate against a reference answer */

router.post("/vqa-evaluate", aiLimiter, async (req, res, next) => {
    try {
        const body = req.body || {};
        const image = body.image;
        const question = cleanString(body.question);
        const referenceAnswer = cleanString(body.referenceAnswer);

        if (!image || !question || !referenceAnswer) {
            return res.status(400).json({
                success: false,
                error: "Image, question and reference answer are required."
            });
        }

        if (!ai.parseImageDataUrl(image)) {
            return res.status(400).json({
                success: false,
                error: "Unsupported image format."
            });
        }

        const answer = await ai.answerVisualQuestion({
            imageDataUrl: image,
            question
        });

        const result = verifyPair(answer, referenceAnswer);

        db.prepare(
            `INSERT INTO evaluations
             (user_id, question, ai_answer, reference_answer, is_match, similarity)
             VALUES (?, ?, ?, ?, ?, ?)`
        ).run(
            req.user.id,
            question,
            answer,
            referenceAnswer,
            result.isMatch ? 1 : 0,
            result.similarity
        );

        return res.status(200).json({
            success: true,
            question,
            answer,
            referenceAnswer,
            ...result
        });

    } catch (error) {
        next(error);
    }
});

module.exports = { router };
