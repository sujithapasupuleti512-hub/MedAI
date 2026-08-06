function logHealthData(type, value) {
    const today = new Date().toISOString().split("T")[0];
    const history = JSON.parse(localStorage.getItem("healthHistory") || "{}");
    if (!history[type]) history[type] = {};
    history[type][today] = value;
    localStorage.setItem("healthHistory", JSON.stringify(history));
}

function calculateBMI() {
    const weight = parseFloat(document.getElementById("weight").value);
    const height = parseFloat(document.getElementById("height").value);
    const result = document.getElementById("result");

    if (isNaN(weight) || isNaN(height)) {
        result.innerHTML = "Please enter Weight and Height";
        return;
    }

    const heightInMeters = height > 10 ? height / 100 : height * 0.3048;
    const bmi = weight / (heightInMeters * heightInMeters);

    let status = "";
    if (bmi < 18.5) status = "Underweight";
    else if (bmi < 25) status = "Normal";
    else if (bmi < 30) status = "Overweight";
    else status = "Obese";

    const bmiText = `${bmi.toFixed(1)} (${status})`;
    result.innerHTML = `BMI: ${bmiText}`;

    localStorage.setItem("bmiValue", bmi.toFixed(1));
    localStorage.setItem("bmiStatus", status);
    logHealthData("bmi", parseFloat(bmi.toFixed(1)));
    updateSummary();
}

function saveProfile() {
    const name = document.getElementById("name").value;
    const email = document.getElementById("email").value;
    const phone = document.getElementById("phone").value;
    const height = document.getElementById("height").value;
    const weight = document.getElementById("weight").value;

    localStorage.setItem("name", name);
    localStorage.setItem("email", email);
    localStorage.setItem("phone", phone);
    localStorage.setItem("height", height);
    localStorage.setItem("weight", weight);

    const users = getUsers();
    const sessionEmail = getSession();
    const userIndex = users.findIndex((u) => u.email === sessionEmail);
    if (userIndex !== -1) {
        users[userIndex].name = name;
        users[userIndex].phone = phone;
        saveUsers(users);
    }

    document.getElementById("savedMsg").innerHTML = "✅ Profile Saved Successfully!";
}

let medicines = JSON.parse(localStorage.getItem("medicines")) || [];

function displayMedicines() {
    const list = document.getElementById("medicineList");
    if (!list) return;
    list.innerHTML = "";
    medicines.forEach((medicine, index) => {
        list.innerHTML += `
        <li>
            💊 ${medicine.name} - ⏰ ${medicine.time}
            <button onclick="deleteMedicine(${index})">❌</button>
        </li>`;
    });
    updateSummary();
}

function addMedicine() {
    const name = document.getElementById("medicineName").value;
    const time = document.getElementById("medicineTime").value;
    if (name === "" || time === "") {
        alert("Please fill all fields");
        return;
    }
    medicines.push({ name, time, taken: false });
    localStorage.setItem("medicines", JSON.stringify(medicines));
    displayMedicines();
    document.getElementById("medicineName").value = "";
    document.getElementById("medicineTime").value = "";
}

function deleteMedicine(index) {
    medicines.splice(index, 1);
    localStorage.setItem("medicines", JSON.stringify(medicines));
    displayMedicines();
}

let reports = JSON.parse(localStorage.getItem("reports")) || [];

function displayReports() {
    const list = document.getElementById("reportList");
    if (!list) return;
    list.innerHTML = "";
    reports.forEach((report, index) => {
        list.innerHTML += `
        <li>
            📄 ${report}
            <button onclick="deleteReport(${index})">❌</button>
        </li>`;
    });
}

function uploadReport() {
    const file = document.getElementById("reportFile").files[0];
    if (!file) {
        alert("Please select a file");
        return;
    }
    reports.push(file.name);
    localStorage.setItem("reports", JSON.stringify(reports));
    displayReports();
    document.getElementById("reportFile").value = "";
}

