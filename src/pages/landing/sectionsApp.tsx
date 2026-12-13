import { CalendarDays, Gift, Globe } from 'lucide-react';
import { Explorateur, type GroupeApp } from './Explorateur';

// Les sections « en images » de la page d'accueil : chaque fonction citée est
// montrée dans l'application. Textes volontairement courts — le détail se lit
// sur l'écran, pas dans un paragraphe.

const PARACHUTISTE: GroupeApp = {
  onglet: 'Parachutiste', sous: 'Gratuit', appareil: 'iphone',
  ecrans: [
    { titre: 'Aujourd’hui', texte: 'En règle ou non, la météo, sa licence : tout se lit en ouvrant l’application.', img: 'aujourdhui', alt: 'Écran d’accueil du parachutiste : statut En règle, météo et licence' },
    { titre: 'Carnet de sauts', texte: 'Chaque saut enregistré en quelques secondes, puis validé par le moniteur.', img: 'carnet', alt: 'Carnet de sauts : la liste des sauts, mois par mois' },
    { titre: 'Progression', texte: 'Sauts évalués, note moyenne et points à travailler.', img: 'progression', alt: 'Ma Progression : sauts évalués, note moyenne et détail des scores' },
    { titre: 'Matériel', texte: 'Échéance de la voile de secours et charge alaire, avec alertes.', img: 'materiel', alt: 'Mon Matériel : parachute de secours à jour et prochaine échéance' },
    { titre: 'Académie', texte: 'Quiz sur 6 thèmes et défi du jour pour entretenir la théorie.', img: 'academie', alt: 'ParaPass Académie : grade, points et défi du jour' },
  ],
  pied: <><b>Gratuit, pour toujours.</b> Sans carte bancaire. <a href="/register" data-nav>Créer mon compte gratuit →</a></>,
};

const CENTRE: GroupeApp = {
  onglet: 'Centre', sous: 'dès 49 € HT par mois', appareil: 'ipad',
  ecrans: [
    { titre: 'Aujourd’hui', texte: 'La décision du jour : météo par public, dossiers, briefing et avions.', img: 'c-journee', alt: 'Tableau de bord du centre : décision du jour, météo par public et dossiers' },
    { titre: 'Qui peut sauter', texte: 'Les présents du jour avec brevet, matériel et alertes : l’application informe, le centre décide.', img: 'c-presents', alt: 'Présents du jour : qui est sur le terrain, avec son brevet et son matériel' },
    { titre: 'Licenciés', texte: 'Licences et certificats médicaux suivis, alertes avant expiration.', img: 'c-licencies', alt: 'Mes licenciés : la liste avec l’état de chaque dossier' },
    { titre: 'À traiter', texte: 'Adhésions, sauts et épreuves à valider, au même endroit.', img: 'c-atraiter', alt: 'À traiter : les demandes en attente du centre' },
    { titre: 'Avionnage', texte: 'Planches, file d’attente et clôture de journée (module).', img: 'c-avionnage', alt: 'Avionnage : la journée en rotations et les planches du jour' },
  ],
  pied: <><b>Essai gratuit de 30 jours.</b> Sans engagement, sans carte bancaire. <a href="/inscription-centre" data-nav>Inscrire mon centre →</a></>,
};

export function SectionDeuxExperiences() {
  return (
    <Explorateur clair sur="Une application, deux expériences"
      titre="Parachutiste ou centre, chacun voit ce qui le concerne"
      chapo="Touchez une fonction pour voir l’écran correspondant."
      groupes={[PARACHUTISTE, CENTRE]} />
  );
}

// Deux modules ont un écran à montrer (le tandem a sa propre section). Pliage et Finances ne sont pas activés
// dans le centre de démonstration : ils sont présentés en tuiles, sans capture.
const MODULES: GroupeApp = {
  onglet: 'Modules', appareil: 'ipad',
  ecrans: [
    { titre: 'Avionnage', tarif: '49,97 € par mois', texte: 'Planches horodatées, file d’attente, largueur désigné, clôture de journée. Module à part.', img: 'c-avionnage', alt: 'Module Avionnage : la journée en rotations et les planches du jour' },
    { titre: 'Academy', tarif: '29,99 € par mois', texte: 'Quiz sécurité, progression des brevets, documents officiels.', img: 'm-academy', alt: 'Module Academy : le classement du quiz sécurité du centre' },
  ],
};

