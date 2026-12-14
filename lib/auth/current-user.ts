import { getDevUserId } from "./dev-user";
import { getSupabaseServerSessionUser } from "./supabase-server";
import { getFamilySessionUser } from "./family-auth";

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Autenticação necessária.");
  }
}

export async function resolveCurrentUserId(input: {
  mode: "development" | "test" | "production";
  sessionUserId: string | null;
  devUserId: string;
}): Promise<string> {
  if (input.sessionUserId) return input.sessionUserId;
  if (input.mode !== "production") return input.devUserId;
  throw new AuthenticationRequiredError();
}

export async function requireCurrentUserId(): Promise<string> {
  const mode = (process.env.NODE_ENV ?? "development") as "development" | "test" | "production";

  const familySession = await getFamilySessionUser();
  if (familySession?.userId) {
    return familySession.userId;
  }

  const sessionUserId = await getSupabaseServerSessionUser();
  const devUserId = getDevUserId();

  return resolveCurrentUserId({
    mode,
    sessionUserId,
    devUserId,
  });
}
