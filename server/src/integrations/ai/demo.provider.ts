import type { AiProvider, AiResult, AiTask } from "./ai-provider.js";

/**
 * Answers every task with the task's own demo answer, which services build from the user's
 * data with fixed rules. Needs no key and sends nothing outside the server, so the app can be
 * demonstrated offline (SDD section 8, "AI API Failure").
 */
export function createDemoProvider(): AiProvider {
  return {
    name: "demo",
    model: "demo",
    run: (task: AiTask): Promise<AiResult> => Promise.resolve({ output: task.demo() }),
  };
}
