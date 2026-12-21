import { AiServiceError, type AiProvider, type AiResult, type AiTask } from "./ai-provider.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/** Finish reasons that mean the model stopped because of a content filter. */
const BLOCKED_FINISH_REASONS = new Set([
  "SAFETY",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
  "RECITATION",
]);

interface GeminiResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
  usageMetadata?: { totalTokenCount?: number };
}

export interface GeminiOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  /** Replaceable in tests, so they never call Google. */
  fetch?: typeof globalThis.fetch;
}

/** Maps an HTTP error status from the Gemini API to a failure kind. */
function failureFor(status: number): AiServiceError {
  if (status === 429) return new AiServiceError("busy", "Gemini rate limit or quota reached");
  // 400 covers an unknown model; 401 and 403 a missing, wrong or revoked key.
  if (status === 400 || status === 401 || status === 403 || status === 404) {
    return new AiServiceError("misconfigured", `Gemini rejected the request (HTTP ${status})`);
  }
  return new AiServiceError("unavailable", `Gemini answered HTTP ${status}`);
}

/**
 * Calls the Gemini REST API (generateContent) for JSON that follows the task's schema.
 * Uses fetch rather than Google's SDK, so the project adds no dependency for it.
 */
export function createGeminiProvider(options: GeminiOptions): AiProvider {
  const send = options.fetch ?? globalThis.fetch;
  const url = `${API_BASE}/${encodeURIComponent(options.model)}:generateContent`;

  async function run(task: AiTask): Promise<AiResult> {
    let response: Response;
    try {
      response = await send(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // In a header, not the URL, so the key never appears in logs of request addresses.
          "x-goog-api-key": options.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: task.system }] },
          contents: [{ role: "user", parts: [{ text: task.prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: task.schema,
            temperature: 0.4,
          },
        }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new AiServiceError("timeout", `No answer within ${options.timeoutMs} ms`);
      }
      throw new AiServiceError("unavailable", "Could not reach Gemini");
    }

    if (!response.ok) throw failureFor(response.status);

    const body = (await response.json().catch(() => undefined)) as GeminiResponse | undefined;
    if (!body) throw new AiServiceError("invalid_response", "Gemini answered with invalid JSON");

    const blockReason = body.promptFeedback?.blockReason;
    if (blockReason) throw new AiServiceError("blocked", `Prompt blocked: ${blockReason}`);

    const candidate = body.candidates?.[0];
    const finishReason = candidate?.finishReason ?? "missing";
    if (BLOCKED_FINISH_REASONS.has(finishReason)) {
      throw new AiServiceError("blocked", `Answer stopped: ${finishReason}`);
    }
    if (finishReason !== "STOP") {
      throw new AiServiceError("invalid_response", `Answer did not finish: ${finishReason}`);
    }

    // Thinking models may include their reasoning as parts marked "thought"; skip those.
    const text = (candidate?.content?.parts ?? [])
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("");

    let output: unknown;
    try {
      output = JSON.parse(text);
    } catch {
      throw new AiServiceError("invalid_response", "Answer was not valid JSON");
    }

    const tokens = body.usageMetadata?.totalTokenCount;
    return tokens === undefined ? { output } : { output, tokens };
  }

  return { name: "gemini", model: options.model, run };
}
