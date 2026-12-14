// Données de démo : 1 administrateur, 3 conseillers, 10 étudiants à des statuts différents, 2 destinations.
// Usage : pnpm db:seed (vide la base puis recharge). Refusé si NODE_ENV=production.
//
// Chaque dossier suit un chemin du diagramme d'états (docs/uml) ; un HistoriqueStatut est écrit par
// transition et les objets liés (bilan, factures, documents, candidatures, visa…) correspondent à l'état atteint.
// Les noms et téléphones sont fictifs (faker, graine fixe) ; les emails sont en @example.test.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fakerFR as faker } from '@faker-js/faker';
import { hash } from '@node-rs/argon2';
import { config } from 'dotenv';
import {
  createPrismaClient,
  Prisma,
  prochaineReferenceDossier,
  type PrismaClient,
  type StatutDossier,
  type TypeDocument,
} from '../src/index.ts';

const JOUR = 24 * 60 * 60 * 1000;

const CHEMIN_NOMINAL: readonly StatutDossier[] = [
  'PROSPECT',
  'BILAN_EN_COURS',
  'RECOMMANDATIONS_PROPOSEES',
  'ATTENTE_ACOMPTE',
  'DOCUMENTS_EN_COLLECTE',
  'CANDIDATURES_EN_COURS',
  'ATTENTE_REPONSES',
  'CHOIX_OFFRE',
  'VISA_EN_COURS',
  'PREPARATION_DEPART',
  'PARTI',
];

/** Statut final des 10 dossiers de démo, un par étudiant. */
export const STATUTS_DEMO: readonly StatutDossier[] = [
  'PROSPECT',
  'BILAN_EN_COURS',
  'RECOMMANDATIONS_PROPOSEES',
  'ATTENTE_ACOMPTE',
  'DOCUMENTS_EN_COLLECTE',
  'ATTENTE_REPONSES',
  'VISA_EN_COURS',
  'SUSPENDU', // solde impayé en PREPARATION_DEPART
  'PARTI',
  'ARCHIVE', // refusé par toutes les universités, puis archivé
];

const jusqua = (statut: StatutDossier): StatutDossier[] =>
  CHEMIN_NOMINAL.slice(0, CHEMIN_NOMINAL.indexOf(statut) + 1);

/** Chemin suivi dans le diagramme d'états pour arriver au statut demandé. */
export const cheminVers = (cible: StatutDossier): StatutDossier[] => {
  switch (cible) {
    case 'SUSPENDU':
      return [...jusqua('PREPARATION_DEPART'), 'SUSPENDU'];
    case 'ARCHIVE':
      return [...jusqua('ATTENTE_REPONSES'), 'REFUSE', 'ARCHIVE'];
    default:
      if (!CHEMIN_NOMINAL.includes(cible)) throw new Error(`Statut de démo non prévu : ${cible}`);
      return jusqua(cible);
  }
};

const DESTINATIONS = [
  // Codes ISO réservés à l'usage privé : destinations réelles à confirmer avec l'agence.
  { code: 'XA', nom: '[Pays A]', villes: ['[Ville A1]', '[Ville A2]'] },
  { code: 'XB', nom: '[Pays B]', villes: ['[Ville B1]', '[Ville B2]'] },
] as const;

const DOCUMENTS_REQUIS: {
  type: TypeDocument;
  obligatoire: boolean;
  validiteJours: number | null;
  etape: string;
}[] = [
  { type: 'PASSEPORT', obligatoire: true, validiteJours: null, etape: 'Identité' },
  { type: 'BACCALAUREAT', obligatoire: true, validiteJours: null, etape: 'Scolarité' },
  { type: 'RELEVE_NOTES', obligatoire: true, validiteJours: null, etape: 'Scolarité' },
  { type: 'RELEVE_BANCAIRE', obligatoire: true, validiteJours: 90, etape: 'Visa' },
  { type: 'CERTIFICAT_LANGUE', obligatoire: false, validiteJours: 730, etape: 'Scolarité' },
];

const telephoneFictif = () => `+2126${faker.string.numeric(8)}`;
const montant = (valeur: number) => new Prisma.Decimal(valeur).toFixed(2);

