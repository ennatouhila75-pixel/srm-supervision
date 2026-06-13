// app/api/employee/device/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
export async function GET(request: NextRequest) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  try {
    const equipements = await prisma.equipement.findMany({
      where: { utilisateurId: session!.id },
      select: {
        idEquipement: true,
        codeInventaire: true,
        nomReseau: true,
        type: true,
        marque: true,
        modele: true,
        numSerie: true,
        adresseIP: true,
        adresseMAC: true,
        etat: true,
        dateAchat: true,
        dateGarantie: true,
        site: { select: { nom: true, typeSite: true } },
        tickets: {
          where: {
            statut: { notIn: ["RESOLU", "FERME"] },
          },
          select: { idTicket: true, titre: true, statut: true, priorite: true },
          orderBy: { dateCreation: "desc" },
          take: 5,
        },
      },
    });

    if (!equipements.length) {
      return NextResponse.json({ equipements: [], message: "No equipment assigned" });
    }

    return NextResponse.json({ equipements });
  } catch (error) {
    console.error("[GET /api/employee/device]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}