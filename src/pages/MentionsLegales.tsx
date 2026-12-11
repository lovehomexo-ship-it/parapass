import { useEffect } from 'react';
import { Link } from 'react-router-dom';

// ═══════════════════════════════════════════════════════════════════════════
// MENTIONS LÉGALES — page publique, liée depuis le pied de la page d'accueil.
//
// L'IDENTITÉ DE L'ÉDITEUR N'EST PAS ENCORE RENSEIGNÉE. Les champs de
// `EDITEUR` laissés à `null` s'affichent « à compléter », bien visibles : on
// préfère un champ ouvertement vide à un nom ou un SIRET inventé, qui ferait
// de cette page une fausse déclaration. Il suffit de remplir l'objet.
// ═══════════════════════════════════════════════════════════════════════════

const EDITEUR: Record<'nom' | 'statut' | 'adresse' | 'siret' | 'directeur', string | null> = {
  nom: null,        // nom ou raison sociale
  statut: null,     // micro-entreprise, SAS…
  adresse: null,    // adresse du siège
  siret: null,
  directeur: null,  // directeur de la publication
};

const Champ = ({ libelle, valeur }: { libelle: string; valeur: string | null }) => (
  <div className="flex flex-wrap gap-x-2 py-1">
    <dt className="font-semibold" style={{ color: '#CBD5E1' }}>{libelle} :</dt>
    <dd className="m-0" style={valeur ? { color: '#fff' } : { color: '#FDBA74', fontStyle: 'italic' }}>
      {valeur ?? 'à compléter'}
    </dd>
  </div>
);

const Bloc = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <section className="rounded-2xl p-5 sm:p-6 mb-4" style={{ background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.12)' }}>
    <h2 className="text-lg font-bold m-0 mb-3" style={{ color: '#fff' }}>{titre}</h2>
    <div className="text-[15px] leading-relaxed" style={{ color: '#CBD5E1' }}>{children}</div>
  </section>
);

export function MentionsLegalesPage() {
  const incomplet = Object.values(EDITEUR).some(v => v === null);
  // On arrive ici depuis le bas de la page d'accueil : sans cela, la page s'ouvrait en bas.
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="min-h-screen" style={{ background: '#0B1D3A', color: '#fff' }}>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-[15px] font-semibold no-underline mb-6" style={{ color: '#FDBA74', minHeight: 44 }}>
          ← Retour à l’accueil
        </Link>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight m-0 mb-6">Mentions légales</h1>

        {incomplet && (
          <p role="note" className="rounded-xl px-4 py-3 mb-4 text-[15px] m-0"
            style={{ background: 'rgba(249,115,22,.14)', border: '1px solid rgba(253,186,116,.5)', color: '#FED7AA' }}>
            Page en cours de rédaction : l’identité de l’éditeur sera complétée prochainement.
            D’ici là, écrivez-nous à <a href="mailto:contact@parapass.fr" style={{ color: '#fff' }}>contact@parapass.fr</a>.
          </p>
        )}

        <Bloc titre="Éditeur du site">
          <dl className="m-0">
            <Champ libelle="Nom ou raison sociale" valeur={EDITEUR.nom} />
            <Champ libelle="Statut" valeur={EDITEUR.statut} />
            <Champ libelle="Adresse" valeur={EDITEUR.adresse} />
            <Champ libelle="SIRET" valeur={EDITEUR.siret} />
            <Champ libelle="Directeur de la publication" valeur={EDITEUR.directeur} />
            <Champ libelle="Contact" valeur="contact@parapass.fr" />
          </dl>
        </Bloc>

        <Bloc titre="Hébergement">
          <p className="m-0 mb-2">Le site est hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com).</p>
          <p className="m-0">Les données de l’application sont hébergées par Supabase, dans l’Union européenne (Irlande).</p>
        </Bloc>

        <Bloc titre="Un service indépendant">
          <p className="m-0">ParaPass est un outil indépendant, sans lien avec une fédération ni certification de la DGAC. Le carnet numérique complète le carnet de sauts papier, il ne s’y substitue pas.</p>
        </Bloc>

        <Bloc titre="Images et exemples">
          <p className="m-0">La vidéo et les photos d’illustration de la page d’accueil sont générées par intelligence artificielle. Les noms et les chiffres visibles dans les écrans présentés sont des exemples.</p>
        </Bloc>

        <Bloc titre="Données personnelles">
          <p className="m-0">Pour toute question sur vos données, ou pour demander leur accès, leur rectification ou leur suppression, écrivez à <a href="mailto:contact@parapass.fr" style={{ color: '#FDBA74' }}>contact@parapass.fr</a>.</p>
        </Bloc>
      </div>
    </div>
  );
}
