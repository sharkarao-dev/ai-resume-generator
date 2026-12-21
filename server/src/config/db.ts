import mongoose from "mongoose";

export async function connectDatabase(uri: string, timeoutMs: number): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: timeoutMs });
  // Wait for unique indexes, so duplicate emails are rejected from the first request.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
