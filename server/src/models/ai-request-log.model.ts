import { model, Schema } from "mongoose";

/**
 * One record per AI request, for cost tracking and debugging (SDD section 5, AI_REQUEST_LOGS).
 * Holds no resume content, prompt or answer: only what happened.
 */
const aiRequestLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    requestType: { type: String, required: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    status: { type: String, enum: ["success", "failed"], required: true },
    tokenEstimate: { type: Number, default: null },
    durationMs: { type: Number, required: true },
    // A failure kind and a short technical reason, e.g. "busy: Gemini rate limit".
    errorMessage: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

aiRequestLogSchema.index({ userId: 1, createdAt: -1 });

export const AiRequestLog = model("AiRequestLog", aiRequestLogSchema);