const AUTRES_MODULES = [
  { titre: 'Pliage', texte: 'Pliages tracés, QR codes sur les sacs, plieurs et habilitations.', tarif: '29,99 € par mois' },
  { titre: 'Tandem', texte: 'Planning, réservations, bons cadeaux. Détaillé juste en dessous.', tarif: '19,99 € par mois' },
  { titre: 'Finances', texte: 'Encaissements, rapports et exports.', tarif: '19,99 € par mois' },
  { titre: 'Pack Studio', texte: 'Pliage, Academy, Tandem et Finances réunis. L’avionnage n’en fait pas partie.', tarif: '49,99 € par mois' },
];

export function SectionModules() {
  return (
    <Explorateur clair sur="Modules pour les centres"
      titre="Activez seulement ce dont vous avez besoin"
      chapo="Les modules s’ajoutent au socle, à la carte et sans engagement."
      groupes={[MODULES]}
      apres={
        <div className="grille3 serre quatre">
          {AUTRES_MODULES.map(m => (
            <div key={m.titre} className="tuile">
              <b>{m.titre}</b>
              <p>{m.texte}</p>
              <span className="tarif">{m.tarif}</span>
            </div>
          ))}
        </div>
      } />
  );
}

const APPRENDRE = [
  { titre: 'Académie', texte: 'Quiz sur 6 thèmes, points, grades et badges.', img: 'academie', alt: 'ParaPass Académie : grade et défi du jour', y: '8%' },
  { titre: 'Réflexe du jour', texte: 'Un scénario chronométré, une décision, 30 secondes par jour.', img: 'reflexe', alt: 'Réflexe du jour : une question chronométrée et quatre réponses', y: '6%' },
  { titre: 'Import du carnet papier', texte: 'Photographiez vos pages : l’IA lit l’écriture, vous validez.', img: 'import', alt: 'Import du carnet papier par photo', y: '34%', tarif: '4,99 € · paiement unique' },
];

export function SectionApprendre() {
  return (
    <section className="suite">
      <div className="dans">
        <div className="sur">Apprendre et s’entretenir</div>
        <h2>La théorie et les bons réflexes, un peu chaque jour</h2>
        <div className="grille3">
          {APPRENDRE.map(a => (
            <div key={a.img} className="tuile image">
              <figure><img src={`/landing/app/${a.img}.webp`} alt={a.alt} loading="lazy" decoding="async" style={{ objectPosition: `50% ${a.y}` }} /></figure>
              <b>{a.titre}</b>
              <p>{a.texte}</p>
              {a.tarif && <span className="tarif">{a.tarif}</span>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const TANDEM = [
  { icon: CalendarDays, titre: 'Planning et réservations', texte: 'Créneaux ouverts par le centre, dossiers passagers.' },
  { icon: Gift, titre: 'Bons cadeaux', texte: 'Vendus, utilisés, expirés : suivis au même endroit.' },
  { icon: Globe, titre: 'Page publique', texte: 'Le grand public réserve son baptême en ligne.' },
];

// LE TANDEM, À PART : il ne concerne pas les licenciés mais le grand public.
export function SectionTandem() {
  return (
    <section className="suite">
      <div className="dans tandem">
        <div>
          <div className="sur">Module Tandem</div>
          <h2>Les baptêmes, gérés à part</h2>
          <ul>
            {TANDEM.map(t => (
              <li key={t.titre}><i className="ico"><t.icon aria-hidden /></i><div><b>{t.titre}</b><span>{t.texte}</span></div></li>
            ))}
          </ul>
          <div className="prix"><b>19,99 € par mois</b> · en plus du socle, sans engagement</div>
        </div>
        <div className="expl-scene">
          <div className="appareil ipad">
            <img className="vu" src="/landing/app/m-tandem.webp" alt="Module Tandem : réservations, sauts effectués et chiffre d’affaires" loading="lazy" decoding="async" />
          </div>
        </div>
      </div>
    </section>
  );
}
