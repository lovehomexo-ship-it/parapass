import { useState } from 'react';
import {
  ShieldCheck, Lock, FileLock2, GitBranch, AlertTriangle, Check, Info, ListChecks, FileCheck,
  Scale, BadgeCheck, HeartPulse, PackageCheck, Baby, Bird, Camera, CloudSun, ClipboardCheck, Users,
  Package, ScanSearch, RotateCcw, HardHat, type LucideIcon,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════════
// SÉCURITÉ ET CONFORMITÉ — la section qu'un directeur technique, un président
// de club, ou quiconque doit VÉRIFIER, vient chercher.
//
// ELLE NE PROMET RIEN QUE LE PRODUIT NE TIENNE. Chaque règle correspond à une
// règle réellement chargée en base (`regles_securite`), avec la référence
// fédérale qui la fonde. Les chiffres cités sont comptés, pas estimés :
// 14 règles actives, 10 bloquantes, 7 non levables, 459 valeurs de la DT 48.
//
// ET ELLE DIT CE QUE PARAPASS NE FAIT PAS. Un périmètre déclaré vaut mieux
// qu'une promesse sans limite.
//
// LA FORME : on ne lit qu'une chose à la fois. Trois onglets, et dans le
// premier, une pastille par règle — on touche celle qui intéresse, son détail
// s'affiche. Rien n'a été retiré du fond, seulement du mur de texte.
// Les styles sont dans landingChute.css (sous `.lpv`).
// ═══════════════════════════════════════════════════════════════════════════

type Niveau = 'ferme' | 'bloquant' | 'vigilance';
interface Regle { code: string; court: string; titre: string; detail: string; ref: string; niveau: Niveau; icon: LucideIcon }

/** Les règles réellement chargées, avec le texte qui les fonde. */
const REGLES: Regle[] = [
  { code: 'VOI-001', court: 'Taille de voile', icon: Scale, niveau: 'ferme', titre: 'Surface de voilure minimale',
    detail: 'Poids nu croisé avec le nombre de sauts : 459 valeurs, 9 tranches d’expérience. Une voile sous le minimum refuse l’embarquement.',
    ref: 'Directive technique n° 48, applicable au 09/02/2024' },
  { code: 'LIC-001', court: 'Licence', icon: BadgeCheck, niveau: 'ferme', titre: 'Licence valide',
    detail: 'Contrôlée à la date du saut, pas à l’inscription. Expirée ou absente : refus.',
    ref: 'Règlement fédéral des licences, 18/11/2023' },
  { code: 'MED-001', court: 'Certificat médical', icon: HeartPulse, niveau: 'ferme', titre: 'Certificat médical de non contre-indication',
    detail: 'Échéance vérifiée le jour même. ParaPass garde la date, jamais le contenu médical.',
    ref: 'Règlement médical · CACI' },
  { code: 'MAT-001', court: 'Pliage du secours', icon: PackageCheck, niveau: 'ferme', titre: 'Pliage du secours dans sa périodicité',
    detail: 'Lu sur la dernière maintenance tracée du matériel, pas sur une déclaration.',
    ref: 'DT n° 50 — maintenance et pliage' },
  { code: 'MIN-001', court: 'Mineur', icon: Baby, niveau: 'ferme', titre: 'Mineur : âge et autorisation',
    detail: 'Sans date de naissance, ParaPass refuse de deviner la majorité.',
    ref: 'DT n° 49 — encadrement et progression' },
  { code: 'QUA-001', court: 'Wingsuit', icon: Bird, niveau: 'ferme', titre: 'Qualification wingsuit',
    detail: 'Exigée dès que le saut est déclaré wingsuit.',
    ref: 'DT n° 59 — wingsuit' },
  { code: 'QUA-002', court: 'Caméra', icon: Camera, niveau: 'ferme', titre: 'Qualification d’emport de caméra',
    detail: 'Exigée pour tout saut avec appareil de prise de vue.',
    ref: 'DT n° 52 — vidéo et prise de vue' },
  { code: 'BRV-001', court: 'Météo et niveau', icon: CloudSun, niveau: 'bloquant', titre: 'Météo confrontée au niveau du pratiquant',
    detail: 'Le vent signé au briefing est comparé au plafond de chaque public. Une même journée laisse sauter les confirmés et suspend la PAC.',
    ref: 'Seuils du centre, paramétrés par le directeur technique' },
  { code: 'BRF-001', court: 'Briefing', icon: ClipboardCheck, niveau: 'bloquant', titre: 'Briefing du jour acquitté',
    detail: 'Nominatif et horodaté. Sans briefing publié, la règle est sans objet.',
    ref: 'Règle du centre' },
  { code: 'ENC-001', court: 'Encadrement', icon: Users, niveau: 'bloquant', titre: 'Encadrement de la séance couvert',
    detail: 'Vérifié au niveau de la rotation, pas seulement de la personne.',
    ref: 'DT n° 49 — encadrement et progression' },
  { code: 'MAT-002', court: 'Pliage du principal', icon: Package, niveau: 'vigilance', titre: 'Pliage du principal tracé',
    detail: 'Signalé au chef d’avionnage, qui tranche. Sa décision est journalisée.', ref: 'DT n° 53' },
  { code: 'MAT-003', court: 'Vérification du jour', icon: ScanSearch, niveau: 'vigilance', titre: 'Vérification du principal du jour',
    detail: 'Signalé au chef d’avionnage, qui tranche. Sa décision est journalisée.', ref: 'DT n° 54' },
  { code: 'REP-001', court: 'Reprise', icon: RotateCcw, niveau: 'vigilance', titre: 'Reprise après interruption',
    detail: 'Signalé au chef d’avionnage, qui tranche. Sa décision est journalisée.', ref: 'DT n° 49' },
  { code: 'EQP-001', court: 'Casque', icon: HardHat, niveau: 'vigilance', titre: 'Casque des non-brevetés',
    detail: 'Signalé au chef d’avionnage, qui tranche. Sa décision est journalisée.', ref: 'DT n° 51' },
];

const NIVEAUX: Record<Niveau, { nom: string; phrase: string }> = {
  ferme:     { nom: 'Bloquant · non levable', phrase: 'Personne ne peut lever cette règle, pas même le directeur technique.' },
  bloquant:  { nom: 'Bloquant',               phrase: 'Bloque l’embarquement tant que la condition n’est pas remplie.' },
  vigilance: { nom: 'Vigilance',              phrase: 'N’empêche pas d’embarquer : attire l’attention de celui qui décide.' },
};

const ARCHITECTURE = [
  { icon: Lock, titre: 'Contrôlé en base, pas à l’écran',
    texte: 'Un appel direct à l’API est refusé comme un clic dans l’application. Contourner l’interface ne contourne rien.' },
  { icon: ShieldCheck, titre: 'Donnée absente = refus',
    texte: 'Un document manquant ne passe jamais pour conforme. Le silence ne vaut pas autorisation.' },
  { icon: GitBranch, titre: 'Référentiel versionné',
    texte: 'Une règle ne se modifie pas, elle se republie. On peut rejouer une journée avec les règles de ce jour-là.' },
  { icon: FileLock2, titre: 'Journal chaîné',
    texte: 'Chaque décision est horodatée et hachée sur la précédente. Retirer une ligne casse la chaîne, et cela se voit.' },
];

const POUR_UN_CONTROLE = [
  'La preuve de la conformité au moment du saut, pas d’un contrôle annuel.',
  'Qui a levé une dérogation, quand, et pour quel motif.',
  'Les points les plus accidentogènes contrôlés à chaque fois : charge alaire, reprise, météo.',
  'Aucune donnée de santé conservée : seulement l’échéance du certificat.',
  'Un historique de sauts vérifiable par QR code.',
];

const LIMITES = [
  'Il ne remplace pas le directeur technique : l’application informe, l’humain décide.',
  'Il ne mesure pas la météo : il lit l’observation signée au briefing et les seuils du centre.',
  'Il ne contrôle pas physiquement le matériel : il trace qui a vérifié, et quand.',
  'Le contrôle automatique de l’assurance responsabilité civile n’est pas encore actif.',
];

const ONGLETS = [
  { id: 'regles', nom: 'Les 14 règles', icon: ListChecks },
  { id: 'socle', nom: 'Pourquoi ça tient', icon: ShieldCheck },
  { id: 'controle', nom: 'Contrôle et limites', icon: FileCheck },
] as const;

export function SectionSecurite() {
  const [onglet, setOnglet] = useState<typeof ONGLETS[number]['id']>('regles');
  const [choix, setChoix] = useState(0);
  const r = REGLES[choix];

  return (
    <section id="securite" className="suite secu">
      {/* Le bandeau : la photo d'abord, le titre dessus. */}
      <div className="secu-bandeau">
        <img src="/landing/img/pose.webp" alt="Le directeur technique suit la journée sur son ordinateur, dans le hangar" loading="lazy" decoding="async" />
        <div className="dans">
          <div className="sur">Sécurité et conformité · Feu Vert</div>
          <h2>La sécurité n’est pas un écran. C’est une règle en base.</h2>
          <p className="chapo">Vérifiées avant chaque embarquement. L’application informe, le centre décide.</p>
        </div>
      </div>

      <div className="dans">
        {/* Les chiffres, comptés et non arrondis. */}
        <div className="chiffres">
          <div><b>14</b><span>règles actives</span></div>
          <div><b>10</b><span>bloquantes</span></div>
          <div><b>7</b><span>que nul ne peut lever</span></div>
          <div><b>459</b><span>valeurs DT 48 chargées</span></div>
        </div>

        <div className="expl-onglets secu-onglets" role="group" aria-label="Choisir un volet">
          {ONGLETS.map(o => (
            <button key={o.id} type="button" aria-pressed={o.id === onglet} onClick={() => setOnglet(o.id)}>
              <o.icon aria-hidden /><b>{o.nom}</b>
            </button>
          ))}
        </div>

        {onglet === 'regles' && (
          <div className="expl expl-ipad secu-regles">
            <div>
              <p className="secu-aide">Touchez une règle pour voir ce qu’elle vérifie.</p>
              <div className="secu-pastilles">
                {REGLES.map((x, n) => (
                  <button key={x.code} type="button" className={x.niveau} aria-pressed={n === choix} onClick={() => setChoix(n)}>
                    <x.icon aria-hidden /><span>{x.court}</span>
                    {x.niveau === 'ferme' && <Lock className="cadenas" aria-label="non levable" />}
                  </button>
                ))}
              </div>
              <div className={`secu-detail ${r.niveau}`} aria-live="polite">
                <div className="secu-tete">
                  <i className="ico"><r.icon aria-hidden /></i>
                  <div>
                    <span className="secu-niveau">{r.niveau === 'vigilance' ? <AlertTriangle aria-hidden /> : <Lock aria-hidden />}{NIVEAUX[r.niveau].nom} · {r.code}</span>
                    <b>{r.titre}</b>
                  </div>
                </div>
                <p>{r.detail}</p>
                <p className="secu-phrase">{NIVEAUX[r.niveau].phrase}</p>
                <p className="secu-ref">{r.ref}</p>
              </div>
            </div>
            <div className="expl-scene">
              <div className="appareil ipad">
                <img className="vu" src="/landing/app/c-feuvert.webp" alt="Référentiel Feu Vert du centre : la liste des règles en vigueur, bloquantes ou en vigilance" loading="lazy" decoding="async" />
              </div>
            </div>
          </div>
        )}

        {onglet === 'socle' && (
          <div className="grille3 secu-socle">
            {ARCHITECTURE.map(a => (
              <div key={a.titre} className="tuile">
                <i className="ico"><a.icon aria-hidden /></i>
                <b>{a.titre}</b>
                <p>{a.texte}</p>
              </div>
            ))}
          </div>
        )}

        {onglet === 'controle' && (
          <div className="secu-deux">
            <div className="tuile vert">
              <b><ShieldCheck aria-hidden />En cas de contrôle ou de litige</b>
              <ul>{POUR_UN_CONTROLE.map(a => <li key={a}><Check aria-hidden />{a}</li>)}</ul>
            </div>
            {/* L'HONNÊTETÉ EST UN ARGUMENT, surtout devant quelqu'un dont le
                métier est d'évaluer ce qu'on lui présente. */}
            <div className="tuile">
              <b><Info aria-hidden />Ce que ParaPass ne fait pas</b>
              <ul>{LIMITES.map(l => <li key={l}><span className="puce" aria-hidden />{l}</li>)}</ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
