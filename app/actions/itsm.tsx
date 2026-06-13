"use server";

import { cookies } from 'next/headers';
import { PrismaClient } from "@prisma/client";

// Initialisation de Prisma
// (Il est recommandé de l'importer depuis un fichier séparé comme lib/prisma.ts si tu en as un)
const prisma = new PrismaClient();

// ============================================================================
// 1. RÉCUPÉRATION DES DONNÉES DU DASHBOARD (SÉCURISÉ VIA TOKEN)
// ============================================================================
export async function getDashboardData() {
  // 1. Lire le token sécurisé envoyé par le navigateur (avec await pour Next.js 15)
  const cookieStore = await cookies();
  const token = cookieStore.get('srm_token')?.value;

  if (!token) {
    throw new Error("Non authentifié. Veuillez vous reconnecter.");
  }

  // 2. Décoder le JWT de manière robuste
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
  } catch (error) {
    throw new Error("Token corrompu ou illisible.");
  }

  if (!email) {
    throw new Error("Le token ne contient pas d'adresse email.");
  }

  // 3. Récupération de l'utilisateur VRAIMENT connecté via son email décodé
  const currentUser = await prisma.utilisateur.findUnique({
    where: { email: email },
    include: {
      site: true, // On inclut le site pour afficher "📍 Agence X"
    },
  });

  if (!currentUser) {
    throw new Error("Utilisateur introuvable dans la base de données.");
  }

  const userSiteId = currentUser.siteId;

  // Sécurité : Si le technicien n'est rattaché à aucun site, on renvoie des listes vides
  if (!userSiteId) {
    return {
      user: currentUser,
      tickets: [],
      inventory: []
    };
  }

  // 4. Récupération des données liées UNIQUEMENT au site de l'utilisateur
  const tickets = await prisma.ticket.findMany({
    where: {
      OR: [
        { demandeur: { siteId: userSiteId } },
        { equipement: { siteId: userSiteId } }
      ]
    },
    include: {
      equipement: true,
      demandeur: true,
      technicien: true,
      interventions: { 
        include: { author: true },
        orderBy: { dateCreation: 'asc' } // On trie les interventions par date
      }
    },
    orderBy: { dateCreation: 'desc' }
  });

  const inventory = await prisma.equipement.findMany({
    where: { siteId: userSiteId },
    orderBy: { idEquipement: 'desc' }
  });

  return { 
    user: currentUser, // On renvoie l'utilisateur dynamique au frontend
    tickets, 
    inventory 
  };
}

// ============================================================================
// 2. MISE À JOUR DU STATUT D'UN TICKET
// ============================================================================
export async function updateTicketStatus(ticketId: number, nouveauStatut: any, technicienId?: number) {
  try {
    const ticket = await prisma.ticket.update({
      where: { idTicket: ticketId },
      data: {
        statut: nouveauStatut,
        // Si un technicien prend en charge, on l'assigne au ticket
        ...(technicienId ? { technicienId: technicienId } : {}) 
      }
    });
    return { success: true, ticket };
  } catch (error) {
    console.error("Erreur lors de la mise à jour du ticket :", error);
    return { success: false, error: "Impossible de mettre à jour le ticket." };
  }
}

// ============================================================================
// 3. CRÉATION D'UNE INTERVENTION / NOTE
// ============================================================================
export async function createIntervention(ticketId: number, auteurId: number, message: string, estResolution: boolean = false) {
  try {
    const intervention = await prisma.intervention.create({
      data: {
        message: message,
        estResolution: estResolution,
        ticketId: ticketId,
        auteurId: auteurId
      }
    });

    // Si cette intervention résout le ticket, on met à jour le ticket en conséquence
    if (estResolution) {
      await prisma.ticket.update({
        where: { idTicket: ticketId },
        data: {
          statut: "RESOLU",
          dateResolution: new Date()
        }
      });
    }

    return { success: true, intervention };
  } catch (error) {
    console.error("Erreur lors de la création de l'intervention :", error);
    return { success: false, error: "Impossible de sauvegarder l'intervention." };
  }
}

// ============================================================================
// 4. DÉCONNEXION (CÔTÉ SERVEUR)
// ============================================================================
export async function logoutAction() {
  try {
    // Le serveur supprime officiellement le cookie HttpOnly (avec await pour Next 15)
    const cookieStore = await cookies();
    cookieStore.delete('srm_token');
    return { success: true };
  } catch (error) {
    console.error("Erreur lors de la suppression du cookie :", error);
    return { success: false };
  }
}
export async function createTicket(data: { titre: string, description: string, priorite: any, equipementId: number, demandeurId: number }) {
  try {
    const newTicket = await prisma.ticket.create({
      data: {
        titre: data.titre,
        description: data.description,
        statut: "NOUVEAU",
        priorite: data.priorite,
        equipementId: data.equipementId,
        demandeurId: data.demandeurId,
      },
      include: {
        equipement: { include: { site: true } },
        demandeur: true,
        technicien: { include: { site: true } },
        interventions: { include: { author: true }, orderBy: { dateCreation: 'asc' } }
      }
    });
    return { success: true, ticket: newTicket };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}