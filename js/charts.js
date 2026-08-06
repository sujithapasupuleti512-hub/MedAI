function getLast7Days() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        days.push(d.toISOString().split("T")[0]);
    }
    return days;
}

function getHistoryValue(history, type, date, fallback = 0) {
    return history[type]?.[date] ?? fallback;
}

function initHealthCharts() {
    const waterCanvas = document.getElementById("waterChart");
    const sleepCanvas = document.getElementById("sleepChart");
    const bmiCanvas = document.getElementById("bmiChart");
    if (!waterCanvas || !sleepCanvas || !bmiCanvas) return;

    const history = JSON.parse(localStorage.getItem("healthHistory") || "{}");
    const labels = getLast7Days().map((d) => {
        const date = new Date(d + "T00:00:00");
        return date.toLocaleDateString("en-US", { weekday: "short" });
    });

    const waterData = getLast7Days().map((d) => getHistoryValue(history, "water", d, 0));
    const sleepData = getLast7Days().map((d) => getHistoryValue(history, "sleep", d, 0));
    const bmiData = getLast7Days().map((d) => getHistoryValue(history, "bmi", d, null));

    const chartDefaults = {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
            y: { beginAtZero: true, grid: { color: "#eef6ff" } },
            x: { grid: { display: false } }
        }
    };

    new Chart(waterCanvas, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Glasses",
                data: waterData,
                backgroundColor: "rgba(37, 99, 235, 0.7)",
                borderRadius: 8
            }]
        },
        options: chartDefaults
    });

    new Chart(sleepCanvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Hours",
                data: sleepData,
                borderColor: "#10B981",
                backgroundColor: "rgba(16, 185, 129, 0.1)",
                fill: true,
                tension: 0.4
            }]
        },
        options: chartDefaults
    });

    new Chart(bmiCanvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "BMI",
                data: bmiData,
                borderColor: "#ef4444",
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                fill: true,
                tension: 0.4,
                spanGaps: true
            }]
        },
        options: {
            ...chartDefaults,
            scales: {
                ...chartDefaults.scales,
                y: { beginAtZero: false, grid: { color: "#eef6ff" } }
            }
        }
    });
}

document.addEventListener("DOMContentLoaded", initHealthCharts);
