import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma'; 

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  // ⚠️ Modification ici : params est maintenant tapé comme une Promise (Next.js 15)
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ⚠️ Et on doit l'attendre (await) avant de l'utiliser !
    const resolvedParams = await params;
    const siteId = parseInt(resolvedParams.id, 10);

    if (isNaN(siteId)) {
      return NextResponse.json(
        { error: "L'ID du site fourni est invalide" },
        { status: 400 }
      );
    }

    const equipements = await prisma.equipement.findMany({
      where: {
        siteId: siteId, 
      },
      orderBy: {
        idEquipement: 'asc' 
      }
    });

    return NextResponse.json(equipements);

  } catch (error) {
    console.error("Erreur API Machines (Equipements) :", error);
    return NextResponse.json(
      { error: "Erreur serveur lors de la récupération du matériel" },
      { status: 500 }
    );
  }
}