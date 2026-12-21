import { describe, expect, it } from "vitest";
import { containsPersonalInfo, isCommonPassword } from "../src/utils/common-passwords.js";

describe("common password check", () => {
  it.each(["password", "PASSWORD", "12345678", "qwerty123", "Pakistan786", "letmein!!"])(
    "flags %s",
    (password) => {
      expect(isCommonPassword(password)).toBe(true);
    },
  );

  it.each(["Kettle-Orbit-73", "dragonfly-meadow", "2026Sunshine", "xxxxxxxx"])(
    "allows %s",
    (password) => {
      expect(isCommonPassword(password)).toBe(false);
    },
  );
});

describe("personal information check", () => {
  const name = "Ali Raza";
  const email = "ali.raza@example.com";

  it("flags the email name", () => {
    expect(containsPersonalInfo("ALI.RAZA2026", name, email)).toBe(true);
  });

  it("flags a name part of four letters or more", () => {
    expect(containsPersonalInfo("razaRocks99", name, email)).toBe(true);
  });

  it("ignores name parts shorter than four letters", () => {
    expect(containsPersonalInfo("alibaba-forest-9", name, email)).toBe(false);
  });
});
