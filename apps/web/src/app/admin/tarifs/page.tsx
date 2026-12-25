'use client';

import Link from 'next/link';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Carte, Chargement, EnTete, Tableau, Vide } from '@/components/ui';
import { formaterMontant } from '@/lib/libelles';
import type { Prestation } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function PageTarifs() {
  const prestations = useApi<Prestation[]>('/prestations');
  return (
    <>
      <EnTete
        titre="Tarifs et factures"
        sousTitre="Les prestations marquées « acompte » forment la facture d’acompte émise quand l’étudiant accepte les recommandations. Aucun paiement en ligne : vous enregistrez les paiements reçus depuis la fiche du dossier."
        actions={
          <Link className="bouton bouton-secondaire" href="/admin">
            Factures impayées : voir le pilotage
          </Link>
        }
      />
      <div className="pile">
        <Carte titre="Nouvelle prestation" id="nouvelle">
          <FormulaireAction
            chemin="/prestations"
            envoi="Ajouter"
            construire={(f) => ({
              libelle: String(f.get('libelle') ?? '').trim(),
              prix: Number(f.get('prix')),
              acompte: f.get('acompte') === 'on',
            })}
            libelles={{ libelle: 'Libellé', prix: 'Prix' }}
            apres={prestations.recharger}
          >
            <div className="formulaire-ligne">
              <Champ name="libelle" libelle="Libellé" required prefixe="prestation" />
              <Champ
                name="prix"
                libelle="Prix (MAD)"
                type="number"
                step="0.01"
                min="0"
                required
                prefixe="prestation"
              />
            </div>
            <label className="case">
              <input type="checkbox" name="acompte" /> Fait partie de l’acompte
            </label>
          </FormulaireAction>
        </Carte>
        <Carte titre="Prestations" id="liste">
          {prestations.chargement && <Chargement />}
          {prestations.erreur && <Alerte>{prestations.erreur}</Alerte>}
          {prestations.donnees?.length === 0 && <Vide>Aucune prestation.</Vide>}
          {prestations.donnees && prestations.donnees.length > 0 && (
            <Tableau legende="Prestations" entetes={['Libellé', 'Prix', 'Acompte', 'Actions']}>
              {prestations.donnees.map((p) => (
                <tr key={p.id}>
                  <td>{p.libelle}</td>
                  <td className="num">{formaterMontant(p.prix)}</td>
                  <td>{p.acompte ? <Badge ton="info">Acompte</Badge> : '—'}</td>
                  <td>
                    <div className="ligne">
                      <BoutonAction
                        chemin={`/prestations/${p.id}`}
                        methode="PATCH"
                        corps={{ acompte: !p.acompte }}
                        variante="secondaire"
                        apres={prestations.recharger}
                      >
                        {p.acompte ? 'Retirer de l’acompte' : 'Ajouter à l’acompte'}
                      </BoutonAction>
                      <BoutonAction
                        chemin={`/prestations/${p.id}`}
                        methode="DELETE"
                        variante="lien"
                        apres={prestations.recharger}
                        confirmation={`Supprimer « ${p.libelle} » ?`}
                      >
                        Supprimer
                      </BoutonAction>
                    </div>
                  </td>
                </tr>
              ))}
            </Tableau>
          )}
        </Carte>
      </div>
    </>
  );
}
