import { GoogleGenAI } from "@google/genai";
import { parseGeminiSimulationResponse } from "@/lib/gemini-parser";
import {
  buildSimulationPrompt,
  SIMULATION_RESPONSE_SCHEMA,
} from "@/lib/gemini-schema";
import { buildDemoSimulation } from "@/lib/scenarios";
import type { SimulateRequestPayload, SimulationResult } from "@/types/analysis";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export { parseGeminiSimulationResponse };

/**
 * Executes a single structured JSON simulation via Google Gemini (@google/genai)
 * strictly on the server. Automatically falls back to Demo Mode if GEMINI_API_KEY
 * is not configured or if the upstream request fails.
 */
export async function runBlastRadiusSimulation(
  payload: SimulateRequestPayload
): Promise<SimulationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildDemoSimulation(payload);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: buildSimulationPrompt(payload),
      config: {
        responseMimeType: "application/json",
        responseSchema: SIMULATION_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return buildDemoSimulation(payload);
    }

    return parseGeminiSimulationResponse(rawText, payload.language, model);
  } catch {
    return buildDemoSimulation(payload);
  }
}
