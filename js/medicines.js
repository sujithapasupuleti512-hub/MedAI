let medicines = JSON.parse(localStorage.getItem("medicines")) || [];
let reminderInterval = null;

function displayMedicines() {
    const list = document.getElementById("medicineList");
    if (!list) return;
    list.innerHTML = "";

    if (medicines.length === 0) {
        list.innerHTML = '<li class="empty-msg">No medicines added yet.</li>';
        return;
    }

    medicines.forEach((medicine, index) => {
        const taken = medicine.taken ? "✅ Taken" : "⏰ Pending";
        list.innerHTML += `
        <li class="medicine-item fade-in">
            <div>
                <strong>💊 ${escapeHtml(medicine.name)}</strong><br>
                <span>⏰ ${medicine.time} — ${taken}</span>
            </div>
            <div class="medicine-actions">
                ${!medicine.taken ? `<button class="btn-taken" onclick="markTaken(${index})">Mark Taken</button>` : ""}
                <button class="btn-delete" onclick="deleteMedicine(${index})">❌</button>
            </div>
        </li>`;
    });
}

function addMedicine() {
    const name = document.getElementById("medicineName").value.trim();
    const time = document.getElementById("medicineTime").value;
    const dosage = document.getElementById("medicineDosage")?.value.trim() || "";

    if (!name || !time) {
        alert("Please fill in medicine name and time.");
        return;
    }

    medicines.push({ name, time, dosage, taken: false });
    localStorage.setItem("medicines", JSON.stringify(medicines));
    displayMedicines();

    document.getElementById("medicineName").value = "";
    document.getElementById("medicineTime").value = "";
    if (document.getElementById("medicineDosage")) {
        document.getElementById("medicineDosage").value = "";
    }
}

function markTaken(index) {
    medicines[index].taken = true;
    localStorage.setItem("medicines", JSON.stringify(medicines));
    displayMedicines();
}

function deleteMedicine(index) {
    medicines.splice(index, 1);
    localStorage.setItem("medicines", JSON.stringify(medicines));
    displayMedicines();
}

function resetDailyMedicines() {
    const today = new Date().toISOString().split("T")[0];
    const lastReset = localStorage.getItem("medicineLastReset");
    if (lastReset !== today) {
        medicines = medicines.map((m) => ({ ...m, taken: false }));
        localStorage.setItem("medicines", JSON.stringify(medicines));
        localStorage.setItem("medicineLastReset", today);
    }
}

function checkReminders() {
    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    medicines.forEach((medicine) => {
        if (medicine.time === currentTime && !medicine.taken && !medicine.notified) {
            if (Notification.permission === "granted") {
                new Notification("MediAI Medicine Reminder", {
                    body: `Time to take ${medicine.name}${medicine.dosage ? " (" + medicine.dosage + ")" : ""}`,
                    icon: "https://cdn-icons-png.flaticon.com/512/2965/2965879.png"
                });
            }
            medicine.notified = true;
            localStorage.setItem("medicines", JSON.stringify(medicines));
        }
    });
}

function requestNotificationPermission() {
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    resetDailyMedicines();
    displayMedicines();
    requestNotificationPermission();
    reminderInterval = setInterval(checkReminders, 30000);
});
