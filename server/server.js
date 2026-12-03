/* ==========================================
   MEDIAI - BACKEND SERVER (PRODUCTION)
   Express application: static frontend,
   REST API, authentication, AI integration.
========================================== */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const { purgeExpiredSessions, rateLimit } = require("./security");
const { AIServiceError, isConfigured, models } = require("./ai");

const { router: authRouter } = require("./routes/auth");
const { router: userDataRouter } = require("./routes/userdata");
const { router: chatRouter } = require("./routes/chat");
const { router: visualRouter } = require("./routes/visual");

const app = express();

const PORT = process.env.PORT || 8080;
const ROOT = path.join(__dirname, "..");

app.set("trust proxy", 1);
app.disable("x-powered-by");

/* ==========================================
   1. SECURITY HEADERS
========================================== */

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});

/* ==========================================
   2. CORS
   Same-origin by default. Cross-origin only
   for explicitly configured origins.
========================================== */

const allowedOrigins = (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

if (allowedOrigins.length > 0) {
    app.use(cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    }));
}

/* ==========================================
   3. BODY PARSERS
   Larger limit allows base64 image uploads
   for the Visual AI module.
========================================== */

app.use(express.json({ limit: "12mb" }));

/* ==========================================
   4. BLOCK ACCESS TO SOURCE / CONFIG PATHS
========================================== */

const BLOCKED_PREFIXES = [
    "/server",
    "/backend",
    "/node_modules",
    "/data base",
    "/package.json",
    "/package-lock.json",
    "/.env",
    "/.git"
];

app.use((req, res, next) => {
    const requestPath = decodeURIComponent(req.path).toLowerCase();

    if (BLOCKED_PREFIXES.some((prefix) => requestPath.startsWith(prefix))) {
        return res.status(404).json({
            success: false,
            error: "Not found."
        });
    }

    next();
});

/* ==========================================
   5. API ROUTES
========================================== */

const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120
});

app.use("/api", apiLimiter);

/* Public health check must be registered before the
   authenticated routers so it is never shadowed. */

app.get("/api/health", (_req, res) => {
    res.status(200).json({
        status: "ok",
        service: "MediAI Backend",
        aiConfigured: isConfigured(),
        models
    });
});

app.use("/api/auth", authRouter);
app.use("/api", userDataRouter);
app.use("/api", chatRouter);
app.use("/api/visual", visualRouter);

/* ==========================================
   6. UNKNOWN API ROUTE
========================================== */

app.use("/api", (_req, res) => {
    res.status(404).json({
        success: false,
        error: "API endpoint not found."
    });
});

/* ==========================================
   8. STATIC FRONTEND
========================================== */

app.use(express.static(ROOT, {
    extensions: ["html"],
    index: "index.html"
}));

/* ==========================================
   9. GLOBAL ERROR HANDLER
========================================== */

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    const status = error instanceof AIServiceError
        ? error.status
        : (error.status || 500);

    const message = status < 500
        ? error.message
        : "Something went wrong. Please try again later.";

    if (status >= 500) {
        console.error("Server error:", error.message);
    }

    res.status(status).json({ success: false, error: message });
});

/* ==========================================
   10. START SERVER
========================================== */

app.listen(PORT, () => {
    console.log(`MediAI server running on port ${PORT}`);

    if (!isConfigured()) {
        console.warn(
            "Warning: GEMINI_API_KEY is not configured. AI features will be unavailable."
        );
    } else {
        console.log(
            `Gemini configured (text: ${models.text}, vision: ${models.vision})`
        );
    }
});

/* Maintenance: purge expired sessions hourly */

setInterval(purgeExpiredSessions, 60 * 60 * 1000).unref();

module.exports = app;
