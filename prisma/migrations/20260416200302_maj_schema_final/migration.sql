/*
  Warnings:

  - The values [OUVERTE,AFFECTEE,EN_COURS,RESOLUE,CLOTUREE] on the enum `StatutReclamation` will be removed. If these variants are still used in the database, this will fail.
  - The primary key for the `Reclamation` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `createurId` on the `Reclamation` table. All the data in the column will be lost.
  - You are about to drop the column `dateAffectation` on the `Reclamation` table. All the data in the column will be lost.
  - You are about to drop the column `dateCloture` on the `Reclamation` table. All the data in the column will be lost.
  - You are about to drop the column `id` on the `Reclamation` table. All the data in the column will be lost.
  - You are about to drop the column `ordinateurId` on the `Reclamation` table. All the data in the column will be lost.
  - The `technicienId` column on the `Reclamation` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `Site` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `Site` table. All the data in the column will be lost.
  - The primary key for the `Utilisateur` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `createdAt` on the `Utilisateur` table. All the data in the column will be lost.
  - You are about to drop the column `id` on the `Utilisateur` table. All the data in the column will be lost.
  - You are about to drop the column `motDePasse` on the `Utilisateur` table. All the data in the column will be lost.
  - You are about to drop the column `nom` on the `Utilisateur` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `Utilisateur` table. All the data in the column will be lost.
  - The primary key for the `Ville` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `Ville` table. All the data in the column will be lost.
  - You are about to drop the `Employe` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Ordinateur` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `dateMiseAJour` to the `Reclamation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `declareurId` to the `Reclamation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `pcId` to the `Reclamation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `priorite` to the `Reclamation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `dateMiseAJour` to the `Site` table without a default value. This is not possible if the table is not empty.
  - Added the required column `typeSite` to the `Site` table without a default value. This is not possible if the table is not empty.
  - Made the column `adresse` on table `Site` required. This step will fail if there are existing NULL values in that column.
  - Changed the type of `villeId` on the `Site` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `dateMiseAJour` to the `Utilisateur` table without a default value. This is not possible if the table is not empty.
  - Added the required column `motDePasseHash` to the `Utilisateur` table without a default value. This is not possible if the table is not empty.
  - Added the required column `nomComplet` to the `Utilisateur` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `role` on the `Utilisateur` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `dateMiseAJour` to the `Ville` table without a default value. This is not possible if the table is not empty.
  - Added the required column `region` to the `Ville` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "EtatPC" AS ENUM ('Fonctionnel', 'EnPanne', 'Maintenance', 'HorsLigne', 'Inconnu');

-- CreateEnum
CREATE TYPE "PrioriteReclamation" AS ENUM ('Faible', 'Moyenne', 'Haute', 'Critique');

-- CreateEnum
CREATE TYPE "RoleUtilisateur" AS ENUM ('Administrateur', 'Technicien', 'SuperviseurLocal', 'ManagerRegional');

-- AlterEnum
BEGIN;
CREATE TYPE "StatutReclamation_new" AS ENUM ('Ouverte', 'Assignee', 'EnCours', 'Resolue', 'Cloturee', 'Rejetee');
ALTER TABLE "Reclamation" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "Reclamation" ALTER COLUMN "statut" TYPE "StatutReclamation_new" USING ("statut"::text::"StatutReclamation_new");
ALTER TYPE "StatutReclamation" RENAME TO "StatutReclamation_old";
ALTER TYPE "StatutReclamation_new" RENAME TO "StatutReclamation";
DROP TYPE "StatutReclamation_old";
ALTER TABLE "Reclamation" ALTER COLUMN "statut" SET DEFAULT 'Ouverte';
COMMIT;

-- DropForeignKey
ALTER TABLE "Employe" DROP CONSTRAINT "Employe_siteId_fkey";

-- DropForeignKey
ALTER TABLE "Ordinateur" DROP CONSTRAINT "Ordinateur_employeId_fkey";

-- DropForeignKey
ALTER TABLE "Ordinateur" DROP CONSTRAINT "Ordinateur_siteId_fkey";

-- DropForeignKey
ALTER TABLE "Reclamation" DROP CONSTRAINT "Reclamation_createurId_fkey";

-- DropForeignKey
ALTER TABLE "Reclamation" DROP CONSTRAINT "Reclamation_ordinateurId_fkey";

-- DropForeignKey
ALTER TABLE "Reclamation" DROP CONSTRAINT "Reclamation_technicienId_fkey";

-- DropForeignKey
ALTER TABLE "Site" DROP CONSTRAINT "Site_villeId_fkey";

-- AlterTable
ALTER TABLE "Reclamation" DROP CONSTRAINT "Reclamation_pkey",
DROP COLUMN "createurId",
DROP COLUMN "dateAffectation",
DROP COLUMN "dateCloture",
DROP COLUMN "id",
DROP COLUMN "ordinateurId",
ADD COLUMN     "dateMiseAJour" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "declareurId" INTEGER NOT NULL,
ADD COLUMN     "idReclamation" SERIAL NOT NULL,
ADD COLUMN     "noteCloture" TEXT,
ADD COLUMN     "pcId" INTEGER NOT NULL,
ADD COLUMN     "priorite" "PrioriteReclamation" NOT NULL,
ALTER COLUMN "statut" SET DEFAULT 'Ouverte',
DROP COLUMN "technicienId",
ADD COLUMN     "technicienId" INTEGER,
ADD CONSTRAINT "Reclamation_pkey" PRIMARY KEY ("idReclamation");

-- AlterTable
ALTER TABLE "Site" DROP CONSTRAINT "Site_pkey",
DROP COLUMN "id",
ADD COLUMN     "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dateMiseAJour" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "idSite" SERIAL NOT NULL,
ADD COLUMN     "responsableSite" TEXT,
ADD COLUMN     "telephoneContact" TEXT,
ADD COLUMN     "typeSite" TEXT NOT NULL,
ALTER COLUMN "adresse" SET NOT NULL,
ALTER COLUMN "latitude" DROP NOT NULL,
ALTER COLUMN "longitude" DROP NOT NULL,
DROP COLUMN "villeId",
ADD COLUMN     "villeId" INTEGER NOT NULL,
ADD CONSTRAINT "Site_pkey" PRIMARY KEY ("idSite");

-- AlterTable
ALTER TABLE "Utilisateur" DROP CONSTRAINT "Utilisateur_pkey",
DROP COLUMN "createdAt",
DROP COLUMN "id",
DROP COLUMN "motDePasse",
DROP COLUMN "nom",
DROP COLUMN "updatedAt",
ADD COLUMN     "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dateMiseAJour" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "idUtilisateur" SERIAL NOT NULL,
ADD COLUMN     "motDePasseHash" TEXT NOT NULL,
ADD COLUMN     "nomComplet" TEXT NOT NULL,
ADD COLUMN     "telephone" TEXT,
DROP COLUMN "role",
ADD COLUMN     "role" "RoleUtilisateur" NOT NULL,
ADD CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("idUtilisateur");

-- AlterTable
ALTER TABLE "Ville" DROP CONSTRAINT "Ville_pkey",
DROP COLUMN "id",
ADD COLUMN     "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dateMiseAJour" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "idVille" SERIAL NOT NULL,
ADD COLUMN     "region" TEXT NOT NULL,
ALTER COLUMN "latitude" DROP NOT NULL,
ALTER COLUMN "longitude" DROP NOT NULL,
ADD CONSTRAINT "Ville_pkey" PRIMARY KEY ("idVille");

-- DropTable
DROP TABLE "Employe";

-- DropTable
DROP TABLE "Ordinateur";

-- DropEnum
DROP TYPE "RoleSysteme";

-- DropEnum
DROP TYPE "StatutPC";

-- CreateTable
CREATE TABLE "PC" (
    "idPC" SERIAL NOT NULL,
    "codeInventaire" TEXT NOT NULL,
    "nomMachine" TEXT NOT NULL,
    "numeroSerie" TEXT NOT NULL,
    "marque" TEXT NOT NULL,
    "modele" TEXT NOT NULL,
    "processeur" TEXT NOT NULL,
    "ramGo" INTEGER NOT NULL,
    "typeStockage" TEXT NOT NULL,
    "capaciteStockageGo" INTEGER NOT NULL,
    "systemeExploitation" TEXT NOT NULL,
    "adresseIP" TEXT,
    "adresseMAC" TEXT,
    "etat" "EtatPC" NOT NULL DEFAULT 'Inconnu',
    "dernierSignal" TIMESTAMP(3),
    "etatAntivirus" TEXT,
    "departement" TEXT,
    "utilisateurAffecte" TEXT,
    "dateAchat" DATE,
    "dateFinGarantie" DATE,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateMiseAJour" TIMESTAMP(3) NOT NULL,
    "siteId" INTEGER NOT NULL,

    CONSTRAINT "PC_pkey" PRIMARY KEY ("idPC")
);

-- CreateTable
CREATE TABLE "JournalEtatPC" (
    "idJournal" SERIAL NOT NULL,
    "ancienEtat" "EtatPC" NOT NULL,
    "nouvelEtat" "EtatPC" NOT NULL,
    "source" TEXT NOT NULL,
    "note" TEXT,
    "dateEnregistrement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pcId" INTEGER NOT NULL,

    CONSTRAINT "JournalEtatPC_pkey" PRIMARY KEY ("idJournal")
);

-- CreateTable
CREATE TABLE "Notification" (
    "idNotification" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateurId" INTEGER NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("idNotification")
);

-- CreateIndex
CREATE UNIQUE INDEX "PC_codeInventaire_key" ON "PC"("codeInventaire");

-- CreateIndex
CREATE UNIQUE INDEX "PC_numeroSerie_key" ON "PC"("numeroSerie");

-- CreateIndex
CREATE UNIQUE INDEX "PC_adresseMAC_key" ON "PC"("adresseMAC");

-- AddForeignKey
ALTER TABLE "Site" ADD CONSTRAINT "Site_villeId_fkey" FOREIGN KEY ("villeId") REFERENCES "Ville"("idVille") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PC" ADD CONSTRAINT "PC_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("idSite") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEtatPC" ADD CONSTRAINT "JournalEtatPC_pcId_fkey" FOREIGN KEY ("pcId") REFERENCES "PC"("idPC") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_pcId_fkey" FOREIGN KEY ("pcId") REFERENCES "PC"("idPC") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_declareurId_fkey" FOREIGN KEY ("declareurId") REFERENCES "Utilisateur"("idUtilisateur") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reclamation" ADD CONSTRAINT "Reclamation_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES "Utilisateur"("idUtilisateur") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("idUtilisateur") ON DELETE RESTRICT ON UPDATE CASCADE;
