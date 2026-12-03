
/* ==========================================
   MEDIAI - DASHBOARD & PROFILE MANAGEMENT
   All data is persisted on the backend through
   the authenticated REST API (no localStorage).
========================================== */

/* ==========================================
   1. LOCAL STATE
========================================== */

let healthHistory = { water: {}, sleep: {}, bmi: {} };

let water = 0;

let reports = [];

let medicineCount = 0;

let upcomingAppointments = 0;


/* ==========================================
   2. GET LOCAL DATE (YYYY-MM-DD)
========================================== */

function getDashboardDate() {

    const today = new Date();

    const year = today.getFullYear();

    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        today.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


/* ==========================================
   3. SHARED HEALTH HISTORY GETTER
========================================== */

function getHealthHistory() {
    return healthHistory || { water: {}, sleep: {}, bmi: {} };
}


function getTodayValue(type) {

    const today = getDashboardDate();

    const value = healthHistory?.[type]?.[today];

    return value === undefined || value === null
        ? null
        : Number(value);
}


/* ==========================================
   4. LOAD HEALTH HISTORY FROM API
========================================== */

async function loadHealthHistory() {

    const data = await apiRequest("GET", "/api/health-records");

    healthHistory = data.history || { water: {}, sleep: {}, bmi: {} };

    return healthHistory;
}


/* ==========================================
   5. LOG HEALTH DATA (PERSIST)
========================================== */

async function logHealthData(type, value) {

    if (!type || value === null || value === undefined) {
        return;
    }

    const date = getDashboardDate();

    await apiRequest("POST", "/api/health-records", {
        type,
        value,
        date
    });

    if (!healthHistory[type]) {
        healthHistory[type] = {};
    }

    healthHistory[type][date] = value;
}


/* ==========================================
   6. CALCULATE BMI
========================================== */

async function calculateBMI() {

    const weightInput =
        document.getElementById("weight");

    const heightInput =
        document.getElementById("height");

    const result =
        document.getElementById("result");


    if (!weightInput || !heightInput || !result) {
        return;
    }


    const weight = parseFloat(weightInput.value);

    const height = parseFloat(heightInput.value);


    if (
        !Number.isFinite(weight) ||
        !Number.isFinite(height) ||
        weight <= 0 ||
        height <= 0
    ) {

        result.textContent =
            "Please enter valid height and weight values.";

        return;
    }


    /*
       Existing project convention:
       Height greater than 10 = centimeters
       Height 10 or below = feet
    */

    const heightInMeters =
        height > 10
            ? height / 100
            : height * 0.3048;


    if (
        !Number.isFinite(heightInMeters) ||
        heightInMeters <= 0
    ) {

        result.textContent = "Invalid height value.";

        return;
    }


    const bmi =
        weight / (heightInMeters * heightInMeters);


    if (!Number.isFinite(bmi)) {

        result.textContent =
            "Unable to calculate BMI.";

        return;
    }


    const bmiValue = bmi.toFixed(1);


    result.textContent =
        `BMI value: ${bmiValue} (not interpreted)`;


    try {

        await logHealthData("bmi", Number(bmiValue));

    } catch (error) {

        console.error("BMI persistence error:", error);
    }


    updateSummary();
}


/* ==========================================
   7. SAVE PROFILE
========================================== */

async function saveProfile() {

    const nameInput =
        document.getElementById("name");

    const phoneInput =
        document.getElementById("phone");

    const heightInput =
        document.getElementById("height");

    const weightInput =
        document.getElementById("weight");


    if (!nameInput) {
        return;
    }


    const name = nameInput.value.trim();

    const phone = phoneInput
        ? phoneInput.value.trim()
        : "";

    const height = heightInput
        ? heightInput.value.trim()
        : "";

    const weight = weightInput
        ? weightInput.value.trim()
        : "";


    if (!name) {

        alert("Please enter your name.");

        return;
    }


    try {

        const data = await apiRequest("PUT", "/api/profile", {
            name,
            phone,
            height,
            weight
        });

        // Keep the in-memory user in sync
        if (data.user) {
            currentUser = data.user;
        }

        const savedMessage =
            document.getElementById("savedMsg");

        if (savedMessage) {

            savedMessage.textContent =
                "✅ Profile saved successfully!";

            setTimeout(() => {
                savedMessage.textContent = "";
            }, 3000);
        }

    } catch (error) {

        console.error("Profile saving error:", error);

        alert(error.message || "Unable to save profile.");
    }
}


/* ==========================================
   8. REPORT MANAGEMENT
========================================== */

async function loadReports() {

    const data = await apiRequest("GET", "/api/reports");

    reports = Array.isArray(data.reports) ? data.reports : [];

    return reports;
}


function displayReports() {

    const list =
        document.getElementById("reportList");

    if (!list) return;


    list.innerHTML = "";


    if (reports.length === 0) {

        const emptyMessage =
            document.createElement("li");

        emptyMessage.textContent =
            "No reports uploaded yet.";

        emptyMessage.className = "empty-msg";

        list.appendChild(emptyMessage);

        return;
    }


    reports.forEach((report) => {

        const item =
            document.createElement("li");

        const reportName =
            document.createElement("span");

        const label = report.filename || report;

        reportName.textContent = `📄 ${label}`;


        const deleteButton =
            document.createElement("button");

        deleteButton.type = "button";

        deleteButton.textContent = "❌";

        deleteButton.setAttribute(
            "aria-label",
            "Delete report"
        );

        deleteButton.addEventListener("click", () => {

            deleteReport(report.id);
        });


        item.appendChild(reportName);

        item.appendChild(deleteButton);

        list.appendChild(item);
    });
}


/* ==========================================
   9. UPLOAD REPORT DETAILS
========================================== */

async function uploadReport() {

    const fileInput =
        document.getElementById("reportFile");

    if (!fileInput) return;


    const file = fileInput.files[0];


    if (!file) {

        alert("Please select a file.");

        return;
    }


    const fileName = file.name.trim();

    if (!fileName) {

        alert("Invalid file name.");

        return;
    }


    try {

        const data = await apiRequest("POST", "/api/reports", {
            filename: fileName
        });

        if (data.report) {
            reports.unshift(data.report);
        } else {
            await loadReports();
        }

        displayReports();

        fileInput.value = "";

    } catch (error) {

        console.error("Report upload error:", error);

        alert(error.message || "Unable to save report details.");
    }
}


/* ==========================================
   10. DELETE REPORT
========================================== */

async function deleteReport(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this report?"
    );

    if (!confirmed) return;


    try {

        await apiRequest("DELETE", `/api/reports/${id}`);

        reports = reports.filter(
            (report) => report.id !== id
        );

        displayReports();

    } catch (error) {

        console.error("Report deletion error:", error);

        alert(error.message || "Unable to delete report.");
    }
}


