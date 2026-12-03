/* ==========================================
   MEDIAI - AUTHENTICATION ROUTES
========================================== */

const express = require("express");
const { db } = require("../db");
const {
    hashPassword,
    verifyPassword,
    createSession,
    destroySession,
    setSessionCookie,
    clearSessionCookie,
    requireAuth,
    getTokenFromRequest,
    EMAIL_PATTERN,
    PHONE_PATTERN,
    cleanString,
    rateLimit
} = require("../security");

const router = express.Router();

/* Limit brute-force attempts on credential endpoints */

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30
});

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        height: user.height || "",
        weight: user.weight || ""
    };
}

/* ==========================================
   SIGN UP
========================================== */

router.post("/signup", authLimiter, (req, res) => {
    const body = req.body || {};

    const name = cleanString(body.name);
    const email = cleanString(body.email).toLowerCase();
    const phone = cleanString(body.phone);
    const password = typeof body.password === "string"
        ? body.password
        : "";
    const confirmPassword = typeof body.confirmPassword === "string"
        ? body.confirmPassword
        : "";

    if (!name || !email || !phone || !password || !confirmPassword) {
        return res.status(400).json({
            success: false,
            error: "Please fill in all fields."
        });
    }

    if (name.length < 2 || name.length > 80) {
        return res.status(400).json({
            success: false,
            error: "Name must be between 2 and 80 characters."
        });
    }

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid email address."
        });
    }

    if (!PHONE_PATTERN.test(phone)) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid 10-digit phone number."
        });
    }

    if (password.length < 8 || password.length > 200) {
        return res.status(400).json({
            success: false,
            error: "Password must be between 8 and 200 characters."
        });
    }

    if (password !== confirmPassword) {
        return res.status(400).json({
            success: false,
            error: "Passwords do not match."
        });
    }

    const existing = db.prepare(
        "SELECT id FROM users WHERE email = ?"
    ).get(email);

    if (existing) {
        return res.status(409).json({
            success: false,
            error: "An account with this email already exists."
        });
    }

    const passwordHash = hashPassword(password);

    const result = db.prepare(
        `INSERT INTO users (name, email, phone, password_hash)
         VALUES (?, ?, ?, ?)`
    ).run(name, email, phone, passwordHash);

    const user = db.prepare(
        "SELECT * FROM users WHERE id = ?"
    ).get(result.lastInsertRowid);

    // Auto-login after successful signup
    const session = createSession(user.id);
    setSessionCookie(res, session.token);

    return res.status(201).json({
        success: true,
        message: "Account created successfully!",
        user: publicUser(user)
    });
});

/* ==========================================
   LOGIN
========================================== */

router.post("/login", authLimiter, (req, res) => {
    const body = req.body || {};

    const email = cleanString(body.email).toLowerCase();
    const password = typeof body.password === "string"
        ? body.password
        : "";

    if (!email || !password) {
        return res.status(400).json({
            success: false,
            error: "Please enter email and password."
        });
    }

    const user = db.prepare(
        "SELECT * FROM users WHERE email = ?"
    ).get(email);

    // Generic message to avoid user enumeration
    if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({
            success: false,
            error: "Invalid email or password."
        });
    }

    const session = createSession(user.id);
    setSessionCookie(res, session.token);

    return res.status(200).json({
        success: true,
        message: "Login successful!",
        user: publicUser(user)
    });
});

/* ==========================================
   LOGOUT
========================================== */

router.post("/logout", (req, res) => {
    const token = getTokenFromRequest(req);
    destroySession(token);
    clearSessionCookie(res);

    return res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
});

/* ==========================================
   CURRENT SESSION
========================================== */

router.get("/me", requireAuth, (req, res) => {
    return res.status(200).json({
        success: true,
        user: publicUser(req.user)
    });
});

module.exports = { router, publicUser };
