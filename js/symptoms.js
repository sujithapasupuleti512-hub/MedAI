async function analyzeSymptoms() {
    const symptoms = document.getElementById("symptomList").value.trim();
    const duration = document.getElementById("symptomDuration").value.trim();
    const severity = document.getElementById("symptomSeverity").value;
    const age = document.getElementById("symptomAge").value.trim();
    const resultBox = document.getElementById("symptomResult");
    const analyzeBtn = document.getElementById("analyzeBtn");

    if (!symptoms || !duration || !age) {
        showFormError("symptomError", "Please fill in symptoms, duration, and age.");
        return;
    }

    showFormError("symptomError", "");
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = "Analyzing...";

    resultBox.innerHTML = `
    <div class="bot-message typing-indicator fade-in">
        <span></span><span></span><span></span> Analyzing your symptoms...
    </div>`;

    const prompt = `Patient Information:
- Age: ${age}
- Symptoms: ${symptoms}
- Duration: ${duration}
- Severity (1-10): ${severity}

Please analyze these symptoms and provide helpful guidance.`;

    try {
        const reply = await askAI(prompt, "symptoms");
        resultBox.innerHTML = `
        <div class="symptom-result fade-in">
            <h3>🩺 AI Symptom Analysis</h3>
            <div class="result-content">${formatAIResponse(reply)}</div>
            <p class="disclaimer">⚠️ This is not a medical diagnosis. Please consult a healthcare professional for proper evaluation.</p>
        </div>`;
    } catch (error) {
        resultBox.innerHTML = `
        <div class="symptom-result error fade-in">
            <p>❌ ${escapeHtml(error.message)}</p>
        </div>`;
    }

    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "Analyze Symptoms";
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("symptomForm");
    if (form) {
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            analyzeSymptoms();
        });
    }
});
