/* ==========================================
   MEDIAI - SECURITY UTILITIES
   Password hashing, sessions, validation,
   cookie handling and rate limiting.
========================================== */

const crypto = require("crypto");
const { db } = require("./db");

/* ==========================================
   CONFIGURATION
========================================== */

const SESSION_TTL_MS =
    1000 * 60 * 60 * 24 * 7; // 7 days

const SESSION_COOKIE = "mediai_session";

const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;

/* ==========================================
   1. PASSWORD HASHING (scrypt)
   Format: scrypt$salt$hash  (all hex)
========================================== */

function hashPassword(password) {
    const salt = crypto.randomBytes(SCRYPT_SALT_BYTES);
    const derived = crypto.scryptSync(
        String(password),
        salt,
        SCRYPT_KEYLEN
    );
    return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

function verifyPassword(password, stored) {
    if (typeof stored !== "string") return false;

    const parts = stored.split("$");

    if (parts.length !== 3 || parts[0] !== "scrypt") {
        return false;
    }

    const salt = Buffer.from(parts[1], "hex");
    const expected = Buffer.from(parts[2], "hex");

    const derived = crypto.scryptSync(
        String(password),
        salt,
        expected.length
    );

    if (derived.length !== expected.length) return false;

    return crypto.timingSafeEqual(derived, expected);
}

/* ==========================================
   2. SESSION MANAGEMENT
========================================== */

function createSession(userId) {
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(
        Date.now() + SESSION_TTL_MS
    ).toISOString();

    db.prepare(
        `INSERT INTO sessions (token, user_id, expires_at)
         VALUES (?, ?, ?)`
    ).run(token, userId, expiresAt);

    return { token, expiresAt };
}

function destroySession(token) {
    if (!token) return;
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

function getSessionUser(token) {
    if (!token) return null;

    const session = db.prepare(
        "SELECT * FROM sessions WHERE token = ?"
    ).get(token);

    if (!session) return null;

    if (new Date(session.expires_at) < new Date()) {
        destroySession(token);
        return null;
    }

    const user = db.prepare(
        `SELECT id, name, email, phone, height, weight, created_at
         FROM users WHERE id = ?`
    ).get(session.user_id);

    return user || null;
}

/* Remove expired sessions (called periodically) */

function purgeExpiredSessions() {
    db.prepare(
        "DELETE FROM sessions WHERE expires_at < ?"
    ).run(new Date().toISOString());
}

/* ==========================================
   3. COOKIE HANDLING
========================================== */

function parseCookies(header) {
    const cookies = {};

    if (!header) return cookies;

    header.split(";").forEach((part) => {
        const index = part.indexOf("=");
        if (index === -1) return;

        const key = part.slice(0, index).trim();
        const value = part.slice(index + 1).trim();

        if (key) {
            cookies[key] = decodeURIComponent(value);
        }
    });

    return cookies;
}

function getTokenFromRequest(req) {
    const cookies = parseCookies(req.headers.cookie);

    if (cookies[SESSION_COOKIE]) {
        return cookies[SESSION_COOKIE];
    }

    // Allow Bearer tokens for API clients
    const auth = req.headers.authorization || "";

    if (auth.startsWith("Bearer ")) {
        return auth.slice(7).trim();
    }

    return null;
}

function setSessionCookie(res, token) {
    const secure = process.env.NODE_ENV === "production"
        ? "; Secure"
        : "";

    res.setHeader(
        "Set-Cookie",
        `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; ` +
        `SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure}`
    );
}

function clearSessionCookie(res) {
    res.setHeader(
        "Set-Cookie",
        `${SESSION_COOKIE}=; HttpOnly; Path=/; ` +
        `SameSite=Lax; Max-Age=0`
    );
}

/* ==========================================
   4. AUTH MIDDLEWARE
========================================== */

function requireAuth(req, res, next) {
    const token = getTokenFromRequest(req);
    const user = getSessionUser(token);

    if (!user) {
        return res.status(401).json({
            success: false,
            error: "Authentication required."
        });
    }

    req.user = user;
    req.sessionToken = token;
    next();
}

/* ==========================================
   5. RATE LIMITING (in-memory, per IP)
========================================== */

function rateLimit({ windowMs = 60000, max = 60 } = {}) {
    // Each limiter keeps its own counters so that different
    // limiters never share a bucket for the same client.
    const buckets = new Map();

    return function (req, res, next) {
        const key = req.ip || req.socket.remoteAddress || "unknown";
        const now = Date.now();

        // Lazy pruning of stale entries
        if (buckets.size > 5000) {
            for (const [ip, bucket] of buckets) {
                if (now > bucket.resetAt) buckets.delete(ip);
            }
        }

        let bucket = buckets.get(key);

        if (!bucket || now > bucket.resetAt) {
            bucket = { count: 0, resetAt: now + windowMs };
            buckets.set(key, bucket);
        }

        bucket.count += 1;

        if (bucket.count > max) {
            res.setHeader(
                "Retry-After",
                Math.ceil((bucket.resetAt - now) / 1000)
            );
            return res.status(429).json({
                success: false,
                error: "Too many requests. Please try again later."
            });
        }

        next();
    };
}

/* ==========================================
   6. VALIDATION HELPERS
========================================== */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9]{10}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isString(value) {
    return typeof value === "string";
}

function cleanString(value) {
    return isString(value) ? value.trim() : "";
}

module.exports = {
    hashPassword,
    verifyPassword,
    createSession,
    destroySession,
    getSessionUser,
    purgeExpiredSessions,
    parseCookies,
    getTokenFromRequest,
    setSessionCookie,
    clearSessionCookie,
    requireAuth,
    rateLimit,
    EMAIL_PATTERN,
    PHONE_PATTERN,
    TIME_PATTERN,
    DATE_PATTERN,
    isString,
    cleanString
};
