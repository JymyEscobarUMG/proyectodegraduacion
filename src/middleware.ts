import { NextResponse, NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const COOKIE = process.env.AUTH_COOKIE || 'app_session';
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-secret');

// Rutas públicas: login y APIs de auth, assets, etc.
const PUBLIC = [
  '/login',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/logout',
  '/api/auth/me',
  '/favicon.ico',
  '/_next', '/public'
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Permitir públicas
  if (PUBLIC.some(p => pathname.startsWith(p))) return NextResponse.next();

  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return NextResponse.redirect(new URL('/login', req.url));

  try {
    await jwtVerify(token, secret);
    return NextResponse.next();
  } catch {
    const res = NextResponse.redirect(new URL('/login', req.url));
    res.cookies.set(COOKIE, '', { path: '/', maxAge: 0 });
    return res;
  }
}

export const config = {
  // Aplica a todo excepto archivos estáticos
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
