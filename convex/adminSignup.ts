import type { Value } from "convex/values";

export function adminPasswordProfile(params: Record<string, Value | undefined>) {
  const email = params.email;
  if (typeof email !== "string" || !email || email.length > 254) {
    throw new Error("Invalid credentials");
  }

  if (params.flow === "signUp") {
    const expected = process.env.ADMIN_SIGNUP_CODE;
    const code = params.setupCode;
    if (!expected || expected.length < 32 || typeof code !== "string" || code.length !== expected.length) {
      throw new Error("Account setup is unavailable");
    }
    let difference = 0;
    for (let index = 0; index < expected.length; index++) {
      difference |= expected.charCodeAt(index) ^ code.charCodeAt(index);
    }
    if (difference) throw new Error("Account setup is unavailable");
  }

  return { email };
}