export async function seed(prisma: PrismaClient, motDePasse: string): Promise<void> {
  faker.seed(2026);

  // ---------- Remise à zéro ----------
  const tables = Object.values(Prisma.ModelName)
    .map((nom) => `"${nom}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} CASCADE`);

  const motDePasseHash = await hash(motDePasse);
  const maintenant = Date.now();

  // ---------- Équipe de l'agence ----------
  const admin = await prisma.utilisateur.create({
    data: {
      nom: faker.person.lastName(),
      prenom: faker.person.firstName(),
      email: 'admin@example.test',
      telephone: telephoneFictif(),
      motDePasseHash,
      role: 'ADMINISTRATEUR',
      statutCompte: 'ACTIF',
      conseiller: { create: { specialite: 'Direction' } }, // l'administrateur hérite de Conseiller
    },
  });

  const specialites = ['Europe francophone', 'Ingénierie et sciences', 'Commerce et gestion'];
  const conseillers = [];
  for (const [i, specialite] of specialites.entries()) {
    conseillers.push(
      await prisma.utilisateur.create({
        data: {
          nom: faker.person.lastName(),
          prenom: faker.person.firstName(),
          email: `conseiller${i + 1}@example.test`,
          telephone: telephoneFictif(),
          motDePasseHash,
          role: 'CONSEILLER',
          statutCompte: 'ACTIF',
          conseiller: { create: { specialite } },
        },
      }),
    );
  }

  // ---------- Catalogue ----------
  const pays = [];
  for (const destination of DESTINATIONS) {
    pays.push(
      await prisma.pays.create({
        data: {
          code: destination.code,
          nom: destination.nom,
          documentsRequis: { create: DOCUMENTS_REQUIS },
          universites: {
            create: destination.villes.map((ville, i) => ({
              nom: `[Université ${destination.code}${i + 1}]`,
              ville,
              programmes: {
                create: [
                  {
                    intitule: 'Licence en informatique',
                    niveau: 'Licence',
                    frais: montant(3000 + i * 500),
                    dateLimiteCandidature: new Date(maintenant + 60 * JOUR),
                  },
                  {
                    intitule: 'Master en management',
                    niveau: 'Master',
                    frais: montant(6000 + i * 500),
                    dateLimiteCandidature: new Date(maintenant + 90 * JOUR),
                  },
                ],
              },
            })),
          },
        },
        include: { documentsRequis: true, universites: { include: { programmes: true } } },
      }),
    );
  }

  // Tarifs fictifs : la liste réelle des prestations est à confirmer avec l'agence.
  const prestationAcompte = await prisma.prestation.create({
    data: { libelle: "Frais d'ouverture de dossier (acompte)", prix: montant(5000) },
  });
  const prestationSolde = await prisma.prestation.create({
    data: { libelle: 'Accompagnement complet (solde)', prix: montant(15000) },
  });

  // ---------- Étudiants et dossiers ----------
  let numeroFacture = 0;
  const nouveauNumeroFacture = () => `FAC-2026-${String(++numeroFacture).padStart(4, '0')}`;

  for (const [i, statutFinal] of STATUTS_DEMO.entries()) {
    const chemin = cheminVers(statutFinal);
    const atteint = (statut: StatutDossier) => chemin.includes(statut);
    const destination = pays[i % pays.length]!;
    const programmes = destination.universites.flatMap((u) => u.programmes);
    const recommandes = [
      programmes[i % programmes.length]!,
      programmes[(i + 1) % programmes.length]!,
    ];
    const conseillerId = atteint('RECOMMANDATIONS_PROPOSEES')
      ? conseillers[i % conseillers.length]!.id
      : null;

    // Une transition tous les 12 jours, la dernière il y a 2 jours.
    const debut = maintenant - (chemin.length * 12 + 2) * JOUR;
    const dateEtape = (statut: StatutDossier) =>
      new Date(debut + chemin.indexOf(statut) * 12 * JOUR);

    const prenom = faker.person.firstName();
    const nom = faker.person.lastName();
    const etudiant = await prisma.utilisateur.create({
      data: {
        nom,
        prenom,
        email: `etudiant${String(i + 1).padStart(2, '0')}@example.test`,
        telephone: telephoneFictif(),
        motDePasseHash,
        role: 'ETUDIANT',
        statutCompte: 'ACTIF',
        dateCreation: dateEtape('PROSPECT'),
        etudiant: {
          create: {
            dateNaissance: faker.date.birthdate({ mode: 'age', min: 18, max: 24 }),
            niveauEtudes: faker.helpers.arrayElement(['Baccalauréat', 'Bac+2', 'Licence']),
            budget: montant(faker.number.int({ min: 60, max: 200 }) * 1000),
            consentementDonnees: dateEtape('PROSPECT'),
            paysSouhaites: { create: { paysId: destination.id } },
          },
        },
      },
    });

    const archive = statutFinal === 'ARCHIVE';
    const dossier = await prisma.dossier.create({
      data: {
        // Même compteur que l'inscription : la première inscription après le seed ne collisionne pas.
        reference: await prochaineReferenceDossier(prisma, new Date(maintenant)),
        statut: statutFinal,
        anneeAcademique: archive ? '2025-2026' : '2026-2027',
        dateOuverture: dateEtape('PROSPECT'),
        dateCloture: archive ? dateEtape('ARCHIVE') : null,
        etudiantId: etudiant.id,
        conseillerId,
      },
    });

    // ---------- Historique : une ligne par transition du chemin ----------
    const auteurDe = (statut: StatutDossier): string => {
      if (statut === 'PROSPECT' || statut === 'BILAN_EN_COURS') return etudiant.id;
      if (statut === 'DOCUMENTS_EN_COLLECTE' || statut === 'SUSPENDU' || statut === 'ARCHIVE')
        return admin.id;
      return conseillerId ?? admin.id;
    };
    const motifs: Partial<Record<StatutDossier, string>> = {
      SUSPENDU: 'Solde non réglé à la date d’échéance',
      REFUSE: 'Aucune admission obtenue',
      ARCHIVE: 'Clôture après refus des universités',
    };
    await prisma.historiqueStatut.createMany({
      data: chemin.map((statut, n) => ({
        dossierId: dossier.id,
        ancien: n === 0 ? null : chemin[n - 1]!,
        nouveau: statut,
        motif: motifs[statut] ?? null,
        date: dateEtape(statut),
        auteurId: auteurDe(statut),
      })),
    });

    // ---------- Bilan d'orientation ----------
    if (atteint('BILAN_EN_COURS')) {
      await prisma.bilanOrientation.create({
        data: {
          dossierId: dossier.id,
          reponses: {
            domaine: faker.helpers.arrayElement(['Informatique', 'Gestion', 'Ingénierie']),
            niveauVise: faker.helpers.arrayElement(['Licence', 'Master']),
            langues: ['français', 'anglais'],
            rentree: '2026',
          },
          dateSoumission: atteint('RECOMMANDATIONS_PROPOSEES')
            ? dateEtape('RECOMMANDATIONS_PROPOSEES')
            : null,
          accepteParEtudiant: atteint('ATTENTE_ACOMPTE') ? true : null,
          programmesRecommandes: atteint('RECOMMANDATIONS_PROPOSEES')
            ? { create: recommandes.map((p) => ({ programmeId: p.id })) }
            : undefined,
        },
      });
    }

    // ---------- Facture d'acompte, payée à l'agence ou par virement ----------
    if (atteint('ATTENTE_ACOMPTE')) {
      const payee = atteint('DOCUMENTS_EN_COLLECTE');
      const facture = await prisma.facture.create({
        data: {
          numero: nouveauNumeroFacture(),
          type: 'ACOMPTE',
          montantTotal: prestationAcompte.prix,
          statut: payee ? 'PAYEE' : 'EMISE',
          dateEmission: dateEtape('ATTENTE_ACOMPTE'),
          dateEcheance: new Date(dateEtape('ATTENTE_ACOMPTE').getTime() + 15 * JOUR),
          dossierId: dossier.id,
          lignes: {
            create: {
              prestationId: prestationAcompte.id,
              quantite: 1,
              prixUnitaire: prestationAcompte.prix,
            },
          },
        },
      });
      if (payee) {
        await enregistrerPaiement(
          prisma,
          facture.id,
          prestationAcompte.prix,
          i,
          dateEtape('DOCUMENTS_EN_COLLECTE'),
          admin.id,
        );
      }
    }

    // ---------- Documents de la checklist ----------
    if (atteint('DOCUMENTS_EN_COLLECTE')) {
      const enCollecte = statutFinal === 'DOCUMENTS_EN_COLLECTE';
      for (const [n, requis] of destination.documentsRequis.entries()) {
        // En collecte : un document validé, un soumis, un rejeté, le reste en attente.
        const statut = !enCollecte
          ? requis.obligatoire
            ? 'VALIDE'
            : 'EN_ATTENTE'
          : ((['VALIDE', 'SOUMIS', 'REJETE'] as const)[n] ?? 'EN_ATTENTE');
        const avecFichier = statut !== 'EN_ATTENTE';
        const id = crypto.randomUUID();
        await prisma.document.create({
          data: {
            id,
            dossierId: dossier.id,
            documentRequisId: requis.id,
            type: requis.type,
            statut,
            version: avecFichier ? 1 : 0,
            // Clé interne de stockage (aucun fichier réel n'est déposé par le seed)
            cheminStockage: avecFichier ? `dossiers/${dossier.id}/documents/${id}/v1` : null,
            dateUpload: avecFichier ? dateEtape('DOCUMENTS_EN_COLLECTE') : null,
            motifRejet:
              statut === 'REJETE' ? 'Document illisible, merci d’envoyer un scan en couleur' : null,
            dateExpiration:
              avecFichier && requis.validiteJours
                ? new Date(
                    dateEtape('DOCUMENTS_EN_COLLECTE').getTime() + requis.validiteJours * JOUR,
                  )
                : null,
          },
        });
      }
    }

    // ---------- Candidatures et réponses des universités ----------
    if (atteint('CANDIDATURES_EN_COURS')) {
      const reponsesRecues = atteint('CHOIX_OFFRE') || atteint('REFUSE');
      const candidatures = [];
      for (const [n, programme] of recommandes.entries()) {
        const acceptee = atteint('CHOIX_OFFRE') && n === 0;
        candidatures.push(
          await prisma.candidature.create({
            data: {
              dossierId: dossier.id,
              programmeId: programme.id,
              statut: reponsesRecues
                ? acceptee
                  ? 'ACCEPTEE'
                  : 'REFUSEE'
                : atteint('ATTENTE_REPONSES')
                  ? 'SOUMISE'
                  : 'EN_PREPARATION',
              dateSoumission: atteint('ATTENTE_REPONSES') ? dateEtape('ATTENTE_REPONSES') : null,
              dateReponse: reponsesRecues
                ? dateEtape(atteint('CHOIX_OFFRE') ? 'CHOIX_OFFRE' : 'REFUSE')
                : null,
              offreChoisie: acceptee && atteint('VISA_EN_COURS'),
            },
          }),
        );
      }

      // ---------- Visa, basé sur l'admission choisie ----------
      if (atteint('VISA_EN_COURS')) {
        const accorde = atteint('PREPARATION_DEPART');
        await prisma.visa.create({
          data: {
            dossierId: dossier.id,
            candidatureId: candidatures[0]!.id,
            tentative: 1,
            statut: accorde ? 'ACCORDE' : 'DEPOSE',
            dateDepot: new Date(dateEtape('VISA_EN_COURS').getTime() + 3 * JOUR),
            dateDecision: accorde ? dateEtape('PREPARATION_DEPART') : null,
            etapes: {
              create: [
                { libelle: 'Prise de rendez-vous au consulat', faite: true },
                { libelle: 'Dépôt du dossier de visa', faite: true },
                { libelle: 'Retrait du passeport', faite: accorde },
              ],
            },
          },
        });
      }
    }

    // ---------- Préparation du départ : logement, accueil, solde ----------
    if (atteint('PREPARATION_DEPART')) {
      const parti = atteint('PARTI');
      await prisma.logement.create({
        data: {
          dossierId: dossier.id,
          ville:
            recommandes[0]!.universiteId === destination.universites[0]!.id
              ? destination.universites[0]!.ville
              : destination.universites[1]!.ville,
          budgetMax: montant(450),
          statut: parti ? 'CONFIRMEE' : 'EN_COURS',
          optionChoisie: parti ? 'Résidence universitaire, chambre individuelle' : null,
        },
      });
      await prisma.accueilAeroport.create({
        data: {
          dossierId: dossier.id,
          numeroVol: parti ? `AT${faker.string.numeric(3)}` : null,
          dateArrivee: parti ? dateEtape('PARTI') : null,
          statut: parti ? 'CONFIRMEE' : 'DEMANDEE',
        },
      });
      const facture = await prisma.facture.create({
        data: {
          numero: nouveauNumeroFacture(),
          type: 'SOLDE',
          montantTotal: prestationSolde.prix,
          statut: parti ? 'PAYEE' : 'EMISE',
          dateEmission: dateEtape('PREPARATION_DEPART'),
          dateEcheance: new Date(dateEtape('PREPARATION_DEPART').getTime() + 10 * JOUR),
          dossierId: dossier.id,
          lignes: {
            create: {
              prestationId: prestationSolde.id,
              quantite: 1,
              prixUnitaire: prestationSolde.prix,
            },
          },
        },
      });
      if (parti) {
        await enregistrerPaiement(
          prisma,
          facture.id,
          prestationSolde.prix,
          i,
          dateEtape('PARTI'),
          admin.id,
        );
      }
    }

    // ---------- Suivi par le conseiller ----------
    if (conseillerId && !archive) {
      await prisma.message.createMany({
        data: [
          {
            dossierId: dossier.id,
            auteurId: conseillerId,
            contenu: `Bonjour ${prenom}, je suis votre conseiller pour ce dossier. N’hésitez pas à m’écrire ici.`,
            dateEnvoi: dateEtape('RECOMMANDATIONS_PROPOSEES'),
            lu: true,
          },
          {
            dossierId: dossier.id,
            auteurId: etudiant.id,
            contenu: 'Merci, je regarde les programmes proposés.',
            dateEnvoi: new Date(dateEtape('RECOMMANDATIONS_PROPOSEES').getTime() + JOUR),
            lu: statutFinal !== 'RECOMMANDATIONS_PROPOSEES',
          },
        ],
      });
      await prisma.tache.create({
        data: {
          dossierId: dossier.id,
          conseillerId,
          titre: `Faire le point avec ${prenom} ${nom}`,
          echeance: new Date(maintenant + ((i % 5) + 1) * JOUR),
          terminee: statutFinal === 'PARTI',
        },
      });
    }

    await prisma.notification.create({
      data: {
        utilisateurId: etudiant.id,
        type: 'STATUT_DOSSIER',
        canal: 'APPLICATION',
        message: `Votre dossier ${dossier.reference} a changé de statut.`,
        lue: i % 2 === 0,
      },
    });

    if (i < 2) {
      await prisma.rendezVous.create({
        data: {
          etudiantId: etudiant.id,
          conseillerId: conseillers[i]!.id,
          dateHeure: new Date(maintenant + (i + 2) * JOUR),
          canal: i === 0 ? 'AGENCE' : 'VISIO',
          statut: 'CONFIRME',
        },
      });
    }
  }

  // Rendez-vous demandé par un prospect sans compte, depuis le site public
  await prisma.rendezVous.create({
    data: {
      conseillerId: conseillers[0]!.id,
      dateHeure: new Date(maintenant + 4 * JOUR),
      canal: 'TELEPHONE',
      statut: 'DEMANDE',
      nomProspect: `${faker.person.firstName()} ${faker.person.lastName()}`,
      telephoneProspect: telephoneFictif(),
    },
  });
}

