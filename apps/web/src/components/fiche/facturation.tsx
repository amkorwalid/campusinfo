'use client';

import { ModePaiement, TypeFacture } from '@campusinfo/shared';
import { useState } from 'react';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { CoordonneesBancaires, DetailFacture, type Rib } from '@/components/factures';
import { Champ } from '@/components/formulaire';
import { Alerte, Carte, Chargement, Selection, Vide } from '@/components/ui';
import { LIBELLE_MODE_PAIEMENT, LIBELLE_TYPE_FACTURE } from '@/lib/libelles';
import { useMoi } from '@/lib/session';
import type { Facture, Prestation } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

const aujourdhui = () => new Date().toISOString().slice(0, 10);

function Paiement({
  dossierId,
  facture,
  apres,
}: {
  dossierId: string;
  facture: Facture;
  apres: () => void;
}) {
  const [mode, setMode] = useState('ESPECES');
  return (
    <details>
      <summary>Enregistrer un paiement reçu</summary>
      <FormulaireAction
        chemin={`/dossiers/${dossierId}/factures/${facture.id}/paiements`}
        envoi="Enregistrer le paiement"
        succes="Paiement enregistré. Le reçu est préparé."
        construire={(f) => ({
          montant: Number(f.get('montant')),
          mode: f.get('mode'),
          referenceVirement: String(f.get('referenceVirement') ?? '').trim() || undefined,
          dateReception: f.get('dateReception'),
        })}
        libelles={{
          montant: 'Montant',
          mode: 'Mode',
          referenceVirement: 'Référence du virement',
          dateReception: 'Date de réception',
        }}
        apres={() => {
          setMode('ESPECES');
          apres();
        }}
      >
        <div className="formulaire-ligne">
          <Champ
            name="montant"
            libelle={`Montant (reste dû : ${facture.resteDu})`}
            type="number"
            step="0.01"
            min="0.01"
            required
            prefixe={`paiement-${facture.id}`}
          />
          <Selection
            name="mode"
            libelle="Mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            options={Object.values(ModePaiement).map((m) => ({
              valeur: m,
              libelle: LIBELLE_MODE_PAIEMENT[m],
            }))}
          />
          <Champ
            name="dateReception"
            libelle="Reçu le"
            type="date"
            max={aujourdhui()}
            defaultValue={aujourdhui()}
            required
            prefixe={`paiement-${facture.id}`}
          />
        </div>
        {mode === 'VIREMENT' && (
          <Champ
            name="referenceVirement"
            libelle="Référence du virement (obligatoire)"
            required
            prefixe={`paiement-${facture.id}`}
          />
        )}
      </FormulaireAction>
    </details>
  );
}

export function Facturation({ dossierId }: { dossierId: string }) {
  const moi = useMoi();
  const admin = moi.role === 'ADMINISTRATEUR';
  const factures = useApi<Facture[]>(`/dossiers/${dossierId}/factures`);
  const prestations = useApi<Prestation[]>('/prestations');
  const rib = useApi<Rib>(`/dossiers/${dossierId}/rib`);
  if (factures.chargement) return <Chargement />;
  if (factures.erreur) return <Alerte>{factures.erreur}</Alerte>;

  return (
    <div className="pile">
      {!admin && (
        <Alerte ton="info">
          Seul l’administrateur émet les factures et enregistre les paiements.
        </Alerte>
      )}
      {(factures.donnees ?? []).length === 0 && (
        <Carte>
          <Vide>Aucune facture.</Vide>
        </Carte>
      )}
      {(factures.donnees ?? []).map((f) => (
        <Carte key={f.id} titre={`Facture ${f.numero}`} id={`facture-${f.id}`}>
          <DetailFacture
            facture={f}
            actions={
              admin &&
              f.statut !== 'ANNULEE' && (
                <div className="pile">
                  {f.statut !== 'PAYEE' && (
                    <Paiement dossierId={dossierId} facture={f} apres={factures.recharger} />
                  )}
                  {f.paiements.length === 0 && (
                    <div>
                      <BoutonAction
                        chemin={`/dossiers/${dossierId}/factures/${f.id}/annulation`}
                        variante="danger"
                        apres={factures.recharger}
                        confirmation={`Annuler la facture ${f.numero} ?`}
                      >
                        Annuler la facture
                      </BoutonAction>
                    </div>
                  )}
                </div>
              )
            }
          />
        </Carte>
      ))}

      {admin && (
        <Carte titre="Émettre une facture" id="emission">
          <FormulaireAction
            chemin={`/dossiers/${dossierId}/factures`}
            envoi="Émettre la facture"
            construire={(f) => ({
              type: f.get('type'),
              lignes: f.getAll('prestationIds').map((id) => ({ prestationId: id, quantite: 1 })),
            })}
            libelles={{ type: 'Type', lignes: 'Prestations' }}
            apres={factures.recharger}
          >
            <Selection
              name="type"
              libelle="Type"
              options={Object.values(TypeFacture).map((t) => ({
                valeur: t,
                libelle: LIBELLE_TYPE_FACTURE[t],
              }))}
              defaultValue="SOLDE"
            />
            <fieldset>
              <legend>Prestations</legend>
              {(prestations.donnees ?? []).map((p) => (
                <label key={p.id} className="case">
                  <input type="checkbox" name="prestationIds" value={p.id} />
                  {p.libelle} — {p.prix} MAD
                </label>
              ))}
            </fieldset>
          </FormulaireAction>
        </Carte>
      )}

      {rib.donnees && (
        <Carte titre="Coordonnées bancaires de l’agence" id="rib">
          <CoordonneesBancaires rib={rib.donnees} />
        </Carte>
      )}
    </div>
  );
}
