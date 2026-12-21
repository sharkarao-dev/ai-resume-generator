/**
 * Keyword normalisation and matching (SDD 7.3), shared by job analysis, scoring and
 * tailoring. Terms are compared as whole words after lowercasing, removing punctuation,
 * folding common spelling variants together ("Node.js", "NodeJS" and "node") and dropping
 * a plural "s", so "REST APIs" matches "REST API".
 */

/** Spelling variants of the same skill, mapped to one form. */
const ALIASES: Record<string, string> = {
  "node.js": "node",
  nodejs: "node",
  "react.js": "react",
  reactjs: "react",
  "vue.js": "vue",
  vuejs: "vue",
  "next.js": "next",
  nextjs: "next",
  "express.js": "express",
  expressjs: "express",
  "angular.js": "angular",
  angularjs: "angular",
  js: "javascript",
  ts: "typescript",
  postgres: "postgresql",
  mongo: "mongodb",
  k8s: "kubernetes",
  golang: "go",
  "c sharp": "c#",
  restful: "rest",
  "ci/cd": "cicd",
  "ci-cd": "cicd",
  "ms excel": "excel",
  "microsoft excel": "excel",
};

/** Words too common to show that two texts are about the same thing. */
const STOP_WORDS = new Set(
  (
    "a an and are as at be by for from has have in into is it its of on or our that the their " +
    "this to we will with you your who what when where which while within across using use " +
    "able ability work working strong good excellent experience knowledge understanding " +
    "skill skills including such other new team role job candidate responsible responsibility " +
    "ensure ensuring help helping various related etc also more years year plus must should"
  ).split(" "),
);

/** Lowercase words of a text, keeping characters that matter in skill names (c++, c#, .net). */
function words(text: string): string[] {
  return (
    text
      .toLowerCase()
      .replace(/[“”"'’`()[\]{}<>|;:!?,*•·–—]/g, " ")
      .match(/[a-z0-9+#./-]+/g) ?? []
  )
    .map((word) => {
      const trimmed = word.replace(/[./-]+$/, "");
      return trimmed === ".net" ? trimmed : trimmed.replace(/^[./-]+/, "");
    })
    .filter(Boolean);
}

function singular(word: string) {
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

function canonicalWords(text: string): string[] {
  const all = words(text);
  const joined = all.join(" ");
  if (ALIASES[joined]) return [ALIASES[joined]];
  // "frontend/backend" and "full-stack" are separate words unless the whole is a known skill.
  return all
    .flatMap((word) => ALIASES[word] ?? (/[/-]/.test(word) ? word.split(/[/-]+/) : word))
    .filter(Boolean)
    .map(singular);
}

/** The form a term is compared in, e.g. "Node.js" and "NodeJS" both become "node". */
export function normalizeTerm(term: string): string {
  return canonicalWords(term).join(" ");
}

/**
 * A rough word stem for comparing descriptions, so "developer", "development" and "developing"
 * meet at "develop", and "building" at "build". Only for word overlap (relevance and the
 * checks on phrases); skills are always matched exactly.
 */
export function stem(word: string): string {
  let current = word;
  // Repeated, so "engineering" and "engineer" both reach "engine".
  for (;;) {
    const suffix = ["ment", "ing", "ers", "er", "ed"].find(
      (ending) => current.endsWith(ending) && current.length - ending.length >= 4,
    );
    if (!suffix) break;
    current = current.slice(0, -suffix.length);
  }
  // "manage" and "manag(er)" meet without the final e.
  return current.length > 4 && current.endsWith("e") ? current.slice(0, -1) : current;
}

/** A text prepared for repeated matching. */
export interface SearchableText {
  readonly padded: string;
  /** Word stems, for measuring overlap. */
  readonly words: ReadonlySet<string>;
}

export function searchable(text: string): SearchableText {
  const all = canonicalWords(text);
  return { padded: ` ${all.join(" ")} `, words: new Set(all.map(stem)) };
}

/** Whether the text contains the term as whole words. */
export function containsTerm(text: SearchableText, term: string): boolean {
  const normalized = normalizeTerm(term);
  return normalized !== "" && text.padded.includes(` ${normalized} `);
}

/** Stems of the words that carry meaning in a phrase: no stop words, numbers or single letters. */
export function significantWords(text: string): string[] {
  return [
    ...new Set(
      canonicalWords(text)
        .filter((word) => word.length > 2 && !STOP_WORDS.has(word) && !/^\d+$/.test(word))
        .map(stem),
    ),
  ];
}

/** Share of the phrase's significant words that the text contains, from 0 to 1. */
export function wordCoverage(text: SearchableText, phrase: string): number {
  const wanted = significantWords(phrase);
  if (wanted.length === 0) return 0;
  return wanted.filter((word) => text.words.has(word)).length / wanted.length;
}

/** Removes repeated terms, comparing them in normalised form and keeping the first spelling. */
export function uniqueTerms(terms: readonly string[]): string[] {
  const seen = new Set<string>();
  return terms.filter((term) => {
    const key = normalizeTerm(term);
    if (key === "" || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
