import { describe, expect, it } from "vitest";
import {
  containsTerm,
  normalizeTerm,
  searchable,
  significantWords,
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

  it("keeps meaningful words and drops common ones", () => {
    expect(significantWords("Build and maintain web applications with React for our team")).toEqual(
      ["build", "maintain", "web", "application", "react"],
    );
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
