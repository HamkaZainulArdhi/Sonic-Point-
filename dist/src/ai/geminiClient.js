import { GoogleGenerativeAI } from "@google/generative-ai";
import { emitProviderWarnings, resolveGeminiApiKey, } from "../providers/providerGateway.js";
let client = null;
function initializeClient() {
    if (client) {
        return client;
    }
    const resolved = resolveGeminiApiKey(process.cwd());
    emitProviderWarnings(resolved.warnings);
    const apiKey = resolved.value;
    if (!apiKey) {
        console.warn("⚠️  Gemini provider credential not configured in Sonic Point CLI storage. Run `sonic-point init` to enable AI payload generation.");
        return null;
    }
    try {
        client = new GoogleGenerativeAI(apiKey);
        return client;
    }
    catch (error) {
        console.error("Failed to initialize Gemini client:", error);
        return null;
    }
}
export async function askGemini(prompt) {
    const geminiClient = initializeClient();
    if (!geminiClient) {
        return null;
    }
    try {
        const model = geminiClient.getGenerativeModel({
            model: "gemini-2.5-flash",
        });
        const result = await model.generateContent({
            contents: [
                {
                    parts: [
                        {
                            text: prompt,
                        },
                    ],
                    role: "user",
                },
            ],
            generationConfig: {
                responseMimeType: "application/json",
            },
        });
        const response = result.response;
        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;
        return text || null;
    }
    catch (error) {
        console.error("Gemini API error:", error);
        return null;
    }
}
export function isGeminiAvailable() {
    const resolved = resolveGeminiApiKey(process.cwd());
    emitProviderWarnings(resolved.warnings);
    const hasKey = Boolean(resolved.value);
    if (!hasKey) {
        return false;
    }
    return true;
}