/* ==========================================
   11. WATER TRACKING
========================================== */

function updateWater() {

    const count =
        document.getElementById("waterCount");


    if (count) {

        count.textContent = `${water} Glasses`;
    }
}


async function addWater() {

    water++;

    updateWater();

    try {

        await logHealthData("water", water);

    } catch (error) {

        console.error("Water persistence error:", error);
    }

    updateSummary();
}


async function resetWater() {

    water = 0;

    updateWater();

    try {

        await logHealthData("water", water);

    } catch (error) {

        console.error("Water persistence error:", error);
    }

    updateSummary();
}


/* ==========================================
   12. SLEEP TRACKING
========================================== */

async function saveSleep() {

    const sleepInput =
        document.getElementById("sleepHours");

    const result =
        document.getElementById("sleepResult");


    if (!sleepInput) return;


    const hours = parseFloat(sleepInput.value);


    if (
        !Number.isFinite(hours) ||
        hours <= 0 ||
        hours > 24
    ) {

        alert("Please enter valid sleep hours.");

        return;
    }


    try {

        await logHealthData("sleep", hours);

    } catch (error) {

        console.error("Sleep persistence error:", error);

        alert(error.message || "Unable to save sleep data.");

        return;
    }


    if (result) {

        result.textContent =
            `Sleep recorded: ${hours} hours.`;
    }


    updateSummary();
}


/* ==========================================
   13. UPDATE DASHBOARD SUMMARY
========================================== */

