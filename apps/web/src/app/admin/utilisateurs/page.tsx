'use client';

import { useState } from 'react';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Carte, Chargement, EnTete, Selection, Tableau } from '@/components/ui';
import { formaterDate } from '@/lib/libelles';
import { useMoi } from '@/lib/session';
import { useApi } from '@/lib/utiliser-api';

interface Utilisateur {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: 'ETUDIANT' | 'CONSEILLER' | 'ADMINISTRATEUR';
  statutCompte: 'INACTIF' | 'ACTIF' | 'DESACTIVE';
  dateCreation: string;
}

const ROLES = { ETUDIANT: 'Étudiant', CONSEILLER: 'Conseiller', ADMINISTRATEUR: 'Administrateur' };
const STATUTS = { INACTIF: 'Non activé', ACTIF: 'Actif', DESACTIVE: 'Désactivé' };

export default function PageUtilisateurs() {
  const moi = useMoi();
  const [role, setRole] = useState('');
  const [recherche, setRecherche] = useState('');
  const requete = new URLSearchParams({
    ...(role ? { role } : {}),
    ...(recherche.trim() ? { recherche: recherche.trim() } : {}),
  }).toString();
  const liste = useApi<Utilisateur[]>(`/utilisateurs${requete ? `?${requete}` : ''}`);

  return (
    <>
      <EnTete titre="Utilisateurs" />
      <div className="pile">
        <Carte titre="Inviter un conseiller ou un administrateur" id="invitation">
          <FormulaireAction
            chemin="/utilisateurs"
            envoi="Envoyer l’invitation"
            succes="Invitation envoyée par email."
            construire={(f) => ({
              prenom: String(f.get('prenom') ?? '').trim(),
              nom: String(f.get('nom') ?? '').trim(),
              email: String(f.get('email') ?? '').trim(),
              role: f.get('role'),
              specialite: String(f.get('specialite') ?? '').trim() || undefined,
            })}
            libelles={{
              prenom: 'Prénom',
              nom: 'Nom',
              email: 'Email',
              role: 'Rôle',
              specialite: 'Spécialité',
            }}
            apres={liste.recharger}
          >
            <div className="formulaire-ligne">
              <Champ name="prenom" libelle="Prénom" required prefixe="invitation" />
              <Champ name="nom" libelle="Nom" required prefixe="invitation" />
              <Champ name="email" libelle="Email" type="email" required prefixe="invitation" />
              <Selection
                name="role"
                libelle="Rôle"
                options={[
                  { valeur: 'CONSEILLER', libelle: 'Conseiller' },
                  { valeur: 'ADMINISTRATEUR', libelle: 'Administrateur' },
                ]}
              />
              <Champ name="specialite" libelle="Spécialité (facultatif)" prefixe="invitation" />
            </div>
          </FormulaireAction>
        </Carte>

        <Carte titre="Comptes" id="comptes">
          <div className="formulaire-ligne">
            <Champ
              name="recherche"
              libelle="Rechercher"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              prefixe="comptes"
            />
            <Selection
              name="role"
              libelle="Rôle"
              vide="Tous"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              options={Object.entries(ROLES).map(([valeur, libelle]) => ({ valeur, libelle }))}
            />
          </div>
          {liste.chargement && <Chargement />}
          {liste.erreur && <Alerte>{liste.erreur}</Alerte>}
          {liste.donnees && (
            <Tableau
              legende="Comptes utilisateurs"
              entetes={['Nom', 'Email', 'Rôle', 'Statut', 'Créé le', 'Action']}
            >
              {liste.donnees.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.prenom} {u.nom}
                  </td>
                  <td>{u.email}</td>
                  <td>{ROLES[u.role]}</td>
                  <td>
                    <Badge
                      ton={
                        u.statutCompte === 'ACTIF'
                          ? 'succes'
                          : u.statutCompte === 'DESACTIVE'
                            ? 'erreur'
                            : 'attention'
                      }
                    >
                      {STATUTS[u.statutCompte]}
                    </Badge>
                  </td>
                  <td>{formaterDate(u.dateCreation)}</td>
                  <td>
                    {u.statutCompte === 'ACTIF' && u.id !== moi.id && (
                      <BoutonAction
                        chemin={`/utilisateurs/${u.id}`}
                        methode="PATCH"
                        corps={{ statutCompte: 'DESACTIVE' }}
                        variante="secondaire"
                        apres={liste.recharger}
                        confirmation={`Désactiver le compte de ${u.prenom} ${u.nom} ?`}
                      >
                        Désactiver
                      </BoutonAction>
                    )}
                    {u.statutCompte === 'DESACTIVE' && (
                      <BoutonAction
                        chemin={`/utilisateurs/${u.id}`}
                        methode="PATCH"
                        corps={{ statutCompte: 'ACTIF' }}
                        variante="secondaire"
                        apres={liste.recharger}
                      >
                        Réactiver
                      </BoutonAction>
                    )}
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
