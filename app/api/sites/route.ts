import { NextResponse } from 'next/server';
import { EtatEquipement, StatutTicket } from '@prisma/client';
import prisma from '@/lib/prisma';

// 🔴 TRÈS IMPORTANT : Désactive le cache pour que la liste/carte se mette à jour instantanément
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 1. Récupérer tous les sites avec le compte de leurs équipements ET les tickets actifs
    const sites = await prisma.site.findMany({
      include: {
        equipements: {
          select: {
            idEquipement: true,
            etat: true,
          }
        },
        // NOUVEAU : Récupération des utilisateurs du site et de leurs tickets
        utilisateurs: {
          select: {
            ticketsCrees: {
              where: {
                // On ne compte que les tickets qui ne sont ni résolus, ni fermés
                statut: {
                  notIn: [StatutTicket.RESOLU, StatutTicket.FERME]
                }
              },
              select: {
                idTicket: true
              }
            }
          }
        },
        _count: {
          select: {
            equipements: true // Compte automatiquement le nombre d'équipements
          }
        }
      },
      orderBy: { nom: 'asc' } // Tri par ordre alphabétique
    });

    // 2. Transformer les données pour le Frontend (Dashboard et Carte)
    const sitesFormates = sites.map(site => {
      
      // Calculer les compteurs de santé des équipements pour ce site
      let pannes = 0;
      let enService = 0;
      let autres = 0;

      site.equipements.forEach(eq => {
        if (eq.etat === EtatEquipement.EN_REPARATION || eq.etat === EtatEquipement.PERDU_VOLE) pannes++;
        else if (eq.etat === EtatEquipement.EN_SERVICE) enService++;
        else autres++;
      });

      // NOUVEAU : Calculer le nombre total de tickets actifs pour ce site
      const ticketCount = site.utilisateurs.reduce((total, user) => {
        return total + user.ticketsCrees.length;
      }, 0);

      // Déterminer le statut global du site (Basé sur le matériel, conservé pour vos autres vues)
      let statutSite = 'Opérationnel';
      if (pannes > 0 && enService === 0) statutSite = 'Hors-ligne';
      else if (pannes > 0) statutSite = 'Partiel';

      return {
        idSite: site.idSite,
        nom: site.nom,
        typeSite: site.typeSite,
        latitude: site.latitude,
        longitude: site.longitude,
        totalEquipements: site._count.equipements,
        
        // C'EST CE CHAMP QUI FAIT CLIGNOTER LA CARTE
        ticketCount: ticketCount, 
        
        // Données ajoutées pour d'éventuelles cartes (Map) ou affichages détaillés
        statistiques: {
          enService,
          pannes,
          autres
        },
        statut: statutSite
      };
    });

    return NextResponse.json(sitesFormates);

  } catch (error) {
    console.error('Erreur API Sites:', error);
    return NextResponse.json({ error: 'Erreur lors de la récupération des sites' }, { status: 500 });
  }
}