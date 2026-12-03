
/* ==========================================
   MEDIAI - MEDICINE REMINDER SYSTEM
   Persisted on the backend via
   /api/medicines (authenticated).
========================================== */

let medicines = [];

let reminderInterval = null;

/* Ids already notified during this browser session */

const notifiedIds = new Set();


/* ==========================================
   1. LOAD MEDICINES
========================================== */

async function loadMedicines() {

    try {

        const data = await apiRequest("GET", "/api/medicines");

        medicines = Array.isArray(data.medicines)
            ? data.medicines
            : [];

    } catch (error) {

        console.error("Medicine loading error:", error);

        medicines = [];
    }

    return medicines;
}


/* ==========================================
   2. DISPLAY MEDICINES
========================================== */

function displayMedicines() {

    const list = document.getElementById("medicineList");

    if (!list) return;

    list.innerHTML = "";


    if (medicines.length === 0) {

        const emptyMessage = document.createElement("li");

        emptyMessage.className = "empty-msg";

        emptyMessage.textContent =
            "No medicines added yet.";

        list.appendChild(emptyMessage);

        return;
    }


    medicines.forEach((medicine) => {

        const item = document.createElement("li");

        item.className = "medicine-item fade-in";


        // Medicine information

        const details = document.createElement("div");

        const name = document.createElement("strong");

        name.textContent = `💊 ${medicine.name}`;


        const time = document.createElement("span");

        time.textContent =
            `⏰ ${medicine.time} — ${
                medicine.taken ? "✅ Taken" : "⏰ Pending"
            }`;


        details.appendChild(name);
        details.appendChild(document.createElement("br"));
        details.appendChild(time);


        // Medicine action buttons

        const actions = document.createElement("div");

        actions.className = "medicine-actions";


        if (!medicine.taken) {

            const takenButton = document.createElement("button");

            takenButton.className = "btn-taken";

            takenButton.textContent = "Mark Taken";

            takenButton.type = "button";

            takenButton.addEventListener("click", () => {
                markTaken(medicine.id);
            });

            actions.appendChild(takenButton);
        }


        const deleteButton = document.createElement("button");

        deleteButton.className = "btn-delete";

        deleteButton.textContent = "❌";

        deleteButton.type = "button";

        deleteButton.setAttribute("aria-label", "Delete reminder");

        deleteButton.addEventListener("click", () => {
            deleteMedicine(medicine.id);
        });


        actions.appendChild(deleteButton);


        item.appendChild(details);

        item.appendChild(actions);

        list.appendChild(item);
    });
}


/* ==========================================
   3. ADD MEDICINE
========================================== */

async function addMedicine() {

    const nameInput =
        document.getElementById("medicineName");

    const timeInput =
        document.getElementById("medicineTime");

    const dosageInput =
        document.getElementById("medicineDosage");


    if (!nameInput || !timeInput) return;


    const name = nameInput.value.trim();

    const time = timeInput.value;

    const dosage = dosageInput
        ? dosageInput.value.trim()
        : "";


    // Validation

    if (!name || !time) {

        alert("Please fill in medicine name and time.");

        return;
    }


    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {

        alert("Please enter a valid time.");

        return;
    }


    const submitButton =
        document.querySelector("#medicineForm button[type='submit']");

    setButtonLoading(submitButton, true, "Adding...");

    try {

        const data = await apiRequest("POST", "/api/medicines", {
            name,
            dosage,
            time
        });

        if (data.medicine) {
            medicines.push(data.medicine);
        } else {
            await loadMedicines();
        }

        displayMedicines();

        // Clear form

        nameInput.value = "";

        timeInput.value = "";

        if (dosageInput) {
            dosageInput.value = "";
        }

    } catch (error) {

        console.error("Medicine saving error:", error);

        alert(error.message || "Unable to save medicine details.");

    } finally {

        setButtonLoading(submitButton, false);
    }
}


/* ==========================================
   4. MARK MEDICINE AS TAKEN
========================================== */

async function markTaken(id) {

    try {

        await apiRequest("PATCH", `/api/medicines/${id}`, {
            taken: true
        });

        const medicine = medicines.find((item) => item.id === id);

        if (medicine) {
            medicine.taken = true;
        }

        displayMedicines();

    } catch (error) {

        console.error("Mark taken error:", error);

        alert(error.message || "Unable to update the reminder.");
    }
}


/* ==========================================
   5. DELETE MEDICINE
========================================== */

async function deleteMedicine(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this reminder?"
    );

    if (!confirmed) return;


    try {

        await apiRequest("DELETE", `/api/medicines/${id}`);

        medicines = medicines.filter(
            (medicine) => medicine.id !== id
        );

        displayMedicines();

    } catch (error) {

        console.error("Delete medicine error:", error);

        alert(error.message || "Unable to delete the reminder.");
    }
}


/* ==========================================
   6. CHECK MEDICINE REMINDERS
========================================== */

function checkReminders() {

    const now = new Date();

    const currentTime =
        `${String(now.getHours()).padStart(2, "0")}:` +
        `${String(now.getMinutes()).padStart(2, "0")}`;


    medicines.forEach((medicine) => {

        if (
            medicine.time === currentTime &&
            !medicine.taken &&
            !notifiedIds.has(medicine.id)
        ) {

            if (
                "Notification" in window &&
                Notification.permission === "granted"
            ) {

                try {

                    new Notification("MediAI Reminder", {

                        body: `You have a scheduled reminder: ${medicine.name}`,

                        icon: "https://cdn-icons-png.flaticon.com/512/2965/2965879.png"

                    });

                } catch (error) {

                    console.error(
                        "Notification error:",
                        error
                    );
                }
            }

            notifiedIds.add(medicine.id);
        }
    });
}


/* ==========================================
   7. REQUEST NOTIFICATION PERMISSION
========================================== */

async function requestNotificationPermission() {

    if (!("Notification" in window)) {

        alert("Your browser does not support notifications.");

        return;
    }


    if (Notification.permission === "granted") {

        alert("Notifications are already enabled.");

        return;
    }


    if (Notification.permission === "denied") {

        alert(
            "Notifications are blocked in your browser settings."
        );

        return;
    }


    try {

        const permission =
            await Notification.requestPermission();


        if (permission === "granted") {

            alert("Notifications enabled successfully.");

        } else {

            alert("Notification permission was not granted.");
        }

    } catch (error) {

        console.error(
            "Notification permission error:",
            error
        );
    }
}


/* ==========================================
   8. INITIALIZE MEDICINE SYSTEM
========================================== */

async function initMedicinesPage() {

    await loadMedicines();

    displayMedicines();


    // Wire up the add-medicine form

    const form = document.getElementById("medicineForm");

    if (form) {

        form.addEventListener("submit", (event) => {

            event.preventDefault();

            addMedicine();
        });
    }


    // Check reminders every 30 seconds

    if (reminderInterval) {

        clearInterval(reminderInterval);
    }

    reminderInterval = setInterval(
        checkReminders,
        30000
    );
}


if (window.__authReady) {

    initMedicinesPage();

} else {

    document.addEventListener("auth:ready", initMedicinesPage, {
        once: true
    });
}
