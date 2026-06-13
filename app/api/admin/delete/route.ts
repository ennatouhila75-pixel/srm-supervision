import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const { entity, id } = body;

    if (!entity || !id) {
      return NextResponse.json(
        { error: "Missing entity or id" },
        { status: 400 }
      );
    }

    const numericId = Number(id);

    if (entity === 'user') {
      await prisma.utilisateur.delete({
        where: { idUtilisateur: numericId },
      });
    }

    else if (entity === 'site') {
      await prisma.site.delete({
        where: { idSite: numericId },
      });
    }

    else if (entity === 'equipement') {
      await prisma.equipement.delete({
        where: { idEquipement: numericId },
      });
    }

    else {
      return NextResponse.json(
        { error: "Unknown entity type" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Deleted successfully",
    });

  } catch (error: any) {
    console.error("DELETE ERROR:", error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot delete because this item is linked to other data.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}