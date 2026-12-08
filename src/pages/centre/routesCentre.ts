// ═══════════════════════════════════════════════════════════════════════════
// Référentiel des routes de l'espace Centre DZ.
//
// Avant : les 16 écrans vivaient sous la seule URL /centre/dashboard et
// changeaient par état local → pas de favori, pas de lien partageable, le
// bouton retour du navigateur quittait l'application.
//
// Ici on garde les clés internes historiques (activeSection) et on leur associe
// un segment d'URL stable. Les composants enfants ne changent pas : ils
// continuent d'appeler onNavigate('validations'), c'est la page qui traduit.
// ═══════════════════════════════════════════════════════════════════════════

/** segment d'URL → clé interne (activeSection) */
export const URL_VERS_SECTION: Record<string, string> = {
  journee: 'dashboard',
  licencies: 'licencies',
  presents: 'presents',
  adhesions: 'demandes',
  sauts: 'sauts',
  briefing: 'briefing',
  planning: 'planning',
  equipe: 'equipe',
  pliage: 'pliage',
  tandem: 'tandem',
  attestations: 'validations',
  statistiques: 'stats',
  parametres: 'centre',
  modules: 'modules',
  academie: 'academy',
  finances: 'finances',
  messages: 'messages',
  journal: 'journal',
  materiel: 'materiel',
  securite: 'securite',
  regles: 'regles',
  rotations: 'rotations',
  'a-traiter': 'atraiter',
  suivi: 'suivi',
  'mon-espace': 'espace',
};

/** clé interne → segment d'URL (dérivée, pour ne jamais désynchroniser) */
export const SECTION_VERS_URL: Record<string, string> = Object.fromEntries(
  Object.entries(URL_VERS_SECTION).map(([url, section]) => [section, url])
);

/** Libellé affiché dans le fil d'Ariane et l'onglet du navigateur. */
export const LIBELLE_SECTION: Record<string, string> = {
  dashboard: 'Tableau de bord',
  licencies: 'Licenciés',
  presents: 'Présents du jour',
  demandes: 'Adhésions',
  sauts: 'Sauts',
  briefing: 'Briefing',
  planning: 'Planning',
  equipe: 'Équipe',
  pliage: 'Pliage',
  tandem: 'Tandem',
  validations: 'Attestations',
  stats: 'Statistiques',
  centre: 'Mon centre',
  modules: 'Modules',
  academy: 'Académie',
  finances: 'Finances',
  messages: 'Messages',
  journal: 'Journal de bord',
  materiel: 'Matériel',
  securite: 'Sécurité',
  regles: 'Référentiel Feu Vert',
  rotations: 'Avionnage',
  atraiter: 'À traiter',
  suivi: 'Suivi du centre',
  espace: 'Mon espace',
};

/** Sous-onglets adressables, par section. Le premier est celui par défaut. */
export const SOUS_ONGLETS: Record<string, readonly string[]> = {
  equipe: ['equipe', 'encadrement'],
  messages: ['conversations', 'relances'],
  // Le premier est l'onglet par défaut : la PAC ouvre l'Académie, le quiz
  // vient en troisième, après la progression des brevets.
  academy: ['pac', 'brevets', 'quiz', 'questions', 'documents'],
};

// ═══════════════════════════════════════════════════════════════════════════
// LES ESPACES DU MENU
//
// Seize entrées à plat dans la colonne de gauche : il fallait les lire toutes
// pour en trouver une. Elles tiennent désormais en CINQ ESPACES, plus la liste
// « À traiter » qui rassemble ce qui attend une décision.
//
// On ne DÉPLACE rien : chaque écran garde sa section, son URL, ses favoris.
// C'est la navigation qui se resserre — une entrée de menu par espace, une
// barre d'onglets pour ses écrans.
// ═══════════════════════════════════════════════════════════════════════════

export interface OngletGroupe {
  readonly section: string;
  readonly label: string;
  /** Quand la section a elle-même des sous-onglets, on les remonte ICI plutôt
   *  que d'empiler deux barres — « Mon équipe » s'affichait deux fois. */
  readonly sousOnglet?: string;
  /** Module à souscrire pour que l'onglet existe (clé du catalogue). */
  readonly module?: string;
}

export interface GroupeNav {
  /** Identifiant de l'espace — distinct des clés de section, pour qu'un ancien
   *  `ordre_menu` (qui nommait des sections) ne le range pas par accident. */
  readonly id: string;
  readonly label: string;
  readonly onglets: readonly OngletGroupe[];
}

/** Clé d'onglet stable : une section, ou une section + son sous-onglet. */
export function cleOnglet(o: { section: string; sousOnglet?: string }): string {
  return o.sousOnglet ? `${o.section}:${o.sousOnglet}` : o.section;
}

