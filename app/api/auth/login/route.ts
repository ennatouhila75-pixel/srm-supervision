import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma'; // 🛡️ CORRECTION : Utilise la connexion unique pour éviter le crash (Erreur 500)
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'secret_srm_2026';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();

    // 1. Trouver l'utilisateur dans la base
    const user = await prisma.utilisateur.findUnique({ where: { email } });
    if (!user || !user.actif) {
      return NextResponse.json({ error: "Identifiants invalides ou compte inactif" }, { status: 401 });
    }

    // 2. Vérifier le mot de passe
    const match = await bcrypt.compare(password, user.motDePasseHash);
    if (!match) {
      return NextResponse.json({ error: "Mot de passe incorrect" }, { status: 401 });
    }

    // 3. Créer le Jeton (Token)
    const token = jwt.sign(
      { id: user.idUtilisateur, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    // 4. Envoyer le jeton dans un Cookie sécurisé
    const response = NextResponse.json({ 
      success: true, 
      user: { nom: user.nomComplet, role: user.role } 
    });
    
    response.cookies.set('srm_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 8, // 8 heures
      path: '/',
    });

    return response;
  } catch (error) {
    console.error("ERREUR CRITIQUE LOGIN:", error); // Affichera la vraie erreur dans le terminal de VS Code
    return NextResponse.json({ error: "Erreur de connexion au serveur" }, { status: 500 });
  }
}