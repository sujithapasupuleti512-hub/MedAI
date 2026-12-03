
/* ==========================================
   MEDAI - HEALTH CHARTS
========================================== */


/* ==========================================
   1. GET LAST 7 DAYS
========================================== */

function getLast7Days() {

    const days = [];

    for (let i = 6; i >= 0; i--) {

        const date = new Date();

        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - i);

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        days.push(`${year}-${month}-${day}`);
    }

    return days;
}


/* ==========================================
   2. GET HISTORY VALUE
========================================== */

function getHistoryValue(history, type, date, fallback = 0) {

    const value = history?.[type]?.[date];

    if (
        value === undefined ||
        value === null ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return fallback;
    }

    return Number(value);
}


/* ==========================================
   4. CHART DEFAULT OPTIONS
========================================== */

function getChartDefaults() {

    return {

        responsive: true,

        maintainAspectRatio: false,

        plugins: {

            legend: {
                display: false
            },

            tooltip: {
                enabled: true
            }
        },

        scales: {

            y: {
                beginAtZero: true,

                grid: {
                    color: "#eef6ff"
                }
            },

            x: {
                grid: {
                    display: false
                }
            }
        }
    };
}


/* ==========================================
   5. DESTROY OLD CHARTS
========================================== */

function destroyExistingChart(canvas) {

    const existingChart = Chart.getChart(canvas);

    if (existingChart) {
        existingChart.destroy();
    }
}


/* ==========================================
   6. INITIALIZE HEALTH CHARTS
========================================== */

function initHealthCharts() {

    const waterCanvas =
        document.getElementById("waterChart");

    const sleepCanvas =
        document.getElementById("sleepChart");

    const bmiCanvas =
        document.getElementById("bmiChart");


    // Check whether dashboard chart elements exist

    if (!waterCanvas || !sleepCanvas || !bmiCanvas) {
        return;
    }


    // Check Chart.js availability

    if (typeof Chart === "undefined") {

        console.error(
            "Chart.js is not loaded. Please check your script link."
        );

        return;
    }


    // Load health history

    const history = getHealthHistory();

    const dates = getLast7Days();


    // Create chart labels

    const labels = dates.map(date => {

        const dateObj = new Date(`${date}T00:00:00`);

        return dateObj.toLocaleDateString("en-US", {
            weekday: "short"
        });
    });


    // Prepare chart data

    const waterData = dates.map(date =>
        getHistoryValue(history, "water", date, 0)
    );


    const sleepData = dates.map(date =>
        getHistoryValue(history, "sleep", date, 0)
    );


    const bmiData = dates.map(date =>
        getHistoryValue(history, "bmi", date, null)
    );


    // Chart options

    const chartDefaults = getChartDefaults();


    // Destroy existing charts before creating new ones

    [
        waterCanvas,
        sleepCanvas,
        bmiCanvas
    ].forEach(destroyExistingChart);


    /* ==================================
       WATER INTAKE CHART
    ================================== */

    new Chart(waterCanvas, {

        type: "bar",

        data: {

            labels: labels,

            datasets: [{

                label: "Glasses",

                data: waterData,

                backgroundColor: "rgba(37, 99, 235, 0.7)",

                borderColor: "#2563EB",

                borderRadius: 8
            }]
        },

        options: {

            ...chartDefaults,

            plugins: {

                ...chartDefaults.plugins,

                tooltip: {

                    callbacks: {

                        label: context =>
                            `${context.parsed.y} glasses`
                    }
                }
            },

            scales: {

                ...chartDefaults.scales,

                y: {

                    ...chartDefaults.scales.y,

                    title: {
                        display: true,
                        text: "Glasses"
                    }
                }
            }
        }
    });


    /* ==================================
       SLEEP TRACKING CHART
    ================================== */

    new Chart(sleepCanvas, {

        type: "line",

        data: {

            labels: labels,

            datasets: [{

                label: "Hours",

                data: sleepData,

                borderColor: "#10B981",

                backgroundColor: "rgba(16, 185, 129, 0.1)",

                fill: true,

                tension: 0.4,

                pointRadius: 4,

                pointHoverRadius: 6
            }]
        },

        options: {

            ...chartDefaults,

            plugins: {

                ...chartDefaults.plugins,

                tooltip: {

                    callbacks: {

                        label: context =>
                            `${context.parsed.y} hours`
                    }
                }
            },

            scales: {

                ...chartDefaults.scales,

                y: {

                    ...chartDefaults.scales.y,

                    title: {
                        display: true,
                        text: "Hours"
                    }
                }
            }
        }
    });


    /* ==================================
       BMI CHART
    ================================== */

    new Chart(bmiCanvas, {

        type: "line",

        data: {

            labels: labels,

            datasets: [{

                label: "BMI",

                data: bmiData,

                borderColor: "#ef4444",

                backgroundColor: "rgba(239, 68, 68, 0.1)",

                fill: true,

                tension: 0.4,

                spanGaps: true,

                pointRadius: 4
            }]
        },

        options: {

            ...chartDefaults,

            plugins: {

                ...chartDefaults.plugins,

                tooltip: {

                    callbacks: {

                        label: context => {

                            const value = context.parsed.y;

                            return value === null
                                ? "No data"
                                : `Recorded BMI: ${value}`;
                        }
                    }
                }
            },

            scales: {

                ...chartDefaults.scales,

                y: {

                    beginAtZero: false,

                    grid: {
                        color: "#eef6ff"
                    },

                    title: {
                        display: true,
                        text: "Recorded BMI"
                    }
                }
            }
        }
    });

}


/* ==========================================
   7. CHART ENTRY POINT
   Called by script.js once health data has
   been loaded from the backend.
========================================== */