function updateSummary() {

    const bmiText =
        document.getElementById("bmiStatus");

    const waterText =
        document.getElementById("waterStatus");

    const sleepText =
        document.getElementById("sleepStatus");

    const medicineText =
        document.getElementById("medicineStatus");

    const apptText =
        document.getElementById("apptStatus");


    // BMI summary

    if (bmiText) {

        const bmiValue = getTodayValue("bmi");

        bmiText.textContent = bmiValue !== null
            ? `${bmiValue} (not interpreted)`
            : "--";
    }


    // Water summary

    if (waterText) {

        waterText.textContent = `${water} Glasses`;
    }


    // Sleep summary

    if (sleepText) {

        const sleepHours = getTodayValue("sleep");

        sleepText.textContent = sleepHours !== null
            ? `${sleepHours} Hours`
            : "0 Hours";
    }


    // Medicine summary

    if (medicineText) {

        medicineText.textContent = `${medicineCount} Added`;
    }


    // Appointment summary

    if (apptText) {

        apptText.textContent =
            `${upcomingAppointments} Upcoming`;
    }
}


/* ==========================================
   14. LOAD PROFILE FIELDS
========================================== */

function loadProfileFields() {

    const user = getCurrentUser() || {};

    const fields = {
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        height: user.height || "",
        weight: user.weight || ""
    };


    Object.entries(fields).forEach(([id, value]) => {

        const input = document.getElementById(id);

        if (input) {

            input.value = value;
        }
    });


    const profileName =
        document.getElementById("profileName");

    if (profileName) {

        profileName.textContent = user.name || "Your Profile";
    }
}


/* ==========================================
   15. LOAD SLEEP FIELD
========================================== */

function loadSleepField() {

    const sleepInput =
        document.getElementById("sleepHours");

    if (!sleepInput) return;


    const hours = getTodayValue("sleep");


    if (hours !== null) {

        sleepInput.value = hours;
    }
}


/* ==========================================
   16. LOAD BMI RESULT
========================================== */

function loadBMIResult() {

    const result =
        document.getElementById("result");

    if (!result) return;


    const bmiValue = getTodayValue("bmi");


    if (bmiValue !== null) {

        result.textContent =
            `BMI value: ${bmiValue} (not interpreted)`;
    }
}


/* ==========================================
   17. LOAD DASHBOARD COUNTS
========================================== */

async function loadDashboardCounts() {

    const now = new Date();

    try {

        const data = await apiRequest("GET", "/api/medicines");

        medicineCount = Array.isArray(data.medicines)
            ? data.medicines.length
            : 0;

    } catch (error) {

        console.error("Medicine count error:", error);
    }


    try {

        const data = await apiRequest("GET", "/api/appointments");

        const appointments = Array.isArray(data.appointments)
            ? data.appointments
            : [];

        upcomingAppointments = appointments.filter((appointment) => {

            const when = new Date(
                `${appointment.date}T${appointment.time}`
            );

            return (
                !Number.isNaN(when.getTime()) &&
                when >= now
            );

        }).length;

    } catch (error) {

        console.error("Appointment count error:", error);
    }
}


/* ==========================================
   18. INITIALIZE DASHBOARD / PROFILE
========================================== */

async function initDashboard() {

    const isDashboard = Boolean(
        document.getElementById("waterCount") ||
        document.getElementById("bmiStatus") ||
        document.getElementById("reportList")
    );


    if (isDashboard) {

        try {

            await loadHealthHistory();

            water = getTodayValue("water") ?? 0;

            await loadReports();

            await loadDashboardCounts();

        } catch (error) {

            console.error("Dashboard data error:", error);
        }


        displayReports();

        updateWater();

        loadSleepField();

        loadBMIResult();

        updateSummary();
    }


    loadProfileFields();


    // Render health charts after data is loaded

    if (typeof initHealthCharts === "function") {

        initHealthCharts();
    }


    // Fade-in animation delay

    document
        .querySelectorAll(".fade-in-section")
        .forEach((element, index) => {

            element.style.animationDelay =
                `${index * 0.1}s`;
        });
}


/* ==========================================
   19. WAIT FOR SESSION, THEN INITIALIZE
========================================== */

if (window.__authReady) {

    initDashboard();

} else {

    document.addEventListener("auth:ready", initDashboard, {
        once: true
    });
}
