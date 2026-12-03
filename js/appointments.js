
/* =================================
   MEDIAI - APPOINTMENTS
   Persisted on the backend via
   /api/appointments (authenticated).
================================= */

let appointments = [];


/* =================================
   LOAD APPOINTMENTS
================================= */

async function loadAppointments() {

    try {

        const data = await apiRequest("GET", "/api/appointments");

        appointments = Array.isArray(data.appointments)
            ? data.appointments
            : [];

    } catch (error) {

        console.error("Error loading appointments:", error);

        appointments = [];
    }

    return appointments;
}


/* =================================
   DISPLAY APPOINTMENTS
================================= */

function displayAppointments() {

    const list = document.getElementById("appointmentList");

    if (!list) return;

    list.innerHTML = "";

    const now = new Date();

    const upcoming = appointments
        .filter((appointment) => {

            const appointmentDate = new Date(
                `${appointment.date}T${appointment.time}`
            );

            return (
                !Number.isNaN(appointmentDate.getTime()) &&
                appointmentDate >= now
            );
        })
        .sort((a, b) => {

            const dateA = new Date(`${a.date}T${a.time}`);
            const dateB = new Date(`${b.date}T${b.time}`);

            return dateA - dateB;
        });

    if (upcoming.length === 0) {

        list.innerHTML =
            '<li class="empty-msg">No upcoming appointments.</li>';

        return;
    }

    upcoming.forEach((appt) => {

        const dateObj = new Date(
            `${appt.date}T${appt.time}`
        );

        const formatted = dateObj.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric"
        });

        const li = document.createElement("li");

        li.className = "appointment-item fade-in";

        const details = document.createElement("div");

        const doctor = document.createElement("strong");
        doctor.textContent = `🩺 ${appt.doctor}`;

        const date = document.createElement("span");
        date.textContent =
            `${appt.specialty} — ${formatted} at ${appt.time}`;

        const reason = document.createElement("small");
        reason.textContent = appt.reason;

        details.appendChild(doctor);
        details.appendChild(document.createElement("br"));
        details.appendChild(date);
        details.appendChild(document.createElement("br"));
        details.appendChild(reason);

        const cancelButton = document.createElement("button");

        cancelButton.className = "btn-delete";
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel";

        cancelButton.addEventListener("click", () => {
            cancelAppointment(appt.id);
        });

        li.appendChild(details);
        li.appendChild(cancelButton);

        list.appendChild(li);
    });
}


/* =================================
   BOOK APPOINTMENT
================================= */

async function bookAppointment() {

    const doctorInput = document.getElementById("apptDoctor");
    const specialtyInput = document.getElementById("apptSpecialty");
    const dateInput = document.getElementById("apptDate");
    const timeInput = document.getElementById("apptTime");
    const reasonInput = document.getElementById("apptReason");

    if (
        !doctorInput ||
        !specialtyInput ||
        !dateInput ||
        !timeInput ||
        !reasonInput
    ) {
        console.error("Appointment form elements not found.");
        return;
    }

    const doctor = doctorInput.value.trim();
    const specialty = specialtyInput.value;
    const date = dateInput.value;
    const time = timeInput.value;
    const reason = reasonInput.value.trim();

    // Validate empty fields
    if (!doctor || !specialty || !date || !time || !reason) {

        showFormError(
            "apptError",
            "Please fill in all fields."
        );

        return;
    }

    // Validate date and time
    const appointmentDate = new Date(`${date}T${time}`);

    if (Number.isNaN(appointmentDate.getTime())) {

        showFormError(
            "apptError",
            "Please select a valid date and time."
        );

        return;
    }

    if (appointmentDate <= new Date()) {

        showFormError(
            "apptError",
            "Please select a future date and time."
        );

        return;
    }

    // Clear previous errors
    showFormError("apptError", "");

    const submitButton =
        document.querySelector("#appointmentForm button[type='submit']");

    setButtonLoading(submitButton, true, "Booking...");

    try {

        const data = await apiRequest("POST", "/api/appointments", {
            doctor,
            specialty,
            date,
            time,
            reason
        });

        if (data.appointment) {
            appointments.push(data.appointment);
        } else {
            await loadAppointments();
        }

        displayAppointments();

        document.getElementById("appointmentForm").reset();

        const successMessage = document.getElementById("apptSuccess");

        if (successMessage) {

            successMessage.textContent =
                "✅ Appointment booked successfully!";

            setTimeout(() => {
                successMessage.textContent = "";
            }, 3000);
        }

    } catch (error) {

        console.error("Booking error:", error);

        showFormError(
            "apptError",
            error.message || "Unable to book the appointment."
        );

    } finally {

        setButtonLoading(submitButton, false);
    }
}


/* =================================
   CANCEL APPOINTMENT
================================= */

async function cancelAppointment(id) {

    const confirmed = confirm(
        "Are you sure you want to cancel this appointment?"
    );

    if (!confirmed) return;

    try {

        await apiRequest("DELETE", `/api/appointments/${id}`);

        appointments = appointments.filter(
            (appointment) => appointment.id !== id
        );

        displayAppointments();

    } catch (error) {

        console.error("Cancel error:", error);

        alert(error.message || "Unable to cancel the appointment.");
    }
}


/* =================================
   INITIALIZE APPOINTMENT PAGE
================================= */

async function initAppointmentsPage() {

    await loadAppointments();

    displayAppointments();

    const form = document.getElementById("appointmentForm");

    if (form) {

        form.addEventListener("submit", (event) => {

            event.preventDefault();

            bookAppointment();
        });
    }

    // Set minimum appointment date
    const dateInput = document.getElementById("apptDate");

    if (dateInput) {

        const today = new Date();

        const localDate = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        dateInput.min = localDate;
    }
}


if (window.__authReady) {

    initAppointmentsPage();

} else {

    document.addEventListener("auth:ready", initAppointmentsPage, {
        once: true
    });
}
