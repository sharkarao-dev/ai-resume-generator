import { AiServiceError, getAiProvider, type AiTask } from "../integrations/ai/index.js";
import { AiRequestLog } from "../models/ai-request-log.model.js";
import { AppError } from "../utils/errors.js";

/** What the user is told for each kind of AI failure (SRS NFR005: meaningful, retryable). */
const FAILURE_MESSAGES = {
  busy: [503, "The AI service is busy right now. Please try again in a minute."],
  unavailable: [503, "The AI service is not available right now. Please try again."],
  timeout: [504, "The AI service took too long to answer. Please try again."],
  misconfigured: [503, "The AI service is not available right now. Please try again."],
  blocked: [
    422,
    "The AI service declined to write this content. Edit the text in your resume and try again.",
  ],
  invalid_response: [502, "The AI service gave an unusable answer. Please try again."],
} as const;

/**
 * Runs an AI task for a user: calls the provider, lets `use` check and convert the answer,
 * logs the request without any content, and turns failures into messages the user can act on.
 * `use` may throw AiServiceError("invalid_response") when the answer cannot be used.
 */
export async function runAiTask<T>(
  userId: string,
  task: AiTask,
  use: (output: unknown) => T,
): Promise<T & { provider: string; model: string }> {
  const provider = getAiProvider();
  const started = Date.now();
  const log = (status: "success" | "failed", extra: { tokens?: number; error?: string }) =>
    AiRequestLog.create({
      userId,
      requestType: task.name,
      provider: provider.name,
      model: provider.model,
      status,
      tokenEstimate: extra.tokens ?? null,
      durationMs: Date.now() - started,
      errorMessage: extra.error ?? null,
    });

  try {
    const result = await provider.run(task);
    const value = use(result.output);
    await log("success", { ...(result.tokens !== undefined && { tokens: result.tokens }) });
    return { ...value, provider: provider.name, model: provider.model };
  } catch (error) {
    if (!(error instanceof AiServiceError)) throw error;
    await log("failed", { error: `${error.kind}: ${error.detail}` });
    if (error.kind === "misconfigured") {
      console.error(`AI service is misconfigured: ${error.detail}`);
    }
    const [status, message] = FAILURE_MESSAGES[error.kind];
    throw new AppError(status, message);
  }
}
