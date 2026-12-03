/* ==========================================
   MEDIAI - USER DATA ROUTES
   Profile, health records, medicines,
   appointments and reports.
   All routes require authentication.
========================================== */

const express = require("express");
const { db } = require("../db");
const {
    requireAuth,
    TIME_PATTERN,
    DATE_PATTERN,
    cleanString
} = require("../security");

const router = express.Router();

router.use(requireAuth);

/* ==========================================
   HELPERS
========================================== */

function todayLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function toBool(value) {
    return value ? 1 : 0;
}

/* ==========================================
   PROFILE
========================================== */

router.put("/profile", (req, res) => {
    const body = req.body || {};

    const name = cleanString(body.name);
    const phone = cleanString(body.phone);
    const height = cleanString(body.height);
    const weight = cleanString(body.weight);

    if (!name || name.length > 100) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid name."
        });
    }

    if (phone && !/^[0-9+\-\s]{6,20}$/.test(phone)) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid phone number."
        });
    }

    const numeric = (value) =>
        value === "" || (!Number.isNaN(Number(value)));

    if (!numeric(height) || !numeric(weight)) {
        return res.status(400).json({
            success: false,
            error: "Height and weight must be valid numbers."
        });
    }

    db.prepare(
        `UPDATE users
         SET name = ?, phone = ?, height = ?, weight = ?
         WHERE id = ?`
    ).run(name, phone, height, weight, req.user.id);

    const user = db.prepare(
        "SELECT id, name, email, phone, height, weight FROM users WHERE id = ?"
    ).get(req.user.id);

    return res.status(200).json({
        success: true,
        message: "Profile saved successfully!",
        user
    });
});

/* ==========================================
   HEALTH RECORDS (BMI / water / sleep)
========================================== */

const HEALTH_TYPES = ["water", "sleep", "bmi"];

router.get("/health-records", (req, res) => {
    const rows = db.prepare(
        `SELECT type, date, value FROM health_records
         WHERE user_id = ? ORDER BY date ASC`
    ).all(req.user.id);

    const history = { water: {}, sleep: {}, bmi: {} };

    rows.forEach((row) => {
        if (history[row.type]) {
            history[row.type][row.date] = row.value;
        }
    });

    return res.status(200).json({ success: true, history });
});

