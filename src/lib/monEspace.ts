import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

// ═══════════════════════════════════════════════════════════════════════════
// MON ESPACE — les réglages d'affichage d'UNE personne.
//
// « Mon centre » règle ce que tout le monde voit (logo, photo de la DZ, seuils).
// Ici, chacun règle le sien : sa photo de bandeau, sa couleur, les blocs de sa
// page d'accueil. Rien de ce qui est ici ne change l'écran d'un collègue.
//
// OÙ C'EST RANGÉ. Dans `profiles.preferences.espace`, à côté du thème : le
// réglage suit la personne d'un poste à l'autre.
//
// SAUF EN DÉMONSTRATION. Le compte du centre de démonstration est partagé par
// tous les visiteurs du site : enregistré sur le serveur, le réglage de l'un
// — sa photo comprise — s'afficherait chez tous les autres. Là, rien ne part :
// le réglage reste dans le navigateur de celui qui essaie. On le reconnaît au
// CENTRE (`centres.is_demo`), pas au profil : le compte du DT de démonstration
// n'est pas marqué démo, lui.
// ═══════════════════════════════════════════════════════════════════════════

export type AccentEspace = 'orange' | 'bleu' | 'turquoise' | 'violet';

export interface BlocsAccueil {
  decision: boolean;
  tuiles: boolean;
  frise: boolean;
  terrain: boolean;
  meteo: boolean;
}

export interface MonEspace {
  /** Quelle photo habille le bandeau : celle de la DZ, la mienne, ou aucune. */
  photo: 'centre' | 'perso' | 'sans';
  photoUrl: string | null;
  /** Opacité du voile bleu nuit posé sur la photo, en pourcentage. */
  voile: number;
  /** Cadrage vertical de la photo, de 0 (haut) à 100 (bas). */
  cadrage: number;
  accent: AccentEspace;
  /** Confort : l'air d'origine. Compact : moins d'espace entre les blocs. */
  densite: 'confort' | 'compact';
  /** Mot d'accueil avant le prénom ; vide = pas de mot d'accueil. */
  salut: string;
  blocs: BlocsAccueil;
}

export const ESPACE_DEFAUT: MonEspace = {
  photo: 'centre', photoUrl: null, voile: 78, cadrage: 50,
  accent: 'orange', densite: 'confort', salut: 'Bonjour',
  blocs: { decision: true, tuiles: true, frise: true, terrain: true, meteo: true },
};

/** Les couleurs proposées — toutes lisibles sur fond clair comme sur fond sombre. */
export const ACCENTS: Record<AccentEspace, { label: string; couleur: string }> = {
  orange: { label: 'Orange ParaPass', couleur: '#F97316' },
  bleu: { label: 'Bleu', couleur: '#2B8AD6' },
  turquoise: { label: 'Turquoise', couleur: '#12A39B' },
  violet: { label: 'Violet', couleur: '#8B6CF0' },
};

export const LIBELLE_BLOC: Record<keyof BlocsAccueil, string> = {
  decision: 'Décision du jour et briefing',
  tuiles: 'Les quatre chiffres du jour',
  frise: 'La journée en rotations',
  terrain: 'Sur le terrain',
  meteo: 'Vent, prévision et point de largage',
};

