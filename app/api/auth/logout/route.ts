import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json(
    { message: 'Déconnexion réussie' },
    { status: 200 }
  );

  // Supprimer le cookie en le remplaçant par un cookie expiré
  response.cookies.set({
    name: 'srm_token',
    value: '',
    httpOnly: true,
    expires: new Date(0),
    path: '/',
  });

  return response;
}