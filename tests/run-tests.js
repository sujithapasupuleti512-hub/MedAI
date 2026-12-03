/* ==========================================
   MEDIAI - AUTOMATED API TEST SUITE
   Spawns the server on a test port with a
   temporary database, then exercises the API.

   Run:  node tests/run-tests.js
========================================== */

const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

const PORT = 8099;
const BASE = `http://127.0.0.1:${PORT}`;
const TEST_DB = path.join(
    os.tmpdir(),
    `mediai-test-${Date.now()}.db`
);

/* ==========================================
   TEST HARNESS
========================================== */

const results = [];

function record(name, passed, detail = "") {
    results.push({ name, passed, detail });
    const status = passed ? "PASS" : "FAIL";
    console.log(`[${status}] ${name}${detail ? ` - ${detail}` : ""}`);
}

async function check(name, fn) {
    try {
        await fn();
        record(name, true);
    } catch (error) {
        record(name, false, error.message);
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message || "Assertion failed");
}

/* ==========================================
   HTTP HELPER (cookie aware)
========================================== */

function createClient() {
    let cookie = "";
    return {
        getCookie: () => cookie,
        async request(method, url, body, options = {}) {
            const headers = { ...(options.headers || {}) };
            if (body !== undefined) {
                headers["Content-Type"] = "application/json";
            }
            if (cookie && !options.noAuth) {
                headers["Cookie"] = cookie;
            }
            const response = await fetch(`${BASE}${url}`, {
                method,
                headers,
                body: body !== undefined ? JSON.stringify(body) : undefined
            });
            if (typeof response.headers.getSetCookie === "function") {
                const setCookies = response.headers.getSetCookie();
                if (setCookies.length > 0) {
                    cookie = setCookies
                        .map((value) => value.split(";")[0])
                        .join("; ");
                }
            }
            let data = null;
            const text = await response.text();
            try {
                data = text ? JSON.parse(text) : null;
            } catch {
                data = text;
            }
            return { status: response.status, data, headers: response.headers };
        }
    };
}

/* ==========================================
   SERVER BOOTSTRAP
========================================== */

function startServer() {
    return new Promise((resolve, reject) => {
        const child = spawn("node", ["server/server.js"], {
            cwd: path.join(__dirname, ".."),
            env: {
                ...process.env,
                PORT: String(PORT),
                NODE_ENV: "test",
                DATABASE_PATH: TEST_DB,
                GEMINI_API_KEY: process.env.GEMINI_API_KEY || ""
            },
            stdio: ["ignore", "pipe", "pipe"]
        });

        let started = false;

        const onData = (chunk) => {
            const text = chunk.toString();
            if (!started && text.includes("running on port")) {
                started = true;
                resolve(child);
            }
        };

        child.stdout.on("data", onData);
        child.stderr.on("data", onData);
        child.on("error", reject);

        setTimeout(() => {
            if (!started) reject(new Error("Server did not start in time"));
        }, 15000);
    });
}

/* ==========================================
   MAIN
========================================== */

