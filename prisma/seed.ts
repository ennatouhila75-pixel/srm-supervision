import { 
  PrismaClient, 
  RoleUtilisateur, 
  EtatEquipement, 
  TypeEquipement, 
  Priorite, 
  StatutTicket 
} from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Démarrage du seeding de la base de données ITSM SRM...');

  // 1. Nettoyage de la base de données
  console.log('🧹 Nettoyage des anciennes données...');
  await prisma.intervention.deleteMany();
  await prisma.journalAudit.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.equipement.deleteMany();
  await prisma.site.deleteMany();
  await prisma.utilisateur.deleteMany();

  // 2. Création des Utilisateurs
  const hashedPassword = await bcrypt.hash('admin123', 10);
  
  const admin = await prisma.utilisateur.create({
    data: {
      nomComplet: 'Administrateur Système',
      email: 'admin@srm.com',
      motDePasseHash: hashedPassword,
      role: RoleUtilisateur.ADMINISTRATOR,
      telephone: '0600000000',
    },
  });

  const tech = await prisma.utilisateur.create({
    data: {
      nomComplet: 'Technicien Support',
      email: 'tech@srm.com',
      motDePasseHash: hashedPassword,
      role: RoleUtilisateur.TECHNICIAN,
    },
  });

  console.log('✅ Comptes créés (Admin & Technicien : mot de passe "admin123")');

  // 3. Création des Sites
  const sitesData = [
    { nom: 'Siège Régional Guelmim', typeSite: 'Siège', latitude: 28.98696, longitude: -10.05738 },
    { nom: 'Annexe Technique Guelmim', typeSite: 'Agence', latitude: 28.99000, longitude: -10.05000 },
    { nom: 'Agence Assa', typeSite: 'Agence', latitude: 28.60630, longitude: -9.43000 },
    { nom: 'Bureau Tan-Tan', typeSite: 'Bureau', latitude: 28.43790, longitude: -11.10310 },
    { nom: 'Agence Sidi Ifni', typeSite: 'Agence', latitude: 29.37970, longitude: -10.17290 },
  ];

  const sites = [];
  for (const s of sitesData) {
    const site = await prisma.site.create({ data: s });
    sites.push(site);
  }
  console.log(`✅ ${sites.length} Sites créés avec coordonnées GPS`);

  // 4. Création des Équipements (CMDB)
  console.log('⏳ Génération de l\'inventaire informatique (CMDB)...');
  const equipements = [];
  let indexEq = 1;
  
  for (const site of sites) {
    const nbrPC = Math.floor(Math.random() * 5) + 3; 
    
    // Générer des PC
    for (let i = 0; i < nbrPC; i++) {
      const pc = await prisma.equipement.create({
        data: {
          codeInventaire: `INV-PC-${indexEq.toString().padStart(4, '0')}`,
          nomReseau: `DESKTOP-SRM-${indexEq.toString().padStart(3, '0')}`,
          type: TypeEquipement.PC_FIXE,
          numSerie: `SN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          marque: 'Dell',
          modele: 'OptiPlex 7080',
          adresseIP: `10.0.${sites.indexOf(site) + 1}.${10 + i}`,
          adresseMAC: `00:1A:2B:3C:${Math.floor(Math.random()*99)}:${Math.floor(Math.random()*99)}`,
          siteId: site.idSite,
          etat: EtatEquipement.EN_SERVICE,
        }
      });
      equipements.push(pc);
      indexEq++;
    }

    // 🛡️ CORRECTION ICI : Utilisation de l'ID unique du site pour garantir des codes uniques
    await prisma.equipement.create({
      data: {
        codeInventaire: `RT-SITE-${site.idSite}-001`,
        nomReseau: `ROUTER-SITE-${site.idSite}`,
        type: TypeEquipement.ROUTEUR,
        marque: 'Cisco',
        adresseIP: `10.0.${sites.indexOf(site) + 1}.1`,
        siteId: site.idSite,
        etat: EtatEquipement.EN_SERVICE,
      }
    });
  }

  // 5. Simulation d'Incidents (Tickets)
  const pcAssa = equipements.find(eq => eq.adresseIP?.includes('10.0.3.') && eq.type === 'PC_FIXE');
  if (pcAssa) {
    await prisma.equipement.update({ 
      where: { idEquipement: pcAssa.idEquipement }, 
      data: { etat: EtatEquipement.EN_REPARATION } 
    });
    
    await prisma.ticket.create({
      data: {
        titre: 'Écran bleu au démarrage (BSOD)',
        description: 'Le PC affiche un BSOD (Blue Screen) en boucle au démarrage de Windows.',
        priorite: Priorite.CRITIQUE,
        statut: StatutTicket.NOUVEAU,
        equipementId: pcAssa.idEquipement,
        demandeurId: admin.idUtilisateur,
      }
    });
  }

  const pcTanTan = equipements.find(eq => eq.adresseIP?.includes('10.0.4.') && eq.type === 'PC_FIXE');
  if (pcTanTan) {
    await prisma.equipement.update({ 
      where: { idEquipement: pcTanTan.idEquipement }, 
      data: { etat: EtatEquipement.EN_REPARATION } 
    });
    
    await prisma.ticket.create({
      data: {
        titre: 'Disque dur bruyant et lenteur',
        description: 'Bruit mécanique suspect, le PC est extrêmement lent.',
        priorite: Priorite.MOYENNE,
        statut: StatutTicket.EN_COURS,
        equipementId: pcTanTan.idEquipement,
        demandeurId: admin.idUtilisateur,
        technicienId: tech.idUtilisateur,
      }
    });
  }

  console.log('✅ Tickets d\'incidents simulés avec succès');
  console.log('🎉 Seeding terminé ! La base de données est prête.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });