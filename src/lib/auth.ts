import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';

const secret = new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-secret');
const COOKIE = process.env.AUTH_COOKIE || 'app_session';

// payload mínimo que guardamos en el token
export type SessionPayload = {
  sub: string; // user id
  email: string;
  name: string;
  role: 'ADMIN' | 'USER';
};

export async function signSession(p: SessionPayload, days = 7) {
  const expSec = Math.floor(Date.now()/1000) + days*24*60*60;
  return await new SignJWT(p)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setExpirationTime(expSec)
    .setIssuedAt()
    .setSubject(p.sub)
    .sign(secret);
}

export async function verifySession(token: string) {
  const { payload } = await jwtVerify(token, secret);
  return payload as unknown as SessionPayload;
}

// Server Component / Route Handler (no en cliente)
export function setSessionCookie(token: string, maxAge = 60*60*24*7) {
  cookies().set({
    name: COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge
  });
}

export function clearSessionCookie() {
  cookies().set({
    name: COOKIE, value: '', path: '/', maxAge: 0
  });
}

export function readSessionCookie() {
  return cookies().get(COOKIE)?.value || null;
}