/** Paiement reçu à l'agence ou par virement, enregistré par l'administrateur, avec sa trace d'audit. */
async function enregistrerPaiement(
  prisma: PrismaClient,
  factureId: string,
  montantRecu: Prisma.Decimal,
  rang: number,
  dateReception: Date,
  adminId: string,
): Promise<void> {
  const virement = rang % 2 === 0;
  const paiement = await prisma.paiement.create({
    data: {
      factureId,
      montant: montantRecu,
      mode: virement ? 'VIREMENT' : 'ESPECES',
      referenceVirement: virement
        ? `VIR-${faker.string.alphanumeric({ length: 10, casing: 'upper' })}`
        : null,
      dateReception,
      enregistreParId: adminId,
    },
  });
  await prisma.journalAudit.create({
    data: {
      action: 'PAIEMENT_ENREGISTRE',
      entite: 'Paiement',
      entiteId: paiement.id,
      acteurId: adminId,
      date: dateReception,
    },
  });
}

async function main(): Promise<void> {
  config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Le seed vide la base : interdit en production.');
  }
  const url = process.env.DATABASE_URL;
  const motDePasse = process.env.SEED_PASSWORD;
  if (!url || !motDePasse) {
    throw new Error('DATABASE_URL et SEED_PASSWORD sont requis (voir .env.example).');
  }

  const prisma = createPrismaClient(url);
  try {
    await seed(prisma, motDePasse);
    const [utilisateurs, dossiers] = await Promise.all([
      prisma.utilisateur.count(),
      prisma.dossier.count(),
    ]);
    process.stdout.write(
      `Données de démo chargées : ${utilisateurs} utilisateurs, ${dossiers} dossiers.\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

// Exécuté directement (pnpm db:seed), et non importé par les tests
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((erreur: unknown) => {
    console.error(erreur);
    process.exit(1);
  });
}
