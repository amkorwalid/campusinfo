import type { Metadata } from 'next';
import { SectionPublique } from '@/components/public/enveloppe';
import { DICTIONNAIRES } from '@/i18n/dictionnaires';
import { lireLangue } from '@/i18n/langue';
import { lireContenu } from '@/lib/site-public';

export const metadata: Metadata = {
  title: 'Politique de confidentialité — Campus Info',
  description: 'Comment Campus Info traite vos données personnelles (loi marocaine 09-08).',
  alternates: { canonical: '/confidentialite' },
};

/**
 * Politique de confidentialité (loi 09-08). Texte de travail : l'agence doit le relire, le compléter avec ses
 * informations légales (raison sociale, numéro de déclaration ou d'autorisation CNDP) puis le valider.
 */
export default async function Confidentialite() {
  const [langue, contenu] = await Promise.all([lireLangue(), lireContenu()]);
  const t = DICTIONNAIRES[langue];
  const contact =
    contenu['contact.email'] ||
    contenu['contact.telephone'] ||
    'l’agence (coordonnées en bas de page)';
  return (
    <SectionPublique titre={t['confidentialite.titre']}>
      <div className="pub-texte">
        <h3>Qui traite vos données ?</h3>
        <p>
          Campus Info, agence d’orientation et d’accompagnement des étudiants, est responsable du
          traitement de vos données personnelles.
        </p>
        <h3>Quelles données, et pourquoi ?</h3>
        <ul>
          <li>
            <strong>Formulaire de rappel :</strong> nom, téléphone, email facultatif, créneau
            souhaité — pour vous rappeler au sujet de votre projet d’études. Votre consentement est
            demandé et sa date est conservée.
          </li>
          <li>
            <strong>Compte étudiant :</strong> identité, coordonnées, bilan d’orientation, documents
            (passeport, diplômes…), candidatures, visa, factures — pour constituer et suivre votre
            dossier.
          </li>
          <li>
            <strong>Sécurité :</strong> un journal d’audit conserve qui a consulté un document ou
            enregistré un paiement.
          </li>
        </ul>
        <h3>Qui y a accès ?</h3>
        <p>
          Vous, votre conseiller assigné et l’administrateur de l’agence. Vos documents sont
          chiffrés et ne sont accessibles que par des liens temporaires de 5 minutes. Nous ne
          vendons pas vos données.
        </p>
        <h3>Combien de temps ?</h3>
        <p>
          Le temps nécessaire au suivi de votre dossier, puis la durée imposée par nos obligations
          légales (notamment comptables). Une demande de rappel sans suite est supprimée sur
          demande.
        </p>
        <h3>Vos droits</h3>
        <p>
          Conformément à la loi 09-08, vous pouvez accéder à vos données, les rectifier, vous
          opposer à leur traitement ou demander leur suppression, en écrivant à {contact}.
        </p>
        <p className="aide">
          Texte de travail à valider par l’agence : raison sociale, adresse et numéro de déclaration
          ou d’autorisation auprès de la CNDP à compléter avant la mise en production.
        </p>
      </div>
    </SectionPublique>
  );
}
