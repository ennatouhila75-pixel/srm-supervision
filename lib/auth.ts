// lib/auth.ts
import { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "srm-noc-secret-change-in-production"
);
const COOKIE_NAME = "srm_token";
// ─── TOKEN ───────────────────────────────────────────────────────────────────

export async function signToken(payload: {
  id: number;
  role: string;
  email: string;
}) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(SECRET);
}

export async function verifyToken(token: string) {
  const { payload } = await jwtVerify(token, SECRET);
  return payload as { id: number; role: string; email: string };
}

// ─── COOKIE HELPERS ──────────────────────────────────────────────────────────

export async function getSessionFromCookies() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    return await verifyToken(token);
  } catch {
    return null;
  }
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 8, // 8 hours
    path: "/",
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", { maxAge: 0, path: "/" });
}

// ─── MIDDLEWARE HELPER ────────────────────────────────────────────────────────

export async function requireAuth(
  request: NextRequest,
  allowedRoles?: string[]
) {
  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    return {
      session: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  try {
    const session = await verifyToken(token);

    if (allowedRoles && !allowedRoles.includes(session.role)) {
      return {
        session: null,
        error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
      };
    }

    return { session, error: null };
  } catch {
    return {
      session: null,
      error: NextResponse.json({ error: "Invalid token" }, { status: 401 }),
    };
  }
}

// ─── PASSWORD UTILS ───────────────────────────────────────────────────────────

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) =>
  bcrypt.compare(password, hash);