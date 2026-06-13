import { NextResponse } from 'next/server';
import { PrismaClient, StatutReclamation } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    const tickets = await prisma.reclamation.findMany({
      include: {
        pc: true,
        declareur: { select: { nomComplet: true } },
        technicien: { select: { nomComplet: true } }
      },
      orderBy: { dateCreation: 'desc' }
    });
    return NextResponse.json(tickets);
  } catch (error) {
    return NextResponse.json({ error: "Erreur lors du chargement des tickets" }, { status: 500 });
  }
}

// Route pour l'affectation et la mise à jour (PATCH)
export async function PATCH(req: Request) {
  try {
    const { id, statut, technicienId, noteCloture } = await req.json();
    
    const updated = await prisma.reclamation.update({
      where: { idReclamation: id },
      data: { 
        statut, 
        technicienId, 
        noteCloture,
        dateResolution: statut === StatutReclamation.Resolue ? new Date() : undefined
      }
    });
    
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: "Échec de la mise à jour" }, { status: 500 });
  }
}