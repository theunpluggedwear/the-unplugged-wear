import { NextResponse, type NextRequest } from 'next/server';
import { createAuthProxy } from '@tuw/heart/next/proxy';
import { COOKIE_NAMES, verifyAccessToken } from '@tuw/heart/modules/auth/tokens';



const authGate = createAuthProxy({
  app: 'storefront',
  
  
  isProtected: (pathname) =>
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/checkout' ||
    (pathname.startsWith('/checkout/') && pathname !== '/checkout/success') ||
    pathname === '/demo-invoice' ||
    pathname.startsWith('/demo-invoice/'),
});


const GUEST_ONLY = new Set(['/login', '/register']);


function returnPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/account';
  const path = raw.split(/[?#]/, 1)[0] ?? raw;
  return GUEST_ONLY.has(path) ? '/account' : raw;
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname, searchParams } = request.nextUrl;
  if (GUEST_ONLY.has(pathname)) {
    
    
    const signedIn = verifyAccessToken(request.cookies.get(COOKIE_NAMES.storefront.access)?.value, 'storefront').ok;
    if (!signedIn) return NextResponse.next();
    return NextResponse.redirect(new URL(returnPath(searchParams.get('next')), request.url));
  }
  return authGate(request);
}

export const config = {
  matcher: [
    '/account',
    '/account/:path*',
    '/checkout',
    '/checkout/:path*',
    '/demo-invoice',
    '/demo-invoice/:path*',
    '/login',
    '/register',
  ],
};
