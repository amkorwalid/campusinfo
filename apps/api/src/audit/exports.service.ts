import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infra/prisma.service.ts';
import { AuditService, type FiltreAudit } from './audit.service.ts';
import { versCsv } from './csv.ts';

/** Exports CSV de l'administrateur. Chaque export est tracé dans le journal d'audit (données personnelles). */
@Injectable()
export class ExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async tracer(nom: string, acteurId: string, adresseIP: string) {
    await this.prisma.journalAudit.create({
      data: { action: 'EXPORT_CSV', entite: nom, acteurId, adresseIP },
    });
  }

  async dossiers(acteurId: string, adresseIP: string) {
    const lignes = await this.prisma.dossier.findMany({
      orderBy: { id: 'asc' },
      select: {
        reference: true,
        statut: true,
        anneeAcademique: true,
        dateOuverture: true,
        dateCloture: true,
        etudiant: { select: { utilisateur: { select: { prenom: true, nom: true, email: true } } } },
        conseiller: { select: { utilisateur: { select: { prenom: true, nom: true } } } },
        paysDestination: { select: { nom: true } },
      },
    });
    await this.tracer('dossiers', acteurId, adresseIP);
    return versCsv(
      [
        'Référence',
        'Statut',
        'Année académique',
        'Ouvert le',
        'Clôturé le',
        'Prénom',
        'Nom',
        'Email',
        'Conseiller',
        'Destination',
      ],
      lignes.map((d) => [
        d.reference,
        d.statut,
        d.anneeAcademique,
        d.dateOuverture,
        d.dateCloture,
        d.etudiant.utilisateur.prenom,
        d.etudiant.utilisateur.nom,
        d.etudiant.utilisateur.email,
        d.conseiller ? `${d.conseiller.utilisateur.prenom} ${d.conseiller.utilisateur.nom}` : '',
        d.paysDestination?.nom,
      ]),
    );
  }

  async factures(acteurId: string, adresseIP: string) {
    const lignes = await this.prisma.facture.findMany({
      orderBy: { id: 'asc' },
      select: {
        numero: true,
        type: true,
        statut: true,
        montantTotal: true,
        devise: true,
        dateEmission: true,
        dossier: { select: { reference: true } },
        paiements: { select: { montant: true } },
      },
    });
    await this.tracer('factures', acteurId, adresseIP);
    return versCsv(
      ['Numéro', 'Dossier', 'Type', 'Statut', 'Total', 'Payé', 'Devise', 'Émise le'],
      lignes.map((f) => [
        f.numero,
        f.dossier.reference,
        f.type,
        f.statut,
        f.montantTotal.toFixed(2),
        f.paiements
          .reduce((s, p) => s.plus(p.montant), f.montantTotal.minus(f.montantTotal))
          .toFixed(2),
        f.devise,
        f.dateEmission,
      ]),
    );
  }

  async paiements(acteurId: string, adresseIP: string) {
    const lignes = await this.prisma.paiement.findMany({
      orderBy: { id: 'asc' },
      select: {
        montant: true,
        mode: true,
        referenceVirement: true,
        dateReception: true,
        facture: {
          select: { numero: true, devise: true, dossier: { select: { reference: true } } },
        },
        enregistrePar: { select: { prenom: true, nom: true } },
      },
    });
    await this.tracer('paiements', acteurId, adresseIP);
    return versCsv(
      [
        'Date de réception',
        'Facture',
        'Dossier',
        'Montant',
        'Devise',
        'Mode',
        'Référence du virement',
        'Enregistré par',
      ],
      lignes.map((p) => [
        p.dateReception,
        p.facture.numero,
        p.facture.dossier.reference,
        p.montant.toFixed(2),
        p.facture.devise,
        p.mode,
        p.referenceVirement,
        `${p.enregistrePar.prenom} ${p.enregistrePar.nom}`,
      ]),
    );
  }

  async journal(
    filtre: Omit<FiltreAudit, 'limite' | 'avant'>,
    acteurId: string,
    adresseIP: string,
  ) {
    const lignes = await this.audit.exporter(filtre);
    await this.tracer('journal', acteurId, adresseIP);
    return versCsv(
      ['Date', 'Action', 'Entité', 'Identifiant', 'Acteur', 'Rôle', 'Adresse IP'],
      lignes.map((l) => [
        l.date,
        l.action,
        l.entite,
        l.entiteId,
        `${l.acteur.prenom} ${l.acteur.nom}`,
        l.acteur.role,
        l.adresseIP,
      ]),
    );
  }
}