export const ESPACES: readonly GroupeNav[] = [
  {
    id: 'esp-traiter',
    label: 'À traiter',
    onglets: [
      { section: 'atraiter', label: "Vue d'ensemble" },
      { section: 'demandes', label: "Demandes d'adhésion" },
      { section: 'validations', label: 'Attestations de carnet' },
    ],
  },
  {
    id: 'esp-jour',
    label: "Aujourd'hui",
    onglets: [
      { section: 'dashboard', label: 'Tableau de bord' },
      { section: 'briefing', label: 'Briefing du jour' },
      { section: 'journal', label: 'Journal de bord' },
      { section: 'messages', label: 'Messages' },
    ],
  },
  {
    id: 'esp-avionnage',
    label: 'Avionnage',
    onglets: [
      { section: 'rotations', label: 'Avionnage', module: 'avionnage' },
      { section: 'tandem', label: 'Tandem', module: 'tandem' },
      { section: 'planning', label: 'Planning DZ' },
    ],
  },
  {
    id: 'esp-personnes',
    label: 'Personnes',
    onglets: [
      // « Qui est là » vient EN PREMIER : c'est la question du matin, avant
      // la liste complète des licenciés.
      { section: 'presents', label: 'Présents du jour' },
      { section: 'licencies', label: 'Mes licenciés' },
      { section: 'equipe', label: 'Encadrement du jour', sousOnglet: 'encadrement' },
      { section: 'equipe', label: 'Mon équipe', sousOnglet: 'equipe' },
      { section: 'academy', label: 'Academy', module: 'academy' },
      { section: 'sauts', label: 'Activité des sauts' },
    ],
  },
  {
    id: 'esp-materiel',
    label: 'Matériel & sécurité',
    onglets: [
      { section: 'materiel', label: 'Matériel' },
      { section: 'pliage', label: 'Pliage', module: 'pliage' },
      // Le référentiel avant la veille : c'est la règle qu'on consulte, la
      // veille n'est que le registre de ce qui a déjà eu lieu.
      { section: 'regles', label: 'Référentiel Feu Vert' },
      { section: 'securite', label: 'Veille sécurité' },
    ],
  },
  {
    id: 'esp-gestion',
    label: 'Gestion',
    onglets: [
      // Les files et le pilotage qui vivaient dans l'ancien « mode Gestion »
      // du tableau de bord : ils ont maintenant leur adresse.
      { section: 'suivi', label: 'Suivi du centre' },
      { section: 'centre', label: 'Mon centre' },
      { section: 'stats', label: 'Statistiques' },
      { section: 'modules', label: 'Modules' },
      { section: 'finances', label: 'Finances', module: 'finances' },
    ],
  },
];

/** L'espace auquel appartient une section. */
export function espaceDeSection(section: string): GroupeNav | undefined {
  return ESPACES.find(g => g.onglets.some(o => o.section === section));
}

/** Les onglets d'un espace que l'abonnement du centre rend visibles. */
export function ongletsVisibles(
  espace: GroupeNav, modulesActifs: ReadonlySet<string>
): readonly OngletGroupe[] {
  return espace.onglets.filter(o => !o.module || modulesActifs.has(o.module));
}

export const SECTION_DEFAUT = 'dashboard';
export const URL_DEFAUT = 'journee';

/** Traduit un segment d'URL en clé interne ; retombe sur la Journée si inconnu. */
export function sectionDepuisUrl(segment: string | undefined): string {
  if (!segment) return SECTION_DEFAUT;
  return URL_VERS_SECTION[segment] ?? SECTION_DEFAUT;
}

/** Construit l'URL d'un écran (avec sous-onglet facultatif). */
export function urlDeSection(section: string, sousOnglet?: string): string {
  const seg = SECTION_VERS_URL[section] ?? URL_DEFAUT;
  return sousOnglet ? `/centre/${seg}/${sousOnglet}` : `/centre/${seg}`;
}

/** Valide un sous-onglet pour une section donnée (sinon : le premier). */
export function sousOngletValide(section: string, valeur: string | undefined): string | undefined {
  const permis = SOUS_ONGLETS[section];
  if (!permis) return undefined;
  return valeur && permis.includes(valeur) ? valeur : permis[0];
}

/** Un identifiant de licencié ressemble à un UUID — sert à distinguer
 *  /centre/licencies/<uuid> d'un sous-onglet. */
export function estIdentifiant(v: string | undefined): boolean {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// ═══════════════════════════════════════════════════════════════════════════
// ORDRE DU MENU
//
// Par défaut : ce qui attend une décision, puis la journée, l'avion, les gens,
// le matériel, et l'administration en dernier.
//
// Chaque centre peut le réécrire (`centres.ordre_menu`). Un ordre enregistré
// AVANT les espaces nommait des sections (« dashboard », « rotations »…) : ces
// clés ne correspondent plus à rien et sont ignorées, le centre retrouve
// l'ordre par défaut sans que personne ait rien à refaire.
// ═══════════════════════════════════════════════════════════════════════════

export const ORDRE_MENU_DEFAUT: readonly string[] = ESPACES.map(e => e.id);

/**
 * Range les entrées du menu selon l'ordre du centre, puis l'ordre par défaut.
 *
 * Ce qu'aucun des deux ne nomme passe en fin de liste, dans l'ordre reçu :
 * un écran nouvellement ajouté au code apparaît, il ne disparaît jamais.
 */
export function ordonnerMenu<T extends { key: string }>(
  items: T[],
  ordreDuCentre: readonly string[] | null | undefined
): T[] {
  const rang = new Map<string, number>();
  (ordreDuCentre ?? []).forEach((cle, i) => { if (!rang.has(cle)) rang.set(cle, i); });
  const apres = rang.size;
  ORDRE_MENU_DEFAUT.forEach((cle, i) => { if (!rang.has(cle)) rang.set(cle, apres + i); });
  const fin = rang.size;
  return items
    .map((item, i) => ({ item, i, r: rang.get(item.key) ?? fin + i }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map(x => x.item);
}
