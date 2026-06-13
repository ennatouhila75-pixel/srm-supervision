import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 🛡️ CORRECTION 1 : Ajouter TOUTES les nouvelles routes basées sur les rôles
const protectedRoutes = [
  '/employee', 
  '/technician', 
  '/manager', 
  '/ParkResponsible', 
  '/admin',
  '/map', 
  '/tickets', 
  '/inventory'
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // 1. Récupérer le token depuis les cookies (le nom correspond bien à l'API de login)
  const token = request.cookies.get('srm_token')?.value;

  // 2. Vérifier si l'utilisateur tente d'accéder à une route protégée
  const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route));

  // 3. Logique de redirection pour les non-connectés
  if (isProtectedRoute && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Empêcher un utilisateur DÉJÀ connecté de retourner sur la page de login
  if (pathname === '/login' && token) {
    try {
      // 🧠 ASTUCE PRO : On décode la partie 'payload' du JWT pour lire le rôle
      const payloadBase64 = token.split('.')[1];
      const decodedPayload = JSON.parse(atob(payloadBase64));
      const role = String(decodedPayload.role).toUpperCase();

      // On le renvoie vers la bonne page selon son rôle
      const roleRoutes: Record<string, string> = {
        'EMPLOYEE': '/employee',
        'TECHNICIAN': '/technician',
        'MANAGER': '/manager',
        'PARK_RESOPNSIBLE': '/ParkResponsible',
        'ADMINISTRATOR': '/admin'
      };

      const destination = roleRoutes[role] || '/employee'; // Fallback
      return NextResponse.redirect(new URL(destination, request.url));

    } catch (error) {
      // Si le token est malformé, on nettoie et on laisse sur la page login
      const response = NextResponse.next();
      response.cookies.delete('srm_token');
      return response;
    }
  }

  // 5. Protéger TOUTES les routes API (sauf auth)
  if (pathname.startsWith('/api/') && !pathname.startsWith('/api/auth/') && !token) {
    return NextResponse.json(
      { error: 'Accès API non autorisé. Token manquant.' }, 
      { status: 401 }
    );
  }

  // Si tout est ok, on laisse passer la requête
  return NextResponse.next();
}

// Configurer les chemins sur lesquels le middleware doit s'exécuter
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, fonts, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};