async function main() {
    console.log("Starting test server...\n");

    const server = await startServer();
    const client = createClient();

    const email = `test_${Date.now()}@example.com`;
    const password = "SecurePass123";

    let medicineId = null;
    let appointmentId = null;
    let reportId = null;
    let groundTruthId = null;

    /* ---------- Health ---------- */

    await check("GET /api/health returns ok", async () => {
        const res = await client.request("GET", "/api/health");
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(res.data.status === "ok", "status not ok");
    });

    /* ---------- Static frontend ---------- */

    await check("GET / serves the frontend HTML", async () => {
        const res = await fetch(`${BASE}/`);
        assert(res.status === 200, `expected 200, got ${res.status}`);
        const html = await res.text();
        assert(html.includes("MediAI"), "index HTML not served");
    });

    await check("Source paths are blocked (/server/server.js)", async () => {
        const res = await fetch(`${BASE}/server/server.js`);
        assert(res.status === 404, `expected 404, got ${res.status}`);
    });

    /* ---------- Signup validation ---------- */

    await check("Signup with invalid email is rejected", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email: "bad-email", phone: "1234567890",
            password, confirmPassword: password
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("Signup with weak password is rejected", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email, phone: "1234567890",
            password: "123", confirmPassword: "123"
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("Signup with password mismatch is rejected", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email, phone: "1234567890",
            password, confirmPassword: "Different123"
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("Signup with invalid phone is rejected", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email, phone: "abc",
            password, confirmPassword: password
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    /* ---------- Signup success ---------- */

    await check("Valid signup creates an account (201)", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email, phone: "1234567890",
            password, confirmPassword: password
        });
        assert(res.status === 201, `expected 201, got ${res.status}`);
        assert(res.data.user.email === email, "email mismatch");
        assert(!("password" in res.data.user), "password leaked in response");
    });

    await check("Duplicate signup is rejected (409)", async () => {
        const res = await client.request("POST", "/api/auth/signup", {
            name: "Test User", email, phone: "1234567890",
            password, confirmPassword: password
        });
        assert(res.status === 409, `expected 409, got ${res.status}`);
    });

    /* ---------- Session ---------- */

    await check("GET /api/auth/me returns current user", async () => {
        const res = await client.request("GET", "/api/auth/me");
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(res.data.user.email === email, "wrong user");
    });

    await check("Protected route without auth returns 401", async () => {
        const anon = createClient();
        const res = await anon.request("GET", "/api/medicines");
        assert(res.status === 401, `expected 401, got ${res.status}`);
    });

    /* ---------- Login ---------- */

    await check("Login with wrong password returns 401", async () => {
        const anon = createClient();
        const res = await anon.request("POST", "/api/auth/login", {
            email, password: "WrongPassword1"
        });
        assert(res.status === 401, `expected 401, got ${res.status}`);
    });

    await check("Login with correct password returns 200", async () => {
        const anon = createClient();
        const res = await anon.request("POST", "/api/auth/login", {
            email, password
        });
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(res.headers.getSetCookie().length > 0, "no session cookie set");
    });

    /* ---------- Medicines ---------- */

    await check("Create medicine returns 201", async () => {
        const res = await client.request("POST", "/api/medicines", {
            name: "Paracetamol", dosage: "500mg", time: "09:00"
        });
        assert(res.status === 201, `expected 201, got ${res.status}`);
        medicineId = res.data.medicine.id;
    });

    await check("Medicine with invalid time is rejected", async () => {
        const res = await client.request("POST", "/api/medicines", {
            name: "Bad", dosage: "", time: "99:99"
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("List medicines includes created item", async () => {
        const res = await client.request("GET", "/api/medicines");
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(
            res.data.medicines.some((m) => m.id === medicineId),
            "created medicine missing"
        );
    });

    await check("Mark medicine as taken", async () => {
        const res = await client.request(
            "PATCH", `/api/medicines/${medicineId}`, { taken: true }
        );
        assert(res.status === 200, `expected 200, got ${res.status}`);
        // Confirm persisted
        const list = await client.request("GET", "/api/medicines");
        const item = list.data.medicines.find((m) => m.id === medicineId);
        assert(item.taken === true, "taken flag not persisted");
    });

    await check("Delete medicine", async () => {
        const res = await client.request(
            "DELETE", `/api/medicines/${medicineId}`
        );
        assert(res.status === 200, `expected 200, got ${res.status}`);
    });

    /* ---------- Appointments ---------- */

    await check("Appointment in the past is rejected", async () => {
        const res = await client.request("POST", "/api/appointments", {
            doctor: "Dr. Who", specialty: "General Physician",
            date: "2000-01-01", time: "10:00", reason: "Checkup"
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("Future appointment is created", async () => {
        const future = new Date(Date.now() + 7 * 86400000)
            .toISOString().slice(0, 10);
        const res = await client.request("POST", "/api/appointments", {
            doctor: "Dr. Smith", specialty: "Cardiologist",
            date: future, time: "11:30", reason: "Routine check"
        });
        assert(res.status === 201, `expected 201, got ${res.status}`);
        appointmentId = res.data.appointment.id;
    });

    await check("Appointment list & delete", async () => {
        const list = await client.request("GET", "/api/appointments");
        assert(list.status === 200 && list.data.appointments.length >= 1,
            "appointment not listed");
        const del = await client.request(
            "DELETE", `/api/appointments/${appointmentId}`
        );
        assert(del.status === 200, `expected 200, got ${del.status}`);
    });

    /* ---------- Health records ---------- */

    await check("Save and read health records", async () => {
        const save = await client.request("POST", "/api/health-records", {
            type: "water", value: 6
        });
        assert(save.status === 200, `expected 200, got ${save.status}`);
        const records = await client.request("GET", "/api/health-records");
        assert(records.status === 200, "records fetch failed");
        const values = Object.values(records.data.history.water);
        assert(values.includes(6), "water value not persisted");
    });

    await check("Invalid health record type is rejected", async () => {
        const res = await client.request("POST", "/api/health-records", {
            type: "unknown", value: 1
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    /* ---------- Reports ---------- */

    await check("Create and list reports", async () => {
        const res = await client.request("POST", "/api/reports", {
            filename: "blood-test.pdf"
        });
        assert(res.status === 201, `expected 201, got ${res.status}`);
        reportId = res.data.report.id;
        const list = await client.request("GET", "/api/reports");
        assert(list.data.reports.some((r) => r.id === reportId),
            "report not listed");
    });

    await check("Delete report", async () => {
        const res = await client.request("DELETE", `/api/reports/${reportId}`);
        assert(res.status === 200, `expected 200, got ${res.status}`);
    });

    /* ---------- Profile ---------- */

    await check("Update profile", async () => {
        const res = await client.request("PUT", "/api/profile", {
            name: "Test User Updated", phone: "1234567890",
            height: "170", weight: "65"
        });
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(res.data.user.height === "170", "height not saved");
    });

    /* ---------- AI endpoints ---------- */

    await check("Chat with empty message is rejected", async () => {
        const res = await client.request("POST", "/api/chat", { message: "" });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("Symptoms with invalid age is rejected", async () => {
        const res = await client.request("POST", "/api/symptoms", {
            symptoms: "headache", duration: "2 days", severity: 5, age: 999
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    await check("VQA with invalid image is rejected", async () => {
        const res = await client.request("POST", "/api/visual/vqa", {
            image: "not-an-image", question: "What is shown?"
        });
        assert(res.status === 400, `expected 400, got ${res.status}`);
    });

    const aiConfigured = Boolean(process.env.GEMINI_API_KEY);

    await check("Chat AI request handled correctly", async () => {
        const res = await client.request("POST", "/api/chat", {
            message: "Hello", type: "chat"
        });
        if (aiConfigured) {
            assert(res.status === 200, `expected 200, got ${res.status}`);
            assert(typeof res.data.reply === "string", "no reply");
        } else {
            assert(res.status === 503,
                `expected 503 (unconfigured AI), got ${res.status}`);
        }
    });

    /* ---------- Answer verification ---------- */

    await check("Verification: identical answers match", async () => {
        const res = await client.request("POST", "/api/visual/verify", {
            aiAnswer: "SA-001",
            referenceAnswer: "sa-001"
        });
        assert(res.status === 200, `expected 200, got ${res.status}`);
        assert(res.data.isMatch === true, "should match");
    });

    await check("Verification: different answers do not match", async () => {
        const res = await client.request("POST", "/api/visual/verify", {
            aiAnswer: "Category A",
            referenceAnswer: "completely unrelated text"
        });
        assert(res.data.isMatch === false, "should not match");
        assert(res.data.similarity < 0.8, "similarity unexpectedly high");
    });

    /* ---------- Ground truth ---------- */

    await check("Ground truth create & list", async () => {
        const res = await client.request("POST", "/api/visual/ground-truth", {
            question: "What is the sample code?",
            referenceAnswer: "SA-001"
        });
        assert(res.status === 201, `expected 201, got ${res.status}`);
        groundTruthId = res.data.item.id;
        const list = await client.request("GET", "/api/visual/ground-truth");
        assert(list.data.items.some((i) => i.id === groundTruthId),
            "ground truth not listed");
    });

    /* ---------- Model evaluation ---------- */

    await check("Create evaluation and compute metrics", async () => {
        const create = await client.request("POST", "/api/visual/evaluations", {
            question: "What is the sample code?",
            aiAnswer: "SA-001",
            referenceAnswer: "SA-001"
        });
        assert(create.status === 201, `expected 201, got ${create.status}`);
        assert(create.data.result.isMatch === true, "expected match");

        const list = await client.request("GET", "/api/visual/evaluations");
        assert(list.status === 200, "evaluations fetch failed");
        assert(list.data.metrics.total >= 1, "metrics total wrong");
        assert(list.data.metrics.accuracy > 0, "accuracy not computed");
    });

    /* ---------- Logout ---------- */

    await check("Logout clears the session", async () => {
        const res = await client.request("POST", "/api/auth/logout");
        assert(res.status === 200, `expected 200, got ${res.status}`);
        const me = await client.request("GET", "/api/auth/me");
        assert(me.status === 401, `expected 401 after logout, got ${me.status}`);
    });

    /* ---------- Summary ---------- */

    server.kill();
    try { fs.unlinkSync(TEST_DB); } catch { /* ignore */ }
    try { fs.unlinkSync(`${TEST_DB}-wal`); } catch { /* ignore */ }
    try { fs.unlinkSync(`${TEST_DB}-shm`); } catch { /* ignore */ }

    const passed = results.filter((r) => r.passed).length;
    const failed = results.length - passed;

    console.log("\n=========================================");
    console.log(`TOTAL: ${results.length}  PASSED: ${passed}  FAILED: ${failed}`);
    console.log("=========================================");

    if (failed > 0) {
        console.log("\nFailed tests:");
        results.filter((r) => !r.passed).forEach((r) => {
            console.log(` - ${r.name}: ${r.detail}`);
        });
    }

    process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
    console.error("Test runner error:", error);
    process.exit(1);
});
