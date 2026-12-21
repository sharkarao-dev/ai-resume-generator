import { env } from "../../config/env.js";
import type { AiProvider } from "./ai-provider.js";
import { createDemoProvider } from "./demo.provider.js";
import { createGeminiProvider } from "./gemini.client.js";

export * from "./ai-provider.js";

let provider: AiProvider | undefined;

/** The provider chosen by AI_PROVIDER, created once. */
export function getAiProvider(): AiProvider {
  provider ??=
    env.AI_PROVIDER === "gemini"
      ? createGeminiProvider({
          apiKey: env.GEMINI_API_KEY,
          model: env.GEMINI_MODEL,
          timeoutMs: env.AI_TIMEOUT_MS,
          retryDelayMs: env.AI_RETRY_DELAY_MS,
        })
      : createDemoProvider();
  return provider;
}

/** Replaces the provider, for tests. Pass undefined to go back to the configured one. */
export function setAiProviderForTests(replacement: AiProvider | undefined) {
  provider = replacement;
}
