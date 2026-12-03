
/* ==========================================
   MEDIAI - SYMPTOM INFORMATION SYSTEM
========================================== */


/* ==========================================
   1. ANALYZE SYMPTOMS
========================================== */

async function analyzeSymptoms() {

    const symptomsInput =
        document.getElementById("symptomList");

    const durationInput =
        document.getElementById("symptomDuration");

    const severityInput =
        document.getElementById("symptomSeverity");

    const ageInput =
        document.getElementById("symptomAge");

    const resultBox =
        document.getElementById("symptomResult");

    const analyzeBtn =
        document.getElementById("analyzeBtn");


    // Check required elements

    if (
        !symptomsInput ||
        !durationInput ||
        !severityInput ||
        !ageInput ||
        !resultBox ||
        !analyzeBtn
    ) {
        console.error("Symptom form elements are missing.");

        return;
    }


    // Prevent duplicate requests

    if (analyzeBtn.disabled) return;


    // Get input values

    const symptoms = symptomsInput.value.trim();

    const duration = durationInput.value.trim();

    const severity = Number(severityInput.value);

    const age = Number(ageInput.value);


    /* ======================================
       2. VALIDATION
    ====================================== */

    if (!symptoms || !duration || !ageInput.value.trim()) {

        showFormError(
            "symptomError",
            "Please fill in symptoms, duration, and age."
        );

        return;
    }


    if (
        !Number.isInteger(age) ||
        age < 1 ||
        age > 120
    ) {

        showFormError(
            "symptomError",
            "Please enter a valid age."
        );

        return;
    }


    if (
        !Number.isInteger(severity) ||
        severity < 1 ||
        severity > 10
    ) {

        showFormError(
            "symptomError",
            "Please select a severity between 1 and 10."
        );

        return;
    }


    if (symptoms.length > 1000 || duration.length > 200) {

        showFormError(
            "symptomError",
            "Please keep your answers within the allowed length."
        );

        return;
    }


    showFormError("symptomError", "");


    /* ======================================
       3. LOADING STATE
    ====================================== */

    analyzeBtn.disabled = true;

    analyzeBtn.textContent = "Processing...";


    resultBox.innerHTML = "";


    const loading = document.createElement("div");

    loading.className =
        "bot-message typing-indicator fade-in";

    loading.textContent =
        "Preparing general health information...";


    resultBox.appendChild(loading);


    /* ======================================
       4. CALL SYMPTOM ANALYSIS API
    ====================================== */

    try {

        const data = await apiRequest("POST", "/api/symptoms", {
            symptoms,
            duration,
            severity,
            age
        });

        const reply = data.reply;


        if (
            typeof reply !== "string" ||
            !reply.trim()
        ) {

            throw new Error(
                "The AI returned an empty response."
            );
        }


        /* ==================================
           6. DISPLAY AI RESPONSE
        ================================== */

        resultBox.innerHTML = `

            <div class="symptom-result fade-in">

                <h3>🩺 MediAI - Health Information</h3>

                <div class="result-content">
                    ${formatAIResponse(reply)}
                </div>

                <p class="disclaimer">
                    ⚠️ This information is for general
                    educational purposes only. It is not
                    a medical diagnosis or a substitute
                    for professional medical care.
                    Please discuss health concerns with
                    a qualified healthcare professional.
                </p>

            </div>

        `;

    }


    /* ======================================
       7. ERROR HANDLING
    ====================================== */

    catch (error) {

        console.error(
            "Symptom analysis error:",
            error
        );


        resultBox.innerHTML = `

            <div class="symptom-result error fade-in">

                <p>
                    Unable to process your request.
                    Please try again later.
                </p>

            </div>

        `;
    }


    /* ======================================
       8. RESTORE BUTTON
    ====================================== */

    finally {

        analyzeBtn.disabled = false;

        analyzeBtn.textContent = "Analyze Symptoms";
    }

}


/* ==========================================
   9. INITIALIZE SYMPTOM FORM
========================================== */

document.addEventListener("DOMContentLoaded", () => {

    const form =
        document.getElementById("symptomForm");


    if (form) {

        form.addEventListener("submit", (event) => {

            event.preventDefault();

            analyzeSymptoms();

        });
    }

});
