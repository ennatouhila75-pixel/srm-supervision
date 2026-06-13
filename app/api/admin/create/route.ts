import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcrypt';

// ---------------------------------------------------------------------
// 1. CREATE (POST)
// ---------------------------------------------------------------------
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { entity, data } = body;

    if (!entity || !data) {
      return NextResponse.json({ error: "Missing entity or data" }, { status: 400 });
    }

    // -------------------- USER --------------------
    if (entity === 'user') {
      const hashedPassword = await bcrypt.hash(
        data.motDePasseInitial || 'srm2026',
        10
      );

      const user = await prisma.utilisateur.create({
        data: {
          nomComplet: data.nomComplet,
          email: data.email,
          role: data.role,
          telephone: data.telephone,
          siteId: data.siteId ? Number(data.siteId) : null,
          motDePasseHash: hashedPassword,
          actif: true,
        },
      });

      return NextResponse.json({ success: true, item: user });
    }

    // -------------------- SITE --------------------
    if (entity === 'site') {
      const site = await prisma.site.create({
        data: {
          nom: data.nom,
          typeSite: data.typeSite,
          latitude:
            typeof data.latitude === 'string'
              ? parseFloat(data.latitude)
              : data.latitude,
          longitude:
            typeof data.longitude === 'string'
              ? parseFloat(data.longitude)
              : data.longitude,
        },
      });

      return NextResponse.json({ success: true, item: site });
    }

    // -------------------- EQUIPEMENT --------------------
    if (entity === 'equipement') {
      const equipement = await prisma.equipement.create({
        data: {
          codeInventaire: data.codeInventaire,
          nomReseau: data.nomReseau || data.nom,
          type: data.type,
          marque: data.marque,
          adresseIP: data.adresseIP,
          etat: data.etat || 'EN_SERVICE',
          siteId: Number(data.siteId),
          utilisateurId: data.utilisateurId
            ? Number(data.utilisateurId)
            : null,
        },
      });

      return NextResponse.json({ success: true, item: equipement });
    }

    return NextResponse.json(
      { error: "Unknown entity" },
      { status: 400 }
    );

  } catch (error: any) {
    console.error("POST Error:", error);
    return NextResponse.json(
      { error: "Database insert error", details: error.message },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------
// 2. UPDATE (PUT)
// ---------------------------------------------------------------------
export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { entity, id, data } = body;

    if (!entity || !id || !data) {
      return NextResponse.json({ error: "Missing entity, id or data" }, { status: 400 });
    }

    // -------------------- USER --------------------
    if (entity === 'user') {
      const updateData: any = { ...data };

      if (data.motDePasseInitial) {
        updateData.motDePasseHash = await bcrypt.hash(
          data.motDePasseInitial,
          10
        );
        delete updateData.motDePasseInitial;
      }

      if (updateData.siteId) {
        updateData.siteId = Number(updateData.siteId);
      }

      const user = await prisma.utilisateur.update({
        where: { idUtilisateur: Number(id) },
        data: updateData,
      });

      return NextResponse.json({ success: true, item: user });
    }

    // -------------------- SITE --------------------
    if (entity === 'site') {
      const site = await prisma.site.update({
        where: { idSite: Number(id) },
        data: {
          nom: data.nom,
          typeSite: data.typeSite,
          latitude:
            typeof data.latitude === 'string'
              ? parseFloat(data.latitude)
              : data.latitude,
          longitude:
            typeof data.longitude === 'string'
              ? parseFloat(data.longitude)
              : data.longitude,
        },
      });

      return NextResponse.json({ success: true, item: site });
    }

    // -------------------- EQUIPEMENT --------------------
    if (entity === 'equipement') {
      const equipement = await prisma.equipement.update({
        where: { idEquipement: Number(id) },
        data: {
          ...data,
          siteId: Number(data.siteId),
          utilisateurId: data.utilisateurId
            ? Number(data.utilisateurId)
            : null,
        },
      });

      return NextResponse.json({ success: true, item: equipement });
    }

    return NextResponse.json(
      { error: "Unknown entity" },
      { status: 400 }
    );

  } catch (error: any) {
    console.error("PUT Error:", error);
    return NextResponse.json(
      { error: "Database update error", details: error.message },
      { status: 500 }
    );
  }
}