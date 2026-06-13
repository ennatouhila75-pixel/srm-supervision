// app/api/employee/me/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
export async function GET(request: NextRequest) {
  const { session, error } = await requireAuth(request, ["EMPLOYEE"]);
  if (error) return error;

  try {
    const user = await prisma.utilisateur.findUnique({
      where: { idUtilisateur: session!.id },
      select: {
        idUtilisateur: true,
        nomComplet: true,
        email: true,
        role: true,
        telephone: true,
        dateCreation: true,
        actif: true,
        site: {
          select: {
            idSite: true,
            nom: true,
            typeSite: true,
          },
        },
        equipements: {
          where: { etat: "EN_SERVICE" },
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
          },
          take: 1, // Primary device
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.actif) {
      return NextResponse.json({ error: "Account disabled" }, { status: 403 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("[GET /api/employee/me]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}