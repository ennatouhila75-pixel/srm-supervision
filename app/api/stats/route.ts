import { NextResponse } from 'next/server';
import { StatutTicket, EtatEquipement } from '@prisma/client';
import prisma from '@/lib/prisma'; 

// 🔴 TRÈS IMPORTANT : Désactive le cache pour du Temps Réel sur le Dashboard
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [counts, priorityData, siteStats, recentLogs] = await Promise.all([
      // 1. Chiffres globaux (KPIs)
      prisma.$transaction([
        prisma.equipement.count(), // Total des équipements
        prisma.equipement.count({ 
          where: { 
            // On compte les pannes ET les équipements perdus
            etat: { in: [EtatEquipement.EN_REPARATION, EtatEquipement.PERDU_VOLE] } 
          } 
        }),
        prisma.ticket.count({ 
          where: { 
            // On compte les tickets qui NE SONT PAS résolus ou fermés
            statut: { notIn: [StatutTicket.RESOLU, StatutTicket.FERME] } 
          } 
        }),
        prisma.utilisateur.count({ where: { actif: true } }), // Seulement les opérateurs actifs
      ]),
      
      // 2. Répartition par priorité (Pour l'AreaChart)
      prisma.ticket.groupBy({
        by: ['priorite'],
        _count: { idTicket: true },
      }),
      
      // 3. Santé par site (Topologie / Optionnel pour de futures évolutions)
      prisma.site.findMany({
        include: {
          _count: { select: { equipements: true } },
          equipements: { select: { etat: true } }
        }
      }),
      
      // 4. Flux d'activité récent (Journal d'Audit)
      prisma.journalAudit.findMany({
        take: 8, // On prend les 8 dernières actions
        orderBy: { dateAction: 'desc' },
        include: { equipement: true, ticket: true } // On inclut les détails liés
      })
    ]);

    return NextResponse.json({
      summary: {
        totalEquipements: counts[0],
        totalPannes: counts[1],
        activeTickets: counts[2],
        totalUsers: counts[3]
      },
      priorityDistribution: priorityData,
      siteHealth: siteStats.map(s => ({
        name: s.nom,
        total: s._count.equipements,
        online: s.equipements.filter(e => e.etat === EtatEquipement.EN_SERVICE).length 
      })),
      recentActivity: recentLogs
    });
  } catch (error) {
    console.error("Erreur API Dashboard Stats:", error);
    return NextResponse.json({ error: "Erreur de calcul des KPIs" }, { status: 500 });
  }
}