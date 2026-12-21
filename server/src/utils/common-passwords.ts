/**
 * Passwords and base words that appear at the top of public leaked-password lists, plus
 * local words likely for this app's users. Kept short on purpose: it blocks the most
 * predictable choices without an external download. Stored in lowercase.
 */
const COMMON_PASSWORDS = [
  // Number and keyboard patterns
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "1234567",
  "12341234",
  "87654321",
  "987654321",
  "11111111",
  "00000000",
  "88888888",
  "99999999",
  "123123123",
  "112233",
  "121212",
  "123321",
  "654321",
  "666666",
  "777777",
  "159753",
  "qwerty",
  "qwertyuiop",
  "qwerty123",
  "qwer1234",
  "asdfgh",
  "asdfghjkl",
  "zxcvbn",
  "zxcvbnm",
  "qazwsx",
  "1qaz2wsx",
  "zaq12wsx",
  "1q2w3e4r",
  "1q2w3e4r5t",
  "abc123",
  "abcd1234",
  "abcdefgh",
  "aaaaaaaa",
  // Words
  "password",
  "passw0rd",
  "p@ssw0rd",
  "password1",
  "password123",
  "pass",
  "letmein",
  "welcome",
  "admin",
  "administrator",
  "changeme",
  "default",
  "secret",
  "login",
  "access",
  "master",
  "iloveyou",
  "trustno1",
  "freedom",
  "whatever",
  "superman",
  "batman",
  "starwars",
  "pokemon",
  "minecraft",
  "dragon",
  "monkey",
  "shadow",
  "sunshine",
  "princess",
  "football",
  "baseball",
  "soccer",
  "hockey",
  "cricket",
  "killer",
  "hunter",
  "ranger",
  "buster",
  "tigger",
  "charlie",
  "michael",
  "jennifer",
  "jessica",
  "michelle",
  "ashley",
  "jordan",
  "daniel",
  "thomas",
  "robert",
  "andrew",
  "matthew",
  "joshua",
  "computer",
  "internet",
  "summer",
  "winter",
  "flower",
  "cheese",
  "pepper",
  "ginger",
  "maggie",
  "chelsea",
  "liverpool",
  "arsenal",
  "mustang",
  "harley",
  "thunder",
  "matrix",
  "loveyou",
  "lovely",
  "babygirl",
  "angel",
  "hello",
  "test",
  "guest",
  "qwertyui",
  // Local words
  "pakistan",
  "lahore",
  "karachi",
  "islamabad",
  "bahawalpur",
  "multan",
  "allah",
  "bismillah",
  "student",
  "university",
  "iub",
  // This app
  "resume",
  "myresume",
  "resumebuilder",
  "jobmatch",
];

const commonPasswords = new Set(COMMON_PASSWORDS);

/** Removes digits and symbols from the end, so "sunshine2026!" is checked as "sunshine". */
function baseWord(password: string): string {
  return password.replace(/[\d\W_]+$/u, "");
}

/** True for a listed password, or a listed word followed only by digits or symbols. */
export function isCommonPassword(password: string): boolean {
  const lower = password.toLowerCase();
  const base = baseWord(lower);
  return commonPasswords.has(lower) || (base.length >= 3 && commonPasswords.has(base));
}

/** True if the password contains the person's email name or a part of their name. */
export function containsPersonalInfo(password: string, name: string, email: string): boolean {
  const lower = password.toLowerCase();
  const emailName = email.toLowerCase().split("@")[0] ?? "";
  const nameParts = name.toLowerCase().split(/\s+/);
  return [emailName, ...nameParts].some((part) => part.length >= 4 && lower.includes(part));
}
