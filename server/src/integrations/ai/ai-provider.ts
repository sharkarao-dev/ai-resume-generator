/**
 * One request to an AI model for structured JSON output. Services describe what they need;
 * providers decide how to get it.
 */
export interface AiTask {
  /** Short name used in the AI request log, e.g. "generate-resume". */
  name: string;
  /** Rules the model must follow. */
  system: string;
  /** The data to work on. */
  prompt: string;
  /** JSON Schema the answer must follow. */
  schema: Record<string, unknown>;
  /** The answer the demo provider gives, built without any AI service. */
  demo: () => unknown;
}

export interface AiResult {
  /** The parsed JSON answer. Not yet checked: callers must validate it. */
  output: unknown;
  /** Tokens used, when the service reports it. */
  tokens?: number;
}

export interface AiProvider {
  /** "gemini" or "demo". */
  readonly name: string;
  readonly model: string;
  run(task: AiTask): Promise<AiResult>;
}

/**
 * Why an AI request failed. The kind decides what the user is told; the detail is for the
 * log only and must never contain resume content or the API key.
 */
export type AiFailureKind =
  "busy" | "unavailable" | "timeout" | "misconfigured" | "blocked" | "invalid_response";

export class AiServiceError extends Error {
  constructor(
    readonly kind: AiFailureKind,
    readonly detail: string,
  ) {
    super(`AI request failed (${kind}): ${detail}`);
    this.name = "AiServiceError";
  }
}
