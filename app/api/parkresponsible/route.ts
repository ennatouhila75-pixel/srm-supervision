import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { cookies } from 'next/headers';

const prisma = new PrismaClient();

// =============================================================================
// 1. MÉTHODE GET : RÉCUPÉRATION DES DONNÉES DU SITE
// =============================================================================
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('srm_token')?.value;

    if (!token) {
      return NextResponse.json({ error: "Non authentifié. Aucun cookie trouvé." }, { status: 401 });
    }

    // Extraction de l'email du Token JWT (Payload)
    let email = null;
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join('')
      );
      const decodedPayload = JSON.parse(jsonPayload);
      email = decodedPayload.email;
    } catch (decodeError) {
      return NextResponse.json({ error: "Token corrompu ou illisible." }, { status: 400 });
    }

    if (!email) return NextResponse.json({ error: "Token invalide." }, { status: 400 });

    // Recherche de l'utilisateur et de son site
    const currentUser = await prisma.utilisateur.findUnique({
      where: { email: email },
      include: { site: true },
    });

    if (!currentUser || !currentUser.siteId) {
      return NextResponse.json({ error: "Accès refusé. Profil incomplet ou sans site rattaché." }, { status: 403 });
    }

    const mySiteId = currentUser.siteId;

    // A. TOUS les tickets du site (pour calcul stats : pannes, succès tech, MTTR)
    const tickets = await prisma.ticket.findMany({
      where: { 
        OR: [
          { equipement: { siteId: mySiteId } },
          { demandeur: { siteId: mySiteId } }
        ]
      },
      include: {
        equipement: { include: { site: true } },
        demandeur: true,
        technicien: { include: { site: true } },
        interventions: { include: { author: true }, orderBy: { dateCreation: 'asc' } }
      },
      orderBy: { dateCreation: 'desc' }
    });

    // B. Inventaire complet du site
    const inventory = await prisma.equipement.findMany({
      where: { siteId: mySiteId },
      include: { site: true, utilisateur: true },
      orderBy: { idEquipement: 'desc' }
    });

    // C. Liste des techniciens rattachés au site
    const technicians = await prisma.utilisateur.findMany({
      where: { 
        role: "TECHNICIAN", 
        siteId: mySiteId,
        actif: true 
      },
      include: { site: true }
    });

    return NextResponse.json({ 
      user: currentUser, 
      tickets, 
      inventory, 
      technicians 
    }, { status: 200 });

  } catch (error) {
    console.error("Erreur API ParkResponsible (GET):", error);
    return NextResponse.json({ error: "Erreur serveur lors de la récupération." }, { status: 500 });
  }
}

// =============================================================================
// 2. MÉTHODE POST : GESTION DES ACTIONS (DIAGNOSTIC, RÉASSIGNATION, MAINTENANCE)
// =============================================================================
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, ticketId, payload, authorId } = body;

    if (!action) return NextResponse.json({ error: "Action manquante." }, { status: 400 });

    // --- ACTION : PLANIFIER MAINTENANCE (SANS TICKET) ---
    if (action === 'PLAN_REPAIR') {
      const eqUpdated = await prisma.equipement.update({
        where: { idEquipement: payload.equipementId },
        data: { etat: "EN_REPARATION" }
      });
      return NextResponse.json({ success: true, equipement: eqUpdated });
    }

    // Pour les actions suivantes, le ticketId est obligatoire
    if (!ticketId) return NextResponse.json({ error: "ID Ticket manquant." }, { status: 400 });

    switch (action) {
      case 'ADD_DIAGNOSIS':
        const newDiag = await prisma.intervention.create({
          data: { ticketId, auteurId: authorId, message: payload.message, estResolution: false }
        });
        return NextResponse.json({ success: true, intervention: newDiag });

      case 'CHANGE_PRIORITY':
        const prioTicket = await prisma.ticket.update({
          where: { idTicket: ticketId },
          data: { priorite: payload.priorite }
        });
        return NextResponse.json({ success: true, ticket: prioTicket });

      case 'REASSIGN_TECHNICIAN':
        const reassignedTicket = await prisma.ticket.update({
          where: { idTicket: ticketId },
          data: { statut: "EN_COURS", technicienId: payload.technicienId }
        });
        return NextResponse.json({ success: true, ticket: reassignedTicket });

      case 'VALIDATE_RESOLUTION':
        const isAccepted = payload.decision === "accept";
        const messageVal = isAccepted 
          ? "[L2] Résolution validée par Responsable Parc. Ticket accepté." 
          : "[L2] Résolution rejetée — le technicien doit reprendre l'investigation.";
        
        await prisma.intervention.create({
          data: { ticketId, auteurId: authorId, message: messageVal, estResolution: isAccepted }
        });

        const validatedTicket = await prisma.ticket.update({
          where: { idTicket: ticketId },
          data: { 
            statut: isAccepted ? "RESOLU" : "EN_COURS", 
            ...(isAccepted ? { dateResolution: new Date() } : {}) 
          }
        });
        return NextResponse.json({ success: true, ticket: validatedTicket });

      case 'FORCE_CLOSE':
        await prisma.intervention.create({
          data: { ticketId, auteurId: authorId, message: "[L2] Ticket fermé de force par le Responsable Parc.", estResolution: true }
        });
        const closedTicket = await prisma.ticket.update({
          where: { idTicket: ticketId },
          data: { statut: "FERME", dateResolution: new Date() }
        });
        return NextResponse.json({ success: true, ticket: closedTicket });

      case 'ESCALATE_TO_MANAGER':
        const escIntervention = await prisma.intervention.create({
          data: { 
            ticketId, 
            auteurId: authorId, 
            message: "[L2→L3] Escalade vers Manager — Problème complexe nécessitant arbitrage budgétaire ou expertise externe.", 
            estResolution: false 
          }
        });
        return NextResponse.json({ success: true, intervention: escIntervention });

      default:
        return NextResponse.json({ error: "Action non reconnue." }, { status: 400 });
    }
  } catch (error) {
    console.error("Erreur API ParkResponsible (POST):", error);
    return NextResponse.json({ error: "Erreur lors de l'exécution de l'action." }, { status: 500 });
  }
}