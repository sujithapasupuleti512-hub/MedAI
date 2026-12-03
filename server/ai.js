/* ==========================================
   MEDIAI - AI INTEGRATION (Google Gemini)
   Text generation, multimodal image
   understanding and visual question answering.
========================================== */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

const GEMINI_TEXT_MODEL =
    process.env.GEMINI_TEXT_MODEL
    || process.env.GEMINI_MODEL
    || "gemini-2.0-flash";

const GEMINI_VISION_MODEL =
    process.env.GEMINI_VISION_MODEL
    || process.env.GEMINI_MODEL
    || "gemini-2.0-flash";

const GEMINI_API_BASE =
    process.env.GEMINI_API_BASE
    || "https://generativelanguage.googleapis.com/v1beta";

const REQUEST_TIMEOUT_MS = 30000;

/* ==========================================
   SYSTEM PROMPTS
========================================== */

const SYSTEM_PROMPTS = {
    chat: `
You are MediAI, a general health information assistant.

Your responsibilities:

1. Provide clear, accurate general health information.
2. Use simple and understandable language.
3. Never claim to diagnose a disease or medical condition.
4. Never prescribe medicines, dosages, or treatment plans.
5. Encourage users to consult qualified healthcare professionals.
6. For potentially urgent symptoms, advise prompt medical evaluation.
7. Do not create unnecessary fear.
8. Protect user privacy and do not request unnecessary personal details.

Always explain that your responses are educational information,
not a substitute for professional medical care.
`,

    symptoms: `
You are MediAI, a general health information assistant.

The user may provide symptoms and other health information.

Follow these rules:

1. Do not diagnose medical conditions.
2. Do not claim that a user definitely has a disease.
3. Explain possible general reasons for reported symptoms cautiously.
4. Do not prescribe medicines, dosages, or treatment plans.
5. Do not recommend stopping prescribed medicines.
6. Explain when professional medical evaluation may be needed.
7. If symptoms suggest an emergency, advise seeking immediate medical help.
8. Use empathetic, simple language.
9. Do not request unnecessary identifying information.

Organize your response under these headings:

- General Information
- Possible Explanations
- When to Seek Medical Help
- Important Note

Clearly state that this is not a medical diagnosis.
`,

    visual: `
You are MediAI, a vision assistant used only for evaluating synthetic,
fictional sample images created for AI testing.

Follow these rules:

1. Answer strictly based on what is visibly present in the image.
2. If information is not visible, clearly say it is not visible.
3. These images are fictional test samples; never give medical advice.
4. Keep the answer concise and factual.
5. Do not invent text or values that are not present in the image.
`
};

/* ==========================================
   LOW-LEVEL GEMINI CALL
========================================== */

class AIServiceError extends Error {
    constructor(message, status = 502) {
        super(message);
        this.name = "AIServiceError";
        this.status = status;
    }
}

function assertConfigured() {
    if (!GEMINI_API_KEY) {
        throw new AIServiceError(
            "AI service is not configured.",
            503
        );
    }
}

async function callGemini(model, payload) {
    assertConfigured();

    const url =
        `${GEMINI_API_BASE}/models/${model}:generateContent?key=${GEMINI_API_KEY}`;

    const controller = new AbortController();
    const timeout = setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT_MS
    );

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify(payload)
        });

        let data = null;

        try {
            data = await response.json();
        } catch {
            data = null;
        }

        if (!response.ok) {
            const detail = data?.error?.message || "unknown error";
            console.error(
                "Gemini API error:",
                response.status,
                detail
            );

            if (response.status === 429) {
                throw new AIServiceError(
                    "AI service is busy. Please try again shortly.",
                    429
                );
            }

            throw new AIServiceError(
                "AI service could not process your request.",
                502
            );
        }

        const text = (data?.candidates?.[0]?.content?.parts || [])
            .map((part) => part.text || "")
            .join("")
            .trim();

        if (!text) {
            throw new AIServiceError(
                "No response received from the AI service.",
                502
            );
        }

        return text;

    } catch (error) {
        if (error.name === "AbortError") {
            throw new AIServiceError(
                "AI request timed out. Please try again.",
                504
            );
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

/* ==========================================
   TEXT GENERATION
========================================== */

async function generateText({
    system,
    prompt,
    temperature = 0.4,
    maxOutputTokens = 1024
}) {
    return callGemini(GEMINI_TEXT_MODEL, {
        systemInstruction: {
            parts: [{ text: system }]
        },
        contents: [
            { parts: [{ text: prompt }] }
        ],
        generationConfig: {
            temperature,
            maxOutputTokens
        }
    });
}

/* ==========================================
   MULTIMODAL (IMAGE + TEXT) GENERATION
========================================== */

function parseImageDataUrl(dataUrl) {
    if (typeof dataUrl !== "string") return null;

    const match = dataUrl.match(
        /^data:(image\/(png|jpeg|jpg|webp|gif|bmp));base64,(.+)$/i
    );

    if (!match) return null;

    return {
        mimeType: match[1].toLowerCase().replace("image/jpg", "image/jpeg"),
        data: match[3]
    };
}

async function generateFromImage({
    system = SYSTEM_PROMPTS.visual,
    prompt,
    imageBase64,
    mimeType = "image/png",
    temperature = 0.2,
    maxOutputTokens = 512
}) {
    return callGemini(GEMINI_VISION_MODEL, {
        systemInstruction: {
            parts: [{ text: system }]
        },
        contents: [
            {
                parts: [
                    { text: prompt },
                    {
                        inlineData: {
                            mimeType,
                            data: imageBase64
                        }
                    }
                ]
            }
        ],
        generationConfig: {
            temperature,
            maxOutputTokens
        }
    });
}

/* ==========================================
   VISUAL QUESTION ANSWERING
========================================== */

async function answerVisualQuestion({ imageDataUrl, question }) {
    const image = parseImageDataUrl(imageDataUrl);

    if (!image) {
        throw new AIServiceError(
            "A valid image file is required.",
            400
        );
    }

    const prompt =
        `Question about the uploaded synthetic sample image:\n\n${question}\n\n` +
        `Answer only from what is visible. If the answer is not visible, ` +
        `state that it is not visible in the image.`;

    return generateFromImage({
        prompt,
        imageBase64: image.data,
        mimeType: image.mimeType
    });
}

/* ==========================================
   EXPORTS
========================================== */

module.exports = {
    SYSTEM_PROMPTS,
    AIServiceError,
    generateText,
    generateFromImage,
    answerVisualQuestion,
    parseImageDataUrl,
    isConfigured: () => Boolean(GEMINI_API_KEY),
    models: {
        text: GEMINI_TEXT_MODEL,
        vision: GEMINI_VISION_MODEL
    }
};
