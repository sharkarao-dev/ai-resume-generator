import { z } from "zod";
import { isObjectId } from "../utils/object-id.js";

/** A MongoDB ID in a URL or body, e.g. objectId("Resume ID"). */
export const objectId = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .refine(isObjectId, { error: `${label} is not valid` })
    .meta({ pattern: "^[a-fA-F0-9]{24}$" });
