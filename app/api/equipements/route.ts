import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const equipements = await prisma.equipement.findMany({
      orderBy: { idEquipement: 'desc' },
      // On inclut les informations liées pour le tableau d'inventaire
      include: {
        site: { 
          select: { nom: true } 
        },
        utilisateur: { 
          select: { nomComplet: true } 
        }
      }
    });
    
    return NextResponse.json(equipements);
    
  } catch (error) {
    console.error("Erreur API Equipements:", error);
    return NextResponse.json({ error: "Erreur lors de la lecture des équipements" }, { status: 500 });
  }
}