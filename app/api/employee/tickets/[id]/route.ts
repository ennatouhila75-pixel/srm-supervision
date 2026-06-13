// app/api/employee/tickets/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  const ticketId = parseInt(params.id);
  if (isNaN(ticketId)) {
    return NextResponse.json({ error: "Invalid ticket ID" }, { status: 400 });
  }

  try {
    const ticket = await prisma.ticket.findFirst({
      where: {
        idTicket: ticketId,
        demandeurId: session!.id, // Employees can only see their own tickets
      },
      include: {
        equipement: {
          select: {
            codeInventaire: true,
            nomReseau: true,
            type: true,
            marque: true,
            modele: true,
          },
        },
        technicien: {
          select: { nomComplet: true, email: true, telephone: true },
        },
        interventions: {
          orderBy: { dateCreation: "asc" },
          include: {
            author: {
              select: { nomComplet: true, role: true },
            },
          },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    return NextResponse.json(ticket);
  } catch (error) {
    console.error(`[GET /api/employee/tickets/${params.id}]`, error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// PATCH — employee can only update description when ticket is NOUVEAU
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  const ticketId = parseInt(params.id);
  if (isNaN(ticketId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

  try {
    const ticket = await prisma.ticket.findFirst({
      where: { idTicket: ticketId, demandeurId: session!.id },
    });

    if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

    const body = await request.json();

    // NOUVEAU : Si l'employé confirme la résolution
    if (body.action === "CONFIRMER_RESOLUTION") {
      if (ticket.statut !== "RESOLU") {
        return NextResponse.json({ error: "Le ticket n'est pas encore résolu" }, { status: 400 });
      }
      
      const updated = await prisma.ticket.update({
        where: { idTicket: ticketId },
        data: { statut: "FERME" },
        select: { idTicket: true, statut: true, dateMiseAJour: true },
      });
      return NextResponse.json(updated);
    }

    // ANCIEN CODE : Modification de la description (Seulement si NOUVEAU)
    if (ticket.statut !== "NOUVEAU") {
      return NextResponse.json({ error: "Modification impossible" }, { status: 409 });
    }

    const updated = await prisma.ticket.update({
      where: { idTicket: ticketId },
      data: { description: body.description?.trim() },
      select: { idTicket: true, description: true, dateMiseAJour: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error(`[PATCH /api/employee/tickets/${params.id}]`, error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}