router.post("/health-records", (req, res) => {
    const body = req.body || {};

    const type = cleanString(body.type);
    const value = Number(body.value);
    const date = cleanString(body.date) || todayLocalDate();

    if (!HEALTH_TYPES.includes(type)) {
        return res.status(400).json({
            success: false,
            error: "Invalid health record type."
        });
    }

    if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({
            success: false,
            error: "Value must be a non-negative number."
        });
    }

    if (!DATE_PATTERN.test(date)) {
        return res.status(400).json({
            success: false,
            error: "Invalid date format (expected YYYY-MM-DD)."
        });
    }

    db.prepare(
        `INSERT INTO health_records (user_id, type, date, value, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, type, date)
         DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(req.user.id, type, date, value);

    return res.status(200).json({
        success: true,
        record: { type, date, value }
    });
});

/* ==========================================
   MEDICINES
========================================== */

router.get("/medicines", (req, res) => {
    const today = todayLocalDate();

    // Daily reset of taken/notified status
    db.prepare(
        `UPDATE medicines SET taken = 0, notified = 0, date = ?
         WHERE user_id = ? AND date <> ?`
    ).run(today, req.user.id, today);

    const medicines = db.prepare(
        `SELECT id, name, dosage, time, taken, notified, date, created_at
         FROM medicines WHERE user_id = ? ORDER BY time ASC`
    ).all(req.user.id);

    return res.status(200).json({
        success: true,
        medicines: medicines.map((m) => ({
            ...m,
            taken: Boolean(m.taken),
            notified: Boolean(m.notified)
        }))
    });
});

router.post("/medicines", (req, res) => {
    const body = req.body || {};

    const name = cleanString(body.name);
    const dosage = cleanString(body.dosage);
    const time = cleanString(body.time);

    if (!name || name.length > 100) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid medicine name."
        });
    }

    if (dosage.length > 100) {
        return res.status(400).json({
            success: false,
            error: "Dosage is too long."
        });
    }

    if (!TIME_PATTERN.test(time)) {
        return res.status(400).json({
            success: false,
            error: "Please enter a valid time (HH:MM)."
        });
    }

    const result = db.prepare(
        `INSERT INTO medicines (user_id, name, dosage, time, date)
         VALUES (?, ?, ?, ?, ?)`
    ).run(req.user.id, name, dosage, time, todayLocalDate());

    const medicine = db.prepare(
        "SELECT * FROM medicines WHERE id = ?"
    ).get(result.lastInsertRowid);

    return res.status(201).json({
        success: true,
        medicine: { ...medicine, taken: Boolean(medicine.taken) }
    });
});

router.patch("/medicines/:id", (req, res) => {
    const id = Number(req.params.id);
    const taken = Boolean((req.body || {}).taken);

    if (!Number.isInteger(id)) {
        return res.status(400).json({
            success: false,
            error: "Invalid medicine id."
        });
    }

    const result = db.prepare(
        "UPDATE medicines SET taken = ? WHERE id = ? AND user_id = ?"
    ).run(toBool(taken), id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Medicine not found."
        });
    }

    return res.status(200).json({ success: true, id, taken });
});

router.delete("/medicines/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
        return res.status(400).json({
            success: false,
            error: "Invalid medicine id."
        });
    }

    const result = db.prepare(
        "DELETE FROM medicines WHERE id = ? AND user_id = ?"
    ).run(id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Medicine not found."
        });
    }

    return res.status(200).json({ success: true });
});

/* ==========================================
   APPOINTMENTS
========================================== */

router.get("/appointments", (req, res) => {
    const appointments = db.prepare(
        `SELECT id, doctor, specialty, date, time, reason, created_at
         FROM appointments WHERE user_id = ?
         ORDER BY date ASC, time ASC`
    ).all(req.user.id);

    return res.status(200).json({ success: true, appointments });
});

router.post("/appointments", (req, res) => {
    const body = req.body || {};

    const doctor = cleanString(body.doctor);
    const specialty = cleanString(body.specialty);
    const date = cleanString(body.date);
    const time = cleanString(body.time);
    const reason = cleanString(body.reason);

    if (!doctor || !specialty || !date || !time || !reason) {
        return res.status(400).json({
            success: false,
            error: "Please fill in all fields."
        });
    }

    if (doctor.length > 100 || reason.length > 500) {
        return res.status(400).json({
            success: false,
            error: "One or more fields are too long."
        });
    }

    if (!DATE_PATTERN.test(date) || !TIME_PATTERN.test(time)) {
        return res.status(400).json({
            success: false,
            error: "Please provide a valid date and time."
        });
    }

    const appointmentDate = new Date(`${date}T${time}`);

    if (Number.isNaN(appointmentDate.getTime())) {
        return res.status(400).json({
            success: false,
            error: "Please provide a valid date and time."
        });
    }

    if (appointmentDate <= new Date()) {
        return res.status(400).json({
            success: false,
            error: "Please select a future date and time."
        });
    }

    const result = db.prepare(
        `INSERT INTO appointments
         (user_id, doctor, specialty, date, time, reason)
         VALUES (?, ?, ?, ?, ?, ?)`
    ).run(req.user.id, doctor, specialty, date, time, reason);

    const appointment = db.prepare(
        "SELECT * FROM appointments WHERE id = ?"
    ).get(result.lastInsertRowid);

    return res.status(201).json({
        success: true,
        appointment
    });
});

router.delete("/appointments/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
        return res.status(400).json({
            success: false,
            error: "Invalid appointment id."
        });
    }

    const result = db.prepare(
        "DELETE FROM appointments WHERE id = ? AND user_id = ?"
    ).run(id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Appointment not found."
        });
    }

    return res.status(200).json({ success: true });
});

/* ==========================================
   REPORTS
========================================== */

router.get("/reports", (req, res) => {
    const reports = db.prepare(
        `SELECT id, filename, created_at FROM reports
         WHERE user_id = ? ORDER BY id DESC`
    ).all(req.user.id);

    return res.status(200).json({ success: true, reports });
});

router.post("/reports", (req, res) => {
    const filename = cleanString((req.body || {}).filename);

    if (!filename || filename.length > 255) {
        return res.status(400).json({
            success: false,
            error: "Please provide a valid file name."
        });
    }

    const result = db.prepare(
        "INSERT INTO reports (user_id, filename) VALUES (?, ?)"
    ).run(req.user.id, filename);

    const report = db.prepare(
        "SELECT id, filename, created_at FROM reports WHERE id = ?"
    ).get(result.lastInsertRowid);

    return res.status(201).json({ success: true, report });
});

router.delete("/reports/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
        return res.status(400).json({
            success: false,
            error: "Invalid report id."
        });
    }

    const result = db.prepare(
        "DELETE FROM reports WHERE id = ? AND user_id = ?"
    ).run(id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            error: "Report not found."
        });
    }

    return res.status(200).json({ success: true });
});

module.exports = { router, todayLocalDate };
