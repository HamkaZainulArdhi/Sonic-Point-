import { askGemini, isGeminiAvailable } from "./geminiClient.js";
import { buildPayloadPrompt } from "./buildPrompt.js";
import { parseAIResponse, coercePayloadToSchema } from "./parseAIResponse.js";
import { generateFallbackPayload } from "./fallbackGenerator.js";
export async function generateRequestBody(options) {
    const { endpoint, schema } = options;
    if (!isGeminiAvailable()) {
        return {
            payload: generateFallbackPayload(schema),
            source: "fallback",
        };
    }
    // Try Gemini
    const prompt = buildPayloadPrompt(endpoint, schema);
    const aiResponse = await askGemini(prompt);
    if (!aiResponse) {
        return {
            payload: generateFallbackPayload(schema),
            source: "fallback",
        };
    }
    const parsed = parseAIResponse(aiResponse);
    if (!parsed) {
        return {
            payload: generateFallbackPayload(schema),
            source: "fallback",
        };
    }
    const coerced = coercePayloadToSchema(parsed, schema.properties);
    if (Object.keys(coerced).length === 0) {
        return {
            payload: generateFallbackPayload(schema),
            source: "fallback",
        };
    }
    return {
        payload: coerced,
        source: "gemini",
    };
}