const borne = (v: unknown, min: number, max: number, defaut: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : defaut;

/** Lit un réglage enregistré sans lui faire confiance : tout ce qui manque ou
 *  ne ressemble à rien retombe sur la valeur par défaut. */
export function lireEspace(brut: unknown): MonEspace {
  const e = (brut && typeof brut === 'object' ? brut : {}) as Record<string, unknown>;
  const b = (e.blocs && typeof e.blocs === 'object' ? e.blocs : {}) as Record<string, unknown>;
  const photoUrl = typeof e.photoUrl === 'string' && e.photoUrl ? e.photoUrl : null;
  const photo = e.photo === 'sans' ? 'sans' : e.photo === 'perso' && photoUrl ? 'perso' : 'centre';
  return {
    photo, photoUrl,
    voile: borne(e.voile, 30, 95, ESPACE_DEFAUT.voile),
    cadrage: borne(e.cadrage, 0, 100, ESPACE_DEFAUT.cadrage),
    accent: typeof e.accent === 'string' && e.accent in ACCENTS ? e.accent as AccentEspace : 'orange',
    densite: e.densite === 'compact' ? 'compact' : 'confort',
    salut: typeof e.salut === 'string' ? e.salut.slice(0, 30) : ESPACE_DEFAUT.salut,
    blocs: {
      decision: b.decision !== false, tuiles: b.tuiles !== false, frise: b.frise !== false,
      terrain: b.terrain !== false, meteo: b.meteo !== false,
    },
  };
}

const cleLocale = (userId: string) => `parapass.espace.${userId}`;

interface ProfilEspace {
  id: string;
  is_demo?: boolean;
  preferences?: Record<string, unknown> | null;
}

/**
 * Le réglage de la personne connectée, et de quoi l'enregistrer.
 * `enregistrer` renvoie un message d'erreur, ou `null` si tout s'est bien passé.
 */
export function useMonEspace(profil: ProfilEspace | null | undefined, centreDemo: boolean): {
  espace: MonEspace;
  local: boolean;
  enregistrer: (e: MonEspace) => Promise<string | null>;
} {
  const id = profil?.id;
  const local = profil?.is_demo === true || centreDemo;
  const [espace, setEspace] = useState<MonEspace>(ESPACE_DEFAUT);

  useEffect(() => {
    if (!id) return;
    if (local) {
      try { setEspace(lireEspace(JSON.parse(localStorage.getItem(cleLocale(id)) ?? 'null'))); }
      catch { setEspace(ESPACE_DEFAUT); }
      return;
    }
    setEspace(lireEspace(profil?.preferences?.espace));
    // Le profil chargé à la connexion fait foi ; on ne relit pas à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, local]);

  const enregistrer = useCallback(async (e: MonEspace): Promise<string | null> => {
    if (!id) return 'Vous n’êtes pas connecté.';
    if (local) {
      try { localStorage.setItem(cleLocale(id), JSON.stringify(e)); }
      catch { return 'Ce navigateur refuse d’enregistrer (photo trop lourde ou navigation privée).'; }
      setEspace(e);
      return null;
    }
    // Les préférences portent aussi le thème et les notifications : on relit
    // avant d'écrire pour ne remplacer QUE la clé « espace ».
    const { data: lu, error: e1 } = await supabase
      .from('profiles').select('preferences').eq('id', id).maybeSingle();
    if (e1) return e1.message;
    const existant = (lu?.preferences as Record<string, unknown> | null) ?? {};
    const { data: ecrit, error: e2 } = await supabase
      .from('profiles').update({ preferences: { ...existant, espace: e } }).eq('id', id).select('id');
    if (e2 || !ecrit?.length) return e2?.message ?? 'Le réglage n’a pas pu être enregistré.';
    setEspace(e);
    return null;
  }, [id, local]);

  return { espace, local, enregistrer };
}

/** L'image du bandeau, une fois le choix de la personne appliqué. */
export function photoDuBandeau(espace: MonEspace, fondDuCentre: string | null | undefined): string | null {
  if (espace.photo === 'sans') return null;
  if (espace.photo === 'perso' && espace.photoUrl) return espace.photoUrl;
  return fondDuCentre ?? null;
}

/** Le fond CSS du bandeau : la photo sous son voile bleu nuit. */
export function fondBandeau(url: string, voile: number, cadrage: number): string {
  const bas = (voile / 100).toFixed(2);
  const haut = (voile / 100 * 0.25).toFixed(2);
  return `linear-gradient(180deg, rgba(11,29,58,${haut}) 0%, rgba(11,29,58,${bas}) 100%), center ${cadrage}% / cover no-repeat url("${url}")`;
}
