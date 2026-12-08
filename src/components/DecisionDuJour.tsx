import { useEffect, useState, type ComponentType } from 'react';
import { CheckCircle2, AlertTriangle, XOctagon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { surface, enTeteSection, action, SEVERITE_COULEUR, type Severite } from '../lib/jetons';
import { ecartVent, libelleVent, type Vent } from '../lib/vent';
import { ymdLocal } from '../lib/datetime';
import { ErrorBoundary } from './ErrorBoundary';
import { useMeteoAltitude, indexHeureCourante, kmhEnKt } from '../lib/meteoAltitude';
import { useCurrencyRules } from '../lib/currency';
import { evaluerTousPublics, type SeuilsPublic, type MesuresMeteo, type Feu } from '../lib/meteoPublics';
import {
  verdictMeteo, computeReadiness, DEFAULT_METEO_SEUILS,
  type MeteoSeuils, type MeteoLevel, type PresentDecision,
} from '../lib/decision';

// Icônes vectorielles (famille unique) — plus d'emojis système 🟢🟠🔴.
// P13 — les feux sont des ÉTATS : ils passent par les jetons de sévérité, qui
// s'assombrissent en thème clair. Les teintes en dur (#34D399, #F87171…) n'y
// faisaient que 1,7 à 2,5:1 — invisibles sur fond clair.
const LEVEL_UI: Record<MeteoLevel, { Icon: ComponentType<{ className?: string }>; label: string; color: string; bg: string; border: string }> = {
  vert:   { Icon: CheckCircle2,  label: 'Feu vert',    ...teinte('conforme') },
  orange: { Icon: AlertTriangle, label: 'Vigilance',   ...teinte('vigilance') },
  rouge:  { Icon: XOctagon,      label: 'Défavorable', ...teinte('critique') },
};

function teinte(s: Severite) {
  const c = SEVERITE_COULEUR[s];
  return {
    color: c,
    bg: `color-mix(in srgb, ${c} 12%, transparent)`,
    border: `color-mix(in srgb, ${c} 35%, transparent)`,
  };
}

// Feux du récapitulatif par public — mêmes jetons que la grille « Qui peut
// sauter ? », pour que l'œil fasse le lien immédiatement.
const FEU_COULEUR: Record<Feu, string> = {
  vert: SEVERITE_COULEUR.conforme, orange: SEVERITE_COULEUR.vigilance, rouge: SEVERITE_COULEUR.critique,
};

function DecisionInner({ centreId }: { centreId: string }) {
  const { payload, loading: meteoLoading } = useMeteoAltitude(centreId);
  const { rules: currencyRules } = useCurrencyRules();
  const [seuils, setSeuils] = useState<MeteoSeuils>(DEFAULT_METEO_SEUILS);
  const [presents, setPresents] = useState<PresentDecision[]>([]);
  const [seuilsPublics, setSeuilsPublics] = useState<SeuilsPublic[]>([]);

  useEffect(() => {
    if (!centreId) return;
    // Seuils paramétrables (repli en dur si aucune ligne).
    supabase.from('meteo_seuils').select('*').eq('centre_id', centreId).maybeSingle()
      .then(({ data, error }) => {
        if (error) { console.error('Chargement seuils météo échoué :', error); return; }
        if (data) setSeuils(data as MeteoSeuils);
      });
  }, [centreId]);

  // « Présents prêts » vient désormais du MOTEUR D'APTITUDE (P2), plus d'un
  // second calcul local. computeReadiness ne bloquait que sur un document
  // 'expire' et jamais sur 'inconnu' : un document ABSENT passait donc pour
  // conforme, et la tuile annonçait « aucun blocage détecté » pendant que
  // l'aptitude listait trois blocages sur la même personne.
  const [aptitude, setAptitude] = useState<{ nom: string; prenom: string; statut: string; nb_blocages: number; motifs: Array<{ libelle: string; severite: string; levee: boolean }> }[] | null>(null);

  useEffect(() => {
    if (!centreId) return;
    supabase.from('meteo_seuils_public').select('*').eq('centre_id', centreId)
      .then(({ data, error }) => {
        if (error) { console.error('Seuils par public — chargement échoué :', {
          code: error.code, message: error.message, details: error.details, hint: error.hint }); return; }
        setSeuilsPublics((data ?? []) as SeuilsPublic[]);
      });
  }, [centreId]);

  useEffect(() => {
    if (!centreId) return;
    supabase.rpc('get_aptitude_du_jour', { p_centre_id: centreId })
      .then(({ data, error }) => {
        if (error) {
          console.error('Aptitude du jour (tuile décision) — échec :', {
            code: error.code, message: error.message, details: error.details, hint: error.hint,
          });
          setAptitude(null);   // on retombe alors sur l'ancien calcul, jamais sur un chiffre faux
          return;
        }
        setAptitude((data ?? []) as typeof aptitude);
      });
  }, [centreId]);

  useEffect(() => {
    if (!centreId) return;
    supabase.rpc('get_decision_du_jour', { p_centre_id: centreId })
      .then(({ data, error }) => {
        if (error) { console.error('Chargement décision du jour échoué :', error); return; }
        setPresents((data as PresentDecision[]) ?? []);
      });
  }, [centreId]);

  // ── P3 — Le vent du BRIEFING : une observation du DT, pas une prévision.
  // Elle vieillit dans la journée ; c'est tout l'objet de la comparaison
  // plus bas. Dernière révision seulement (P8 en crée une par mise à jour :
  // un maybeSingle() casserait ici, on l'a déjà payé).
  const [ventBriefing, setVentBriefing] = useState<Vent | null>(null);
  useEffect(() => {
    if (!centreId) return;
    supabase.from('dz_briefings')
      .select('vent_vitesse_kt, vent_direction_deg, published_at')
      .eq('dz_id', centreId).eq('date_briefing', ymdLocal(new Date()))
      .order('revision', { ascending: false }).limit(1)
      .then(({ data, error }) => {
        if (error) { console.error('Vent du briefing — lecture échouée :', error); return; }
        const b = data?.[0];
        if (!b?.published_at) return;
        setVentBriefing({
          vitesseKt: b.vent_vitesse_kt, directionDeg: b.vent_direction_deg,
          origine: 'briefing', horodatage: b.published_at,
        });
      });
  }, [centreId]);

  // Vent/rafales courants (kt) depuis le profil sol de l'heure en cours.
  const meteoCourante = (() => {
    if (!payload) return null;
    const i = indexHeureCourante(payload.times);
    return {
      ventKt: kmhEnKt(payload.sol.speed[i] ?? 0),
      rafalesKt: kmhEnKt(payload.sol.gusts[i] ?? 0),
      plafondM: null, // plafond estimé qualitativement ailleurs — n'aggrave pas le verdict ici
    };
  })();

  const verdict = meteoCourante ? verdictMeteo(meteoCourante, seuils) : null;

  // ── Récapitulatif par public — MÊME logique que la grille « Qui peut sauter ? »
  // (src/lib/meteoPublics.ts). Deux affichages, un seul calcul : la tuile ne
  // peut pas contredire la grille située plus bas sur la même page.
  const iH = payload ? indexHeureCourante(payload.times) : 0;
  const niveauLargage = payload?.niveaux
    ?.slice().sort((a, b) => Math.abs(a.altM - 4000) - Math.abs(b.altM - 4000))[0];
  const mesuresPublics: MesuresMeteo = {
    ventKt: payload ? kmhEnKt(payload.sol.speed[iH] ?? 0) : 0,
    rafalesKt: payload ? kmhEnKt(payload.sol.gusts[iH] ?? 0) : 0,
    ventAltitudeKt: niveauLargage ? kmhEnKt(niveauLargage.speed[iH] ?? 0) : null,
    plafondM: (payload?.nuages.bas[iH] ?? 0) >= 70 ? 900
            : (payload?.nuages.bas[iH] ?? 0) >= 40 ? 1500 : null,
    visibiliteKm: null,
  };
  // P3 — la prévision devient un Vent comme un autre : même type, donc même
  // libellé d'origine et d'heure. C'est ce qui rend les deux comparables.
  const ventPrevu: Vent | null = payload ? {
    vitesseKt: mesuresPublics.ventKt,
    directionDeg: Math.round(payload.sol.dir[iH] ?? 0),
    origine: 'prevision', horodatage: payload.times[iH] ?? new Date().toISOString(),
  } : null;
  const derive = ventBriefing && ventPrevu ? ecartVent(ventBriefing, ventPrevu) : null;

  const verdictsPublics = payload ? evaluerTousPublics(seuilsPublics, mesuresPublics) : [];
  const nbPraticables = verdictsPublics.filter(v => v.feu === 'vert').length;
  const pireFeu: Feu = verdictsPublics.some(v => v.feu === 'rouge') ? 'rouge'
                     : verdictsPublics.some(v => v.feu === 'orange') ? 'orange' : 'vert';
  // Source unique quand le moteur d'aptitude répond ; repli sur l'ancien calcul
  // seulement s'il est indisponible — mieux vaut un chiffre ancien qu'aucun.
  const readinessLocal = computeReadiness(presents, currencyRules);
  const readiness = aptitude
    ? {
        presents: aptitude.length,
        prets: aptitude.filter(a => a.statut === 'vert').length,
        bloques: aptitude.filter(a => a.statut !== 'vert').length,
        bloquesDetail: aptitude
          .filter(a => a.statut !== 'vert')
          .map(a => ({
            nom: `${a.prenom} ${a.nom}`.trim(),
            raison: a.motifs.find(m => !m.levee && m.severite === 'blocage')?.libelle
                 ?? a.motifs.find(m => !m.levee)?.libelle
                 ?? 'à vérifier',
          })),
      }
    : readinessLocal;
  const ui = verdict ? LEVEL_UI[verdict.level] : null;

  // LE DÉTAIL PAR PUBLIC SE DÉPLIE, IL NE S'IMPOSE PAS. Cinq lignes de seuils
  // et deux lignes de source occupaient le tiers de la largeur en permanence,
  // alors que la question du matin tient dans un chiffre : combien de publics
  // peuvent voler. Le détail reste à un clic, pour celui qui veut savoir
  // POURQUOI — c'est-à-dire au moment où il en a besoin, pas avant.
  const [detailMeteo, setDetailMeteo] = useState(false);

  return (
    <section className="p-4 sm:p-5" style={surface(1)}>
      {/* P14.3 — 13 px / 700 / 0,08 em sur un filet qui traverse la colonne.
          Avant : 12 px gris à 2,5:1 — la structure existait dans le code, pas
          à l'écran. */}
      <h2 style={enTeteSection}>
        Décision du jour
        <span style={{ fontSize: 13, fontWeight: 500, letterSpacing: 0, textTransform: 'none',
                       color: 'var(--c-muted)', marginLeft: 8 }}>
          l’appli informe, vous décidez
        </span>
      </h2>

      {/* P3 — l'appli n'interdit rien : elle dit que le relevé du matin a
          vieilli, et laisse le DT décider de le reprendre. */}
      {derive?.derive && (
        <p role="status" className="mb-3 px-3 py-2 rounded-xl" style={{
          fontSize: 13,
          background: 'color-mix(in srgb, var(--sev-vigilance) 12%, transparent)',
          borderLeft: `5px dashed ${SEVERITE_COULEUR.vigilance}`,
          color: 'var(--c-text2)' }}>
          {derive.message}
        </p>
      )}

      {/* Trois colonnes dont une disait « Rien à vérifier » : un tiers de la
          largeur pour annoncer une absence. La colonne n'existe que si elle a
          quelque chose à dire. */}
      <div className={`grid grid-cols-1 gap-3 ${readiness.bloquesDetail.length > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {/* Verdict météo */}
        <div className="rounded-xl p-3 sm:col-span-1" style={{ background: ui?.bg ?? 'var(--c-hover)', border: `1px solid ${ui?.border ?? 'var(--c-border-s)'}` }}>
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--c-text2)' }}>Météo par public</div>
          {meteoLoading && !verdict ? (
            <div className="text-sm mt-1" style={{ color: 'var(--c-muted)' }}>Chargement…</div>
          ) : verdictsPublics.length > 0 ? (
            <>
              {/* Récapitulatif de « Qui peut sauter ? » : le DT voit ici la même
                  chose que dans la grille, sans avoir à défiler. Un seul feu ne
                  pouvait pas dire qu'un vent ferme les élèves et laisse partir
                  les confirmés. */}
              <div className="text-base font-extrabold mt-0.5 flex items-center gap-1.5"
                style={{ color: FEU_COULEUR[pireFeu] }}>
                {nbPraticables}/{verdictsPublics.length} praticable{nbPraticables > 1 ? 's' : ''}
              </div>
              <button type="button" onClick={() => setDetailMeteo(d => !d)}
                className="mt-1 text-xs font-semibold" style={{ ...action('texte'), minHeight: 28 }}>
                {detailMeteo ? 'masquer le détail' : `voir les ${verdictsPublics.length} publics`}
              </button>
              <ul className="mt-1 space-y-0.5" hidden={!detailMeteo}>
                {verdictsPublics.map(v => (
                  <li key={v.public_cible} className="flex items-baseline gap-1.5 text-xs">
                    <span className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ background: FEU_COULEUR[v.feu] }} aria-hidden />
                    <span className="flex-1 min-w-0 truncate" style={{ color: 'var(--c-text2)' }}>{v.libelle}</span>
                    {v.declencheur && (
                      <span className="flex-shrink-0" style={{ color: FEU_COULEUR[v.feu] }}>{v.declencheur}</span>
                    )}
                  </li>
                ))}
              </ul>
              {/* P3 — un chiffre de vent sans origine ni heure n'est pas
                  décidable. Ces deux lignes ne sont donc jamais optionnelles. */}
              {ventPrevu && (
                <p className="mt-1.5" style={{ fontSize: 13, color: 'var(--c-muted)' }}>
                  Vent {libelleVent(ventPrevu)}
                </p>
              )}
              {ventBriefing && detailMeteo && (
                <p style={{ fontSize: 13, color: 'var(--c-muted)' }}>
                  Relevé du jour : {libelleVent(ventBriefing)}
                </p>
              )}
            </>
          ) : verdict && ui ? (
            // Repli sur l'ancien feu unique tant qu'aucun seuil par public n'est
            // paramétré pour ce centre.
            <>
              <div className="text-base font-extrabold mt-0.5 flex items-center gap-1.5" style={{ color: ui.color }}>
                <ui.Icon className="w-4 h-4" /> {ui.label}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--c-text2)' }}>{verdict.reason}</div>
            </>
          ) : (
            <div className="text-sm mt-1" style={{ color: 'var(--c-muted)' }}>Météo indisponible</div>
          )}
        </div>

        {/* Prêts vs bloqués */}
        <div className="rounded-xl p-3" style={{ background: 'var(--c-hover)', border: '1px solid var(--c-border-s)' }}>
          {/* UN SEUL CHIFFRE DE PRÉSENCE SUR LA PAGE : celui du bandeau (« 17 sur
              le terrain »). Cette tuile affichait « 20 / 20 » — tous les
              dossiers de la journée, repartis compris — et l'œil lisait deux
              comptes de présents qui ne tombaient pas d'accord. Elle répond
              maintenant à sa vraie question : y a-t-il un dossier à regarder ? */}
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--c-text2)' }}>Dossiers du jour</div>
          <div className="text-base font-extrabold mt-0.5 flex items-center gap-1.5"
            style={{ color: readiness.presents === 0 ? 'var(--c-muted)'
                          : readiness.bloques > 0 ? SEVERITE_COULEUR.vigilance : SEVERITE_COULEUR.conforme }}>
            {readiness.presents === 0 ? 'Personne pour l’instant'
              : readiness.bloques > 0 ? `${readiness.bloques} à vérifier` : 'Tous prêts'}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--c-muted)' }}>
            {readiness.presents === 0 ? 'aucun dossier à examiner'
              : readiness.bloques > 0 ? 'les autres sont prêts' : 'aucun blocage détecté'}
          </div>
        </div>

        {/* Alertes bloquantes — LA CARTE N'EXISTE QUE S'IL Y A QUELQUE CHOSE À
            VÉRIFIER. « Rien à vérifier » était déjà dit juste à gauche par
            « aucun blocage détecté » : deux fois la même absence, sur deux
            tiers de la largeur. */}
        {readiness.bloquesDetail.length > 0 && (
          <div className="rounded-xl p-3" style={{ background: 'var(--c-hover)', border: '1px solid var(--c-border-s)' }}>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--c-text2)' }}>À vérifier</div>
            <div className="text-2xl font-extrabold mt-0.5" style={{ color: SEVERITE_COULEUR.vigilance }}>
              {readiness.bloquesDetail.length}
            </div>
            {/* Règle 3 : les motifs ont UN endroit qui fait autorité, le
                tableau « Sur le terrain ». Ici on renvoie, on ne redit pas. */}
            <button type="button" style={action('texte')}
              onClick={() => document.getElementById('sur-le-terrain')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              voir qui, sur le terrain
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Bloc « Décision du jour » — synthèse en tête du dashboard DT. Informe et
 *  alerte, ne décide ni n'interdit rien. Sous ErrorBoundary : un souci de calcul
 *  n'emporte pas le dashboard. */
export function DecisionDuJour({ centreId }: { centreId: string | undefined }) {
  if (!centreId) return null;
  return <ErrorBoundary><DecisionInner centreId={centreId} /></ErrorBoundary>;
}
