import type { Role } from "./roles";

// One synthetic account per role (two citizens, to show that one cannot see the other's deeds).
// Emails use the reserved .test domain, so they can never belong to a real person.
// Passwords are never written here: see DEMO_USER_PASSWORD in .env.local (`npm run users`).
export const DEMO_USERS: { email: string; name_bn: string; role: Role; owner_id?: number }[] = [
  // The first citizen is Anwar Hossain, holder of dag 141 (owner 20 in the seed): "who checked my land".
  { email: "citizen@demo.bhumisathi.test", name_bn: "আনোয়ার হোসেন (ডেমো নাগরিক)", role: "citizen", owner_id: 20 }, // prettier-ignore
  // The second citizen is Jamal Mia (owner 4), the buyer on dag 145: he applies for its mutation.
  { email: "citizen2@demo.bhumisathi.test", name_bn: "জামাল মিয়া (ডেমো ক্রেতা)", role: "citizen", owner_id: 4 }, // prettier-ignore
  { email: "officer@demo.bhumisathi.test", name_bn: "সাব-রেজিস্ট্রার (ডেমো কর্মকর্তা)", role: "officer" }, // prettier-ignore
  // The three offices that must all approve an ownership change (lib/auth/offices.ts).
  { email: "unionland@demo.bhumisathi.test", name_bn: "ইউনিয়ন ভূমি সহকারী কর্মকর্তা (ডেমো)", role: "officer" }, // prettier-ignore
  { email: "acland@demo.bhumisathi.test", name_bn: "সহকারী কমিশনার (ভূমি) (ডেমো)", role: "officer" }, // prettier-ignore
  { email: "admin@demo.bhumisathi.test", name_bn: "ডেমো প্রশাসক", role: "admin" },
  // One-click admin for judges (/demo/admin): can look at everything, cannot switch /docs off or
  // unlock accounts (see isJudgeDemo).
  { email: "judge-admin@demo.bhumisathi.test", name_bn: "বিচারক (ডেমো প্রশাসক)", role: "admin" }, // prettier-ignore
];

export const JUDGE_ADMIN_EMAIL = "judge-admin@demo.bhumisathi.test";

/** The judges' one-click admin: read-mostly, so a visitor cannot take the demo offline. */
export const isJudgeDemo = (user: { email: string } | null | undefined) =>
  user?.email === JUDGE_ADMIN_EMAIL;
