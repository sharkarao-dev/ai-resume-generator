import { describe, expect, it } from "vitest";
import {
  containsTerm,
  normalizeTerm,
  searchable,
  significantWords,
  stem,
  uniqueTerms,
  wordCoverage,
} from "../src/services/keywords.js";

describe("keyword matching (SDD 7.3)", () => {
  it.each([
    ["Node.js", "node"],
    ["NodeJS", "node"],
    ["React.js", "react"],
    ["REST APIs", "rest api"],
    ["CI/CD", "cicd"],
    ["Postgres", "postgresql"],
    ["C++", "c++"],
    ["C#", "c#"],
    [".NET", ".net"],
    ["Full-Stack", "full stack"],
  ])("normalises %s to %s", (term, expected) => {
    expect(normalizeTerm(term)).toBe(expected);
  });

  const text = searchable(
    "Built REST APIs in NodeJS and React.js. Deployed with CI/CD on AWS. Used C++, C# and .NET. Frontend/backend work.",
  );

  it.each([
    "Node.js",
    "node",
    "React",
    "REST API",
    "ci-cd",
    "AWS",
    "C++",
    "C#",
    ".NET",
    "Frontend",
    "backend",
  ])("finds %s in its variants", (term) => {
    expect(containsTerm(text, term)).toBe(true);
  });

  it.each(["Java", "Express", "C", "net", "script", "Docker", ""])("does not find %s", (term) => {
    expect(containsTerm(text, term)).toBe(false);
  });

  it("matches whole words only", () => {
    expect(containsTerm(searchable("JavaScript developer"), "Java")).toBe(false);
    expect(containsTerm(searchable("Agile teams"), "Agile")).toBe(true);
  });

  it.each([
    ["developer", "development"],
    ["developing", "develop"],
    ["building", "build"],
    ["testing", "tester"],
    ["manager", "management"],
    ["engineer", "engineering"],
  ])("gives %s and %s the same stem", (a, b) => {
    expect(stem(a)).toBe(stem(b));
  });

  it.each(["order", "need", "node", "code", "user", "react", "data"])(
    "leaves the short word %s alone",
    (word) => {
      expect(stem(word)).toBe(word);
    },
  );

  it("matches skills exactly, without stems", () => {
    expect(containsTerm(searchable("Experienced tester"), "Testing")).toBe(false);
  });

  it("keeps meaningful words and drops common ones", () => {
    expect(significantWords("Build and maintain web applications with React for our team")).toEqual(
      ["build", "maintain", "web", "application", "react"],
    );
    expect(significantWords("Building and testing")).toEqual(["build", "test"]);
  });

  it("measures how much of a phrase a text covers", () => {
    const resume = searchable("Built web applications using React");
    expect(wordCoverage(resume, "Build web applications with React")).toBe(0.75);
    expect(wordCoverage(resume, "and the")).toBe(0);
  });

  it("removes repeats in any spelling and keeps the first", () => {
    expect(uniqueTerms(["Node.js", "NodeJS", "node", "React", "react.js", " "])).toEqual([
      "Node.js",
      "React",
    ]);
  });
});
