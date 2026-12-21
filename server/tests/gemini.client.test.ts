import { describe, expect, it } from "vitest";
import { AiServiceError, type AiTask } from "../src/integrations/ai/ai-provider.js";
import { createGeminiProvider } from "../src/integrations/ai/gemini.client.js";

const task: AiTask = {
  name: "test",
  system: "Follow the rules.",
  prompt: "Some data",
  schema: { type: "object", properties: { summary: { type: "string" } } },
  demo: () => ({}),
};

interface Call {
  url: string;
  init: RequestInit;
}

/** A fake fetch that records the request and answers with the given status and body. */
function fakeFetch(status: number, body: unknown) {
  const calls: Call[] = [];
  const fetch: typeof globalThis.fetch = (url, init) => {
    calls.push({ url: url instanceof Request ? url.url : url.toString(), init: init ?? {} });
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return Promise.resolve(new Response(text, { status }));
  };
  return { fetch, calls };
}

const answer = (text: string, extra: object = {}) => ({
  candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
  usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 30, totalTokenCount: 80 },
  ...extra,
});

const provider = (fetch: typeof globalThis.fetch, timeoutMs = 1000) =>
  createGeminiProvider({ apiKey: "test-key", model: "gemini-3.5-flash-lite", timeoutMs, fetch });

async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AiServiceError) return error.kind;
    throw error;
  }
  throw new Error("Expected the request to fail");
}

describe("Gemini client", () => {
  it("sends the task as a generateContent request for JSON", async () => {
    const { fetch, calls } = fakeFetch(200, answer('{"summary":"Hi"}'));
    await provider(fetch).run(task);

    const [call] = calls;
    expect(call?.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    );
    expect(call?.init.method).toBe("POST");
    expect(JSON.parse(call?.init.body as string)).toEqual({
      systemInstruction: { parts: [{ text: "Follow the rules." }] },
      contents: [{ role: "user", parts: [{ text: "Some data" }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: task.schema,
        temperature: 0.4,
      },
    });
  });

  it("sends the key in a header and never in the URL", async () => {
    const { fetch, calls } = fakeFetch(200, answer("{}"));
    await provider(fetch).run(task);

    expect((calls[0]?.init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
    expect(calls[0]?.url).not.toContain("test-key");
  });

  it("returns the parsed JSON and the tokens used", async () => {
    const { fetch } = fakeFetch(200, answer('{"summary":"Hi"}'));
    expect(await provider(fetch).run(task)).toEqual({ output: { summary: "Hi" }, tokens: 80 });
  });

  it("joins text parts and skips the model's thinking", async () => {
    const { fetch } = fakeFetch(200, {
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [
              { text: "Let me think", thought: true },
              { text: '{"summary":' },
              { text: '"Hi"}' },
            ],
          },
        },
      ],
    });
    expect((await provider(fetch).run(task)).output).toEqual({ summary: "Hi" });
  });

  it.each([
    [429, "busy"],
    [400, "misconfigured"],
    [401, "misconfigured"],
    [403, "misconfigured"],
    [404, "misconfigured"],
    [500, "unavailable"],
    [503, "unavailable"],
  ])("treats HTTP %i as %s", async (status, kind) => {
    const { fetch } = fakeFetch(status, { error: { code: status, message: "x" } });
    expect(await failure(provider(fetch).run(task))).toBe(kind);
  });

  it("treats a network failure as unavailable", async () => {
    const fetch = (() => Promise.reject(new TypeError("fetch failed"))) as typeof globalThis.fetch;
    expect(await failure(provider(fetch).run(task))).toBe("unavailable");
  });

  it("gives up after the timeout", async () => {
    const fetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason as Error);
        });
      })) as typeof globalThis.fetch;
    expect(await failure(provider(fetch, 20).run(task))).toBe("timeout");
  });

  it("reports a blocked prompt", async () => {
    const { fetch } = fakeFetch(200, { promptFeedback: { blockReason: "SAFETY" } });
    expect(await failure(provider(fetch).run(task))).toBe("blocked");
  });

  it.each(["SAFETY", "PROHIBITED_CONTENT", "SPII", "RECITATION"])(
    "reports an answer stopped for %s as blocked",
    async (finishReason) => {
      const { fetch } = fakeFetch(200, {
        candidates: [{ finishReason, content: { parts: [{ text: "{}" }] } }],
      });
      expect(await failure(provider(fetch).run(task))).toBe("blocked");
    },
  );

  it.each([
    ["an answer cut off at the token limit", { candidates: [{ finishReason: "MAX_TOKENS" }] }],
    ["no candidates", { candidates: [] }],
    ["text that is not JSON", answer("Here is your resume!")],
    ["a body that is not JSON", "<html>error</html>"],
  ])("treats %s as an invalid response", async (_label, body) => {
    const { fetch } = fakeFetch(200, body);
    expect(await failure(provider(fetch).run(task))).toBe("invalid_response");
  });

  it("never puts the key in an error message", async () => {
    const { fetch } = fakeFetch(401, { error: { message: "API key not valid: test-key" } });
    const error = await provider(fetch)
      .run(task)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AiServiceError);
    expect(String(error)).not.toContain("test-key");
    expect((error as AiServiceError).detail).not.toContain("test-key");
  });
});
