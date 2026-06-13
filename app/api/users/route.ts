import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const users = await prisma.utilisateur.findMany({
      orderBy: { dateCreation: 'desc' },
      // 🛡️ SÉCURITÉ & RELATIONS : On choisit exactement ce qu'on envoie au front-end
      select: {
        idUtilisateur: true,
        nomComplet: true,
        email: true,
        role: true,
        actif: true,
        telephone: true,
        dateCreation: true,
        siteId: true,
        // On récupère uniquement le nom du site affilié
        site: {
          select: { nom: true }
        }
        // ❌ Notez que `motDePasseHash` n'est PAS sélectionné ici !
      }
    });
    
    return NextResponse.json(users);
    
  } catch (error) {
    console.error("Erreur API Users:", error);
    return NextResponse.json({ error: "Erreur lors de la lecture des utilisateurs" }, { status: 500 });
  }
}