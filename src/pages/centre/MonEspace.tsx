import { useEffect, useRef, useState } from 'react';
import { Check, ImageIcon, RotateCcw, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  ACCENTS, ESPACE_DEFAUT, LIBELLE_BLOC, fondBandeau, photoDuBandeau,
  type AccentEspace, type BlocsAccueil, type MonEspace,
} from '../../lib/monEspace';
import { reduire } from './PhotoFondCentre';

// ═══════════════════════════════════════════════════════════════════════════
// MON ESPACE — l'écran de réglage. Chaque geste se voit tout de suite dans
// l'aperçu ; rien n'est écrit tant qu'on n'a pas cliqué « Enregistrer ».
// ═══════════════════════════════════════════════════════════════════════════

const carte = { background: 'var(--c-card)', border: '1px solid var(--c-border)' } as const;

function Choix<T extends string>({ valeur, options, onChange, nom }: {
  valeur: T; options: { cle: T; label: string; desactive?: boolean }[]; onChange: (v: T) => void; nom: string;
}) {
  return (
    <div role="radiogroup" aria-label={nom} className="flex gap-2 flex-wrap">
      {options.map(o => (
        <button key={o.cle} type="button" role="radio" aria-checked={valeur === o.cle}
          disabled={o.desactive} onClick={() => onChange(o.cle)}
          className="px-3.5 rounded-xl text-[13px] font-semibold disabled:opacity-40"
          style={{
            minHeight: 40,
            background: valeur === o.cle ? 'rgba(37,99,235,0.12)' : 'var(--c-surface)',
            color: valeur === o.cle ? 'var(--c-text)' : 'var(--c-muted)',
            border: `1px solid ${valeur === o.cle ? '#2563EB' : 'var(--c-border)'}`,
          }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function MonEspaceSection({ espace, local, enregistrer, userId, centreId, prenom, centreNom, fondDuCentre }: {
  espace: MonEspace;
  /** Compte de démonstration : le réglage reste dans ce navigateur. */
  local: boolean;
  enregistrer: (e: MonEspace) => Promise<string | null>;
  userId: string; centreId: string | undefined; prenom: string; centreNom: string;
  fondDuCentre: string | null;
}) {
  const [brouillon, setBrouillon] = useState<MonEspace>(espace);
  const [envoi, setEnvoi] = useState(false);
  const [etat, setEtat] = useState<'repos' | 'enregistrement' | 'enregistre'>('repos');
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);

  // Le réglage enregistré arrive après le premier rendu : on repart de lui.
  useEffect(() => { setBrouillon(espace); }, [espace]);

  const change = (morceau: Partial<MonEspace>) => { setBrouillon(b => ({ ...b, ...morceau })); setEtat('repos'); };
  const modifie = JSON.stringify(brouillon) !== JSON.stringify(espace);

  const choisirPhoto = async (fichier: File | undefined) => {
    if (!fichier) return;
    setErreur(null);
    if (!/^image\//.test(fichier.type) && !/\.(jpe?g|png|webp|heic)$/i.test(fichier.name)) {
      setErreur('Choisissez une photo (JPG, PNG ou WebP).'); return;
    }
    setEnvoi(true);
    try {
      if (local) {
        // Démonstration : la photo reste dans ce navigateur, en plus petit pour
        // tenir dans sa mémoire locale.
        const blob = await reduire(fichier, 1280);
        const url = await new Promise<string>((ok, ko) => {
          const l = new FileReader();
          l.onload = () => ok(l.result as string); l.onerror = () => ko(new Error('Lecture impossible'));
          l.readAsDataURL(blob);
        });
        change({ photo: 'perso', photoUrl: url });
      } else {
        if (!centreId) throw new Error('centre introuvable');
        // Même seau que le logo et la photo de la DZ, donc mêmes droits : le
        // nom commence par `logo-<centre>.`, seul un admin de ce centre écrit.
        const chemin = `logo-${centreId}.perso-${userId}.jpg`;
        const blob = await reduire(fichier);
        const { error } = await supabase.storage.from('centre-logos')
          .upload(chemin, blob, { upsert: true, contentType: 'image/jpeg' });
        if (error) throw error;
        const { data: { publicUrl } } = supabase.storage.from('centre-logos').getPublicUrl(chemin);
        change({ photo: 'perso', photoUrl: `${publicUrl}?t=${Date.now()}` });
      }
    } catch (e) {
      setErreur(`La photo n’a pas pu être chargée : ${e instanceof Error ? e.message : 'erreur inconnue'}`);
    } finally {
      setEnvoi(false);
      if (champ.current) champ.current.value = '';
    }
  };

  const valider = async () => {
    setEtat('enregistrement'); setErreur(null);
    const e = await enregistrer(brouillon);
    if (e) { setErreur(e); setEtat('repos'); return; }
    setEtat('enregistre');
  };

  const image = photoDuBandeau(brouillon, fondDuCentre);
  const date = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const salut = brouillon.salut.trim() ? `${brouillon.salut.trim()} ${prenom}`.trim() : '';
  const accent = ACCENTS[brouillon.accent].couleur;

  return (
    <div className="space-y-5" style={{ maxWidth: 860 }}>
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--c-text)' }}>Mon espace</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--c-muted)' }}>
          Ces réglages ne concernent que vous. Ce que voient vos licenciés et vos collègues se règle dans Gestion, « Mon centre ».
          {local && ' Sur ce compte de démonstration, ils restent dans ce navigateur.'}
        </p>
      </div>

      {/* ── APERÇU ── le bandeau tel qu'il sera sur « Aujourd'hui ». */}
      <section className="rounded-2xl p-4" style={carte} aria-label="Aperçu">
        <p className="text-xs font-bold uppercase mb-3" style={{ color: 'var(--c-dim)', letterSpacing: '1.2px' }}>Aperçu</p>
        <div className="rounded-2xl overflow-hidden flex items-end p-5"
          style={{
            minHeight: 170,
            background: image ? fondBandeau(image, brouillon.voile, brouillon.cadrage) : 'var(--c-surface)',
            border: image ? undefined : '1px dashed var(--c-border)',
          }}>
          <div>
            <p className="text-[13px] font-semibold" style={{ color: image ? 'rgba(255,255,255,0.86)' : 'var(--c-muted)' }}>
              {salut ? `${salut} · ` : ''}<span className="capitalize">{date}</span> · {centreNom}
            </p>
            <p className="text-[22px] sm:text-[28px]" style={{ fontWeight: 800, lineHeight: 1.15, color: image ? '#fff' : 'var(--c-text)' }}>
              18 sur le terrain, rotation 4 à l’embarquement
            </p>
          </div>
        </div>
        <div className="mt-3 inline-flex items-center gap-2.5 text-[13px] font-semibold"
          style={{ padding: '9px 12px', background: `color-mix(in srgb, ${accent} 12%, transparent)`, color: accent,
                   borderLeft: `2px solid ${accent}`, borderRadius: '0 8px 8px 0' }}>
          Aujourd’hui <span className="font-normal" style={{ color: 'var(--c-muted)' }}>— l’entrée active du menu</span>
        </div>
      </section>

      {/* ── LA PHOTO ── */}
      <section className="rounded-2xl p-5 space-y-4" style={carte}>
        <div>
          <h2 className="text-[15px] font-semibold" style={{ color: 'var(--c-text)' }}>Photo du bandeau</h2>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--c-muted)' }}>En haut de la page « Aujourd’hui ».</p>
        </div>
        <Choix nom="Photo du bandeau" valeur={brouillon.photo} onChange={v => change({ photo: v })}
          options={[
            { cle: 'perso', label: 'Ma photo', desactive: !brouillon.photoUrl },
            { cle: 'centre', label: fondDuCentre ? 'La photo de la DZ' : 'La photo de la DZ (aucune)' },
            { cle: 'sans', label: 'Sans photo' },
          ]} />
        <div className="flex items-center gap-3 flex-wrap">
          <input ref={champ} type="file" accept="image/*" className="sr-only" id="photo-mon-espace"
            onChange={e => choisirPhoto(e.target.files?.[0])} />
          <label htmlFor="photo-mon-espace"
            className="inline-flex items-center gap-2 px-4 rounded-xl text-[14px] font-bold text-white cursor-pointer"
            style={{ minHeight: 44, background: 'var(--action-fond, #2563EB)', opacity: envoi ? 0.6 : 1 }}>
            <Upload className="w-4 h-4" aria-hidden />
            {envoi ? 'Chargement…' : brouillon.photoUrl ? 'Changer ma photo' : 'Choisir ma photo'}
          </label>
          {!brouillon.photoUrl && (
            <span className="inline-flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--c-muted)' }}>
              <ImageIcon className="w-4 h-4" aria-hidden /> Une photo en largeur rend mieux ; en hauteur, réglez le cadrage.
            </span>
          )}
        </div>
        {image && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>
              Voile sur la photo
              <input type="range" min={30} max={95} value={brouillon.voile} className="w-full mt-2"
                onChange={e => change({ voile: Number(e.target.value) })} />
              <span className="flex justify-between text-xs font-normal" style={{ color: 'var(--c-muted)' }}>
                <span>photo plus visible</span><span>texte plus lisible</span>
              </span>
            </label>
            <label className="block text-[13px] font-semibold" style={{ color: 'var(--c-text)' }}>
              Cadrage
              <input type="range" min={0} max={100} value={brouillon.cadrage} className="w-full mt-2"
                onChange={e => change({ cadrage: Number(e.target.value) })} />
              <span className="flex justify-between text-xs font-normal" style={{ color: 'var(--c-muted)' }}>
                <span>haut de la photo</span><span>bas de la photo</span>
              </span>
            </label>
          </div>
        )}
      </section>

      {/* ── COULEUR ET MOT D'ACCUEIL ── */}
      <section className="rounded-2xl p-5 space-y-4" style={carte}>
        <div>
          <h2 className="text-[15px] font-semibold mb-2" style={{ color: 'var(--c-text)' }}>Ma couleur</h2>
          <div role="radiogroup" aria-label="Ma couleur" className="flex gap-2 flex-wrap">
            {(Object.keys(ACCENTS) as AccentEspace[]).map(cle => (
              <button key={cle} type="button" role="radio" aria-checked={brouillon.accent === cle}
                onClick={() => change({ accent: cle })}
                className="inline-flex items-center gap-2 px-3 rounded-xl text-[13px] font-semibold"
                style={{ minHeight: 40, background: 'var(--c-surface)', color: 'var(--c-text)',
                         border: `1px solid ${brouillon.accent === cle ? ACCENTS[cle].couleur : 'var(--c-border)'}` }}>
                <span className="w-4 h-4 rounded-full inline-flex items-center justify-center" style={{ background: ACCENTS[cle].couleur }}>
                  {brouillon.accent === cle && <Check className="w-3 h-3 text-white" aria-hidden />}
                </span>
                {ACCENTS[cle].label}
              </button>
            ))}
          </div>
          <p className="text-xs mt-2" style={{ color: 'var(--c-muted)' }}>Elle marque l’entrée active de votre menu.</p>
        </div>
        <div>
          <h2 className="text-[15px] font-semibold mb-2" style={{ color: 'var(--c-text)' }}>Densité</h2>
          <div role="radiogroup" aria-label="Densité" className="flex gap-2 flex-wrap">
            {([['confort', 'Confort'], ['compact', 'Compact']] as const).map(([cle, libelle]) => (
              <button key={cle} type="button" role="radio" aria-checked={brouillon.densite === cle}
                onClick={() => change({ densite: cle })}
                className="px-4 rounded-xl text-[13px] font-semibold"
                style={{ minHeight: 40, background: 'var(--c-surface)', color: 'var(--c-text)',
                         border: `1px solid ${brouillon.densite === cle ? accent : 'var(--c-border)'}` }}>
                {libelle}
              </button>
            ))}
          </div>
          <p className="text-xs mt-2" style={{ color: 'var(--c-muted)' }}>
            Compact resserre les blocs pour en voir plus à l’écran. La taille du texte ne change pas.
          </p>
        </div>
        <label className="block text-[13px] font-semibold" style={{ color: 'var(--c-text)', maxWidth: 320 }}>
          Mot d’accueil
          <input type="text" value={brouillon.salut} maxLength={30} placeholder="Bonjour"
            onChange={e => change({ salut: e.target.value })}
            className="w-full mt-1.5 px-3 rounded-xl text-[14px] font-normal"
            style={{ minHeight: 44, background: 'var(--c-surface)', border: '1px solid var(--c-border)', color: 'var(--c-text)' }} />
          <span className="text-xs font-normal" style={{ color: 'var(--c-muted)' }}>Suivi de votre prénom. Laissez vide pour ne rien afficher.</span>
        </label>
      </section>

      {/* ── LES BLOCS ── */}
      <section className="rounded-2xl p-5" style={carte}>
        <h2 className="text-[15px] font-semibold" style={{ color: 'var(--c-text)' }}>Ma page « Aujourd’hui »</h2>
        <p className="text-[13px] mt-0.5 mb-3" style={{ color: 'var(--c-muted)' }}>
          Décochez ce dont vous ne vous servez pas. Les alertes et ce qui reste à faire s’affichent toujours.
        </p>
        <div className="space-y-1">
          {(Object.keys(LIBELLE_BLOC) as (keyof BlocsAccueil)[]).map(cle => (
            <label key={cle} className="flex items-center gap-3 text-[14px] cursor-pointer" style={{ color: 'var(--c-text)', minHeight: 40 }}>
              <input type="checkbox" checked={brouillon.blocs[cle]} className="w-4 h-4"
                onChange={e => change({ blocs: { ...brouillon.blocs, [cle]: e.target.checked } })} />
              {LIBELLE_BLOC[cle]}
            </label>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={valider} disabled={!modifie || etat === 'enregistrement'}
          className="px-5 rounded-xl text-sm font-bold text-white disabled:opacity-50"
          style={{ background: '#F97316', minHeight: 44 }}>
          {etat === 'enregistrement' ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        <button type="button" onClick={() => change({ ...ESPACE_DEFAUT, photoUrl: brouillon.photoUrl })}
          className="inline-flex items-center gap-2 px-4 rounded-xl text-sm font-semibold"
          style={{ minHeight: 44, color: 'var(--c-muted)', border: '1px solid var(--c-border)' }}>
          <RotateCcw className="w-4 h-4" aria-hidden /> Revenir aux réglages d’origine
        </button>
        {etat === 'enregistre' && !modifie && (
          <span role="status" className="inline-flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: 'var(--sev-conforme)' }}>
            <Check className="w-4 h-4" aria-hidden /> Enregistré
          </span>
        )}
      </div>
      {erreur && <p role="alert" className="text-[13px]" style={{ color: 'var(--sev-critique)' }}>{erreur}</p>}
    </div>
  );
}
