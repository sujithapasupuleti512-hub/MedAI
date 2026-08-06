let appointments = JSON.parse(localStorage.getItem("appointments")) || [];

function displayAppointments() {
    const list = document.getElementById("appointmentList");
    if (!list) return;
    list.innerHTML = "";

    const upcoming = appointments
        .map((a, index) => ({ ...a, index }))
        .filter((a) => new Date(a.date + "T" + a.time) >= new Date())
        .sort((a, b) => new Date(a.date + "T" + a.time) - new Date(b.date + "T" + b.time));

    if (upcoming.length === 0) {
        list.innerHTML = '<li class="empty-msg">No upcoming appointments.</li>';
        return;
    }

    upcoming.forEach((appt) => {
        const dateObj = new Date(appt.date + "T" + appt.time);
        const formatted = dateObj.toLocaleDateString("en-US", {
            weekday: "short", month: "short", day: "numeric"
        });
        list.innerHTML += `
        <li class="appointment-item fade-in">
            <div>
                <strong>🩺 ${escapeHtml(appt.doctor)}</strong><br>
                <span>${escapeHtml(appt.specialty)} — ${formatted} at ${appt.time}</span><br>
                <small>${escapeHtml(appt.reason)}</small>
            </div>
            <button class="btn-delete" onclick="cancelAppointment(${appt.index})">Cancel</button>
        </li>`;
    });
}

function bookAppointment() {
    const doctor = document.getElementById("apptDoctor").value.trim();
    const specialty = document.getElementById("apptSpecialty").value;
    const date = document.getElementById("apptDate").value;
    const time = document.getElementById("apptTime").value;
    const reason = document.getElementById("apptReason").value.trim();

    if (!doctor || !specialty || !date || !time || !reason) {
        showFormError("apptError", "Please fill in all fields.");
        return;
    }

    if (new Date(date + "T" + time) < new Date()) {
        showFormError("apptError", "Please select a future date and time.");
        return;
    }

    showFormError("apptError", "");
    appointments.push({ doctor, specialty, date, time, reason });
    localStorage.setItem("appointments", JSON.stringify(appointments));
    displayAppointments();

    document.getElementById("appointmentForm").reset();
    document.getElementById("apptSuccess").textContent = "✅ Appointment booked successfully!";
    setTimeout(() => {
        document.getElementById("apptSuccess").textContent = "";
    }, 3000);
}

function cancelAppointment(index) {
    if (confirm("Cancel this appointment?")) {
        appointments.splice(index, 1);
        localStorage.setItem("appointments", JSON.stringify(appointments));
        displayAppointments();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    displayAppointments();
    const form = document.getElementById("appointmentForm");
    if (form) {
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            bookAppointment();
        });
    }

    const dateInput = document.getElementById("apptDate");
    if (dateInput) {
        dateInput.min = new Date().toISOString().split("T")[0];
    }
});
