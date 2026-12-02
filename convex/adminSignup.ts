import type { Value } from "convex/values";

export function adminPasswordProfile(params: Record<string, Value | undefined>) {
  const email = params.email;
  if (typeof email !== "string" || !email || email.length > 254) {
    throw new Error("Invalid credentials");
  }

  return { email };
}
