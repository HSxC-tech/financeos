import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import crypto from "node:crypto";

const SESSION_COOKIE_NAME = "financeos_session";
const SESSION_SECRET = process.env.FAMILY_AUTH_SECRET || "financeos-family-secret-key-2026";
const DEFAULT_PASSWORD = process.env.FAMILY_AUTH_PASSWORD || "familia123";

type SessionPayload = {
  userId: string;
  name: string;
  createdAt: number;
};

function signData(data: string): string {
  const hmac = crypto.createHmac("sha256", SESSION_SECRET);
  hmac.update(data);
  return hmac.digest("hex");
}

export function createSessionToken(payload: SessionPayload): string {
  const json = JSON.stringify(payload);
  const base64 = Buffer.from(json, "utf-8").toString("base64url");
  const signature = signData(base64);
  return `${base64}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [base64, signature] = token.split(".");
    if (!base64 || !signature) return null;

    const expectedSignature = signData(base64);
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return null;
    }

    const json = Buffer.from(base64, "base64url").toString("utf-8");
    const payload = JSON.parse(json) as SessionPayload;
    return payload;
  } catch {
    return null;
  }
}

export async function getFamilySessionUser(): Promise<{ userId: string; name: string } | null> {
  try {
    const cookieStore = await cookies();
    const cookie = cookieStore.get(SESSION_COOKIE_NAME);
    if (!cookie?.value) return null;

    const session = verifySessionToken(cookie.value);
    if (!session) return null;

    return { userId: session.userId, name: session.name };
  } catch {
    return null;
  }
}

export async function loginWithFamilyCredentials(input: {
  name: string;
  password: string;
}): Promise<{ success: boolean; error?: string }> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    return { success: false, error: "Informe o seu primeiro nome." };
  }

  const expectedPassword = DEFAULT_PASSWORD;
  if (input.password !== expectedPassword) {
    return { success: false, error: "Senha incorreta. Tente novamente." };
  }

  // Gera um ID consistente baseado no primeiro nome
  const userSlug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "-") || "familia";
  const userId = `family-${userSlug}`;

  // Garante que o usuário existe no banco de dados
  await prisma.appUser.upsert({
    where: { id: userId },
    create: {
      id: userId,
      name: cleanName,
      email: `${userSlug}@familia.local`,
    },
    update: {
      name: cleanName,
    },
  });

  const token = createSessionToken({
    userId,
    name: cleanName,
    createdAt: Date.now(),
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 60, // 60 dias de validade
    path: "/",
  });

  return { success: true };
}

export async function logoutFamilySession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
