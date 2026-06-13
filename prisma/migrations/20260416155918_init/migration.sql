-- CreateEnum
CREATE TYPE "RoleSysteme" AS ENUM ('ADMINISTRATEUR', 'MANAGER_REGIONAL', 'SUPERVISEUR_LOCAL', 'TECHNICIEN');

-- CreateEnum
CREATE TYPE "StatutPC" AS ENUM ('EN_LIGNE', 'HORS_LIGNE', 'MAINTENANCE', 'INCONNU');

-- CreateEnum
CREATE TYPE "StatutReclamation" AS ENUM ('OUVERTE', 'AFFECTEE', 'EN_COURS', 'RESOLUE', 'CLOTUREE');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "motDePasse" TEXT NOT NULL,
    "role" "RoleSysteme" NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ville" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Ville_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Site" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "adresse" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "villeId" TEXT NOT NULL,

    CONSTRAINT "Site_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employe" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "departement" TEXT,
    "poste" TEXT,
    "email" TEXT,
    "telephone" TEXT,
    "siteId" TEXT NOT NULL,

    CONSTRAINT "Employe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ordinateur" (
    "id" TEXT NOT NULL,
    "nomReseau" TEXT NOT NULL,
    "adresseIP" TEXT NOT NULL,
    "adresseMAC" TEXT,
    "numeroSerie" TEXT,
    "statut" "StatutPC" NOT NULL DEFAULT 'INCONNU',
    "dernierHeartbeat" TIMESTAMP(3),
    "modele" TEXT,
    "ram" INTEGER,
    "os" TEXT,
    "siteId" TEXT NOT NULL,
    "employeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ordinateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reclamation" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "statut" "StatutReclamation" NOT NULL DEFAULT 'OUVERTE',
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateAffectation" TIMESTAMP(3),
    "dateResolution" TIMESTAMP(3),
    "dateCloture" TIMESTAMP(3),
    "ordinateurId" TEXT NOT NULL,
    "createurId" TEXT NOT NULL,
    "technicienId" TEXT,

    CONSTRAINT "Reclamation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Ordinateur_numeroSerie_key" ON "Ordinateur"("numeroSerie");

-- CreateIndex
CREATE UNIQUE INDEX "Ordinateur_employeId_key" ON "Ordinateur"("employeId");

-- AddForeignKey
ALTER TABLE "Site" ADD CONSTRAINT "Site_villeId_fkey" FOREIGN KEY ("villeId") REFERENCES "Ville"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employe" ADD CONSTRAINT "Employe_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ordinateur" ADD CONSTRAINT "Ordinateur_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ordinateur" ADD CONSTRAINT "Ordinateur_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "Employe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_ordinateurId_fkey" FOREIGN KEY ("ordinateurId") REFERENCES "Ordinateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