function deleteReport(index) {
    reports.splice(index, 1);
    localStorage.setItem("reports", JSON.stringify(reports));
    displayReports();
}

let water = parseInt(localStorage.getItem("water"), 10) || 0;

function updateWater() {
    const count = document.getElementById("waterCount");
    if (!count) return;
    count.innerHTML = water + " Glasses";
    localStorage.setItem("water", water);
    logHealthData("water", water);
    updateSummary();
}

function addWater() {
    water++;
    updateWater();
    if (water === 8) {
        alert("🎉 Congratulations! Daily water goal completed.");
    }
}

function resetWater() {
    water = 0;
    updateWater();
}

function saveSleep() {
    const hours = parseFloat(document.getElementById("sleepHours").value);
    if (isNaN(hours) || hours <= 0) {
        alert("Please enter valid sleep hours");
        return;
    }
    localStorage.setItem("sleepHours", hours);
    logHealthData("sleep", hours);
    let msg = "";
    if (hours < 6) msg = "😴 You need more sleep.";
    else if (hours <= 8) msg = "✅ Healthy Sleep!";
    else msg = "😊 Good! Make sure your sleep schedule stays consistent.";
    document.getElementById("sleepResult").innerHTML = msg;
    updateSummary();
}

function updateSummary() {
    const bmiText = document.getElementById("bmiStatus");
    const waterText = document.getElementById("waterStatus");
    const sleepText = document.getElementById("sleepStatus");
    const medicineText = document.getElementById("medicineStatus");
    const apptText = document.getElementById("apptStatus");

    if (bmiText) {
        const bmiValue = localStorage.getItem("bmiValue");
        const bmiStatus = localStorage.getItem("bmiStatus");
        bmiText.textContent = bmiValue ? `${bmiValue} (${bmiStatus})` : "--";
    }
    if (waterText) {
        waterText.textContent = `${parseInt(localStorage.getItem("water"), 10) || 0} / 8 Glasses`;
    }
    if (sleepText) {
        sleepText.textContent = `${localStorage.getItem("sleepHours") || 0} Hours`;
    }
    if (medicineText) {
        medicineText.textContent = `${medicines.length} Added`;
    }
    if (apptText) {
        const appts = JSON.parse(localStorage.getItem("appointments") || "[]");
        const upcoming = appts.filter((a) => new Date(a.date + "T" + a.time) >= new Date());
        apptText.textContent = `${upcoming.length} Upcoming`;
    }
}

function loadProfileFields() {
    if (!document.getElementById("name")) return;
    document.getElementById("name").value = localStorage.getItem("name") || "";
    document.getElementById("email").value = localStorage.getItem("email") || "";
    document.getElementById("phone").value = localStorage.getItem("phone") || "";
    document.getElementById("height").value = localStorage.getItem("height") || "";
    document.getElementById("weight").value = localStorage.getItem("weight") || "";
}

function loadSleepField() {
    const sleepInput = document.getElementById("sleepHours");
    if (!sleepInput) return;
    const hours = localStorage.getItem("sleepHours");
    if (hours) sleepInput.value = hours;
}

function loadBMIResult() {
    const result = document.getElementById("result");
    if (!result) return;
    const bmiValue = localStorage.getItem("bmiValue");
    const bmiStatus = localStorage.getItem("bmiStatus");
    if (bmiValue) {
        result.innerHTML = `BMI: ${bmiValue} (${bmiStatus})`;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    displayMedicines();
    displayReports();
    updateWater();
    loadProfileFields();
    loadSleepField();
    loadBMIResult();
    updateSummary();

    const w = parseInt(localStorage.getItem("water"), 10);
    if (w) logHealthData("water", w);
    const s = localStorage.getItem("sleepHours");
    if (s) logHealthData("sleep", parseFloat(s));
    const b = localStorage.getItem("bmiValue");
    if (b) logHealthData("bmi", parseFloat(b));

    document.querySelectorAll(".fade-in-section").forEach((el, i) => {
        el.style.animationDelay = `${i * 0.1}s`;
    });
});
