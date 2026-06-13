import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { StatutTicket, Priorite } from "@prisma/client";
// ─── GET — list my tickets ────────────────────────────────────────────────────
export async function GET(request: NextRequest) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const statut = searchParams.get("statut") as StatutTicket | null;
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const skip = (page - 1) * limit;

  try {
    const where = {
      demandeurId: session!.id,
      ...(statut ? { statut } : {}),
    };

    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { dateCreation: "desc" },
        skip,
        take: limit,
        select: {
          idTicket: true,
          titre: true,
          description: true,
          statut: true,
          priorite: true,
          dateCreation: true,
          dateMiseAJour: true,
          dateResolution: true,
          equipement: {
            select: {
              codeInventaire: true,
              nomReseau: true,
              type: true,
            },
          },
          technicien: {
            select: {
              nomComplet: true,
              email: true,
            },
          },
          interventions: {
            orderBy: { dateCreation: "desc" },
            take: 1,
            select: {
              message: true,
              dateCreation: true,
              estResolution: true,
              author: { select: { nomComplet: true, role: true } },
            },
          },
        },
      }),
      prisma.ticket.count({ where }),
    ]);

    return NextResponse.json({
      tickets,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[GET /api/employee/tickets]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ─── POST — create a ticket ───────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  try {
    const body = await request.json();
    const { titre, description, priorite, equipementId } = body;

    // Validation
    if (!titre?.trim() || !description?.trim()) {
      return NextResponse.json(
        { error: "Titre and description are required" },
        { status: 400 }
      );
    }

    const validPriorities: Priorite[] = ["BASSE", "MOYENNE", "HAUTE", "CRITIQUE"];
    if (priorite && !validPriorities.includes(priorite)) {
      return NextResponse.json({ error: "Invalid priority" }, { status: 400 });
    }

    // If equipementId provided, verify it belongs to this user
    if (equipementId) {
      const equip = await prisma.equipement.findFirst({
        where: { idEquipement: equipementId, utilisateurId: session!.id },
      });
      if (!equip) {
        return NextResponse.json(
          { error: "Equipment not found or not assigned to you" },
          { status: 404 }
        );
      }
    }

    const ticket = await prisma.ticket.create({
      data: {
        titre: titre.trim(),
        description: description.trim(),
        priorite: (priorite as Priorite) || "MOYENNE",
        statut: "NOUVEAU",
        demandeurId: session!.id,
        ...(equipementId ? { equipementId } : {}),
      },
      select: {
        idTicket: true,
        titre: true,
        statut: true,
        priorite: true,
        dateCreation: true,
      },
    });

    // Audit log
    await prisma.journalAudit.create({
      data: {
        action: "CRÉATION",
        entite: "TICKET",
        details: JSON.stringify({ ticketId: ticket.idTicket, titre: ticket.titre }),
        ticketId: ticket.idTicket,
      },
    });

    return NextResponse.json(ticket, { status: 201 });
  } catch (error) {
    console.error("[POST /api/employee/tickets]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}