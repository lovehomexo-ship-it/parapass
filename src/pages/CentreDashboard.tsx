import { useState, useEffect, useCallback, useRef, Fragment } from 'react';
import { MODULES, computeActiveModules } from '../data/modules';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  sectionDepuisUrl, urlDeSection, sousOngletValide, estIdentifiant, LIBELLE_SECTION,
  ESPACES, espaceDeSection, ongletsVisibles, cleOnglet, ordonnerMenu,
} from './centre/routesCentre';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ThemeContext';
import { supabase } from '../lib/supabase';
import { brevetPrincipal } from '../lib/brevets';
import { generatePDF } from '../lib/pdf';
import { sendMessage, useConversationMessages, getOrCreateConversation, useConversations } from '../lib/useMessages';
import type { Message } from '../lib/useMessages';
import { PasseportCardView } from '../components/PasseportCardView';
import { ConformiteDossier } from '../components/ConformiteDossier';
import { AddSautModal } from '../components/AddSautModal';
import { useComplianceRules, licenceStatus, getComplianceStatus, type ComplianceStatus } from '../lib/compliance';
import { ComplianceBadge, ComplianceDot } from '../components/ComplianceBadge';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { formatDateTimeParis, ymdLocal } from '../lib/datetime';
import { DecisionDuJour } from '../components/DecisionDuJour';
import { sautsToCSV } from '../lib/sautsExport';
import { DemoJourneeDZ } from '../components/DemoJourneeDZ';
import { DemoQuotidienne } from '../components/DemoQuotidienne';
import { PhotoFondCentre } from './centre/PhotoFondCentre';
import { useCurrencyRules, getCurrencyStatus, CURRENCY_STATUS_CONFIG } from '../lib/currency';
import { useEncadrement, compterExigencesNonCouvertes } from '../lib/encadrement';
import { MeteoAltitudeDZ } from '../components/MeteoAltitudeCard';
import { BriefingRecapDZ } from './centre/BriefingRecap';

// ─── Abonnement du centre — helpers PARTAGÉS par toutes les sections du fichier
// (déclarés au niveau module : plus jamais de ReferenceError depuis une section).
// Plans réels en base : 'essai' (trial), 'centre' (agréé), 'centre_premium'.
// Repli sûr : sans info d'abonnement, on considère le plan inactif — pas de plantage.
function isPlanActif(centre: { plan?: string | null; statut?: string | null } | null | undefined): boolean {
  if (!centre?.plan) return false;
  if (centre.statut && centre.statut !== 'actif') return false;
  return ['centre', 'centre_premium'].includes(centre.plan);
}

function planLabel(plan: string | null | undefined): string {
  if (plan === 'centre_premium') return 'Premium';
  if (plan === 'centre') return 'Centre Agréé';
  if (plan === 'essai') return 'Essai';
  return '—';
}
import { JournalDeBord } from './centre/JournalDeBord';
import { SuiviAcquittements } from './centre/SuiviAcquittements';
import { BriefingOperationnel } from './centre/BriefingOperationnel';
import { EcheancesMateriel } from './centre/EcheancesMateriel';
import { EvenementsSecurite } from './centre/EvenementsSecurite';
import { ReglesSecurite } from './centre/ReglesSecurite';
import { Avionnage } from './centre/Avionnage';
import { GrilleMeteoDZ } from '../components/GrilleMeteoDZ';
import { type ModeEcran } from '../components/BasculeMode';
import { useMonEspace, photoDuBandeau, ACCENTS, type MonEspace } from '../lib/monEspace';
import { MonEspaceSection } from './centre/MonEspace';
import { BarreEtat } from '../components/BarreEtat';
import { Tiroir } from '../components/Tiroir';
import { SurLeTerrain } from './centre/SurLeTerrain';
import { ApercuPresents } from './centre/ApercuPresents';
import { CockpitDuJour } from './centre/CockpitDuJour';
import { StatistiquesCentre } from './centre/StatistiquesCentre';
import { VigilanceVoileDZ } from '../components/VigilanceVoileDZ';
import { BriefingSection } from './centre/BriefingSection';
import { BrevetsSection } from './centre/BrevetsSection';
import { RelectureQuestions } from './centre/RelectureQuestions';
import { PresentsDuJour } from './centre/PresentsDuJour';
import { EncadrementSection } from './centre/EncadrementSection';
import { EquipeUnifiee } from './centre/EquipeUnifiee';
import {
  Home, Users, ClipboardList, Calendar, Settings, MessageSquare, Bell, LogOut, Menu, X,
  AlertTriangle, CheckCircle, Clock, ChevronRight, ChevronUp, ChevronDown, Plus, Wrench, Plane,
  Search, Filter, Eye, Trash2, UserCheck, UserX, Download, Upload, Hash, TrendingUp, MapPin,
  Send, Zap, Sun, Moon, GraduationCap, MoreVertical, UserMinus, Euro, BookCheck, Palette,
  CalendarOff, CheckCircle2, BadgeCheck, ChevronLeft, SlidersHorizontal,
} from 'lucide-react';
import { PlanningCentre } from './PlanningCentre';
import { GestionPliage } from './centre/GestionPliage';
import { FinancesSection } from './centre/FinancesSection';
import { ValidationsCarnet } from './centre/ValidationsCarnet';
import { RelancesSection } from './centre/RelancesSection';
import { AcademyScoresDZ, DocumentsFFPDZ } from './centre/AcademySection';
import { LoaderParaPass } from '../components/LoaderParaPass';
import { PacStaff } from '../components/pac/PacStaff';
import { ModulesSection } from './centre/ModulesSection';
import { TandemSection } from './centre/TandemSection';

void Calendar; void Upload; void Hash; void TrendingUp; void MapPin;
void Download; void Filter; void Plus; void Trash2; void Zap;

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Centre {
  id: string;
  nom: string;
  logo_url: string | null;
  /** Photo de fond du centre (bandeau de la Journée, accueil des parachutistes). */
  fond_url?: string | null;
  statut: string;
  plan: string;
  ville: string;
  email: string | null;
  telephone: string | null;
  numero_agrement_ffp: string | null;
  signature_dt_url: string | null;
  tampon_nom_officiel: string | null;
  nom_dt: string | null;
  /** Ordre du menu voulu par le centre — partiel par nature (cf. `ordonnerMenu`). */
  ordre_menu: string[] | null;
  /** Centre de démonstration, partagé par tous les visiteurs du site. */
  is_demo?: boolean;
}

interface LicencieSummary {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  numero_licence: string;
  photo_profil_url: string | null;
  role: string;
  statut_adhesion: 'en_attente' | 'actif' | 'inactif';
  date_adhesion: string | null;
}

interface SautSummary {
  id: string;
  parachutiste_id: string;
  date_saut: string;
  lieu: string;
  hauteur_m: number;
  categorie: string;
  statut: 'en_attente' | 'valide' | 'refuse';
  /** La DZ où le saut a eu lieu. Nul = DZ hors ParaPass : nul centre ne l'atteste. */
  centre_id?: string | null;
  /** A sauté ici sans y être licencié. Le dire évite de croire à une erreur. */
  visiteur?: boolean;
  is_tunnel: boolean;
  valide_par?: string | null;
  valide_le?: string | null;
  moniteur_nom_libre?: string | null;
  parachutiste_nom?: string;
  parachutiste_prenom?: string;
}

interface DashStats {
  totalLicencies: number;
  demandesAttente: number;
  sautsAujourdhui: number;
  alertes: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function fr(d: string | null | undefined): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR');
}

function initials(nom: string, prenom: string): string {
  return `${(prenom[0] ?? '').toUpperCase()}${(nom[0] ?? '').toUpperCase()}`;
}

function daysSince(date: string): number {
  return Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
}

// ─── StatCard ──────────────────────────────────────────────────────────────────

function CentreKpiCard({
  label, value, sub, accent, onClick,
}: {
  label: string;
  value: React.ReactNode;
  sub: string;
  accent: string;
  onClick?: () => void;
}) {
  return (
    <div
      className={onClick ? 'cursor-pointer' : ''}
      style={{
        background: 'var(--c-card)',
        border: '1px solid var(--c-border)',
        borderRadius: 12,
        borderLeft: `3px solid ${accent}`,
        borderTopLeftRadius: 0,
        borderBottomLeftRadius: 0,
        padding: 20,
        transition: 'background 0.15s',
      }}
      onClick={onClick}
      onMouseEnter={(e) => { if (onClick) (e.currentTarget as HTMLElement).style.background = 'var(--c-hover)'; }}
      onMouseLeave={(e) => { if (onClick) (e.currentTarget as HTMLElement).style.background = 'var(--c-card)'; }}
    >
      <p style={{ color: 'var(--c-muted)', fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8, fontWeight: 500 }}>{label}</p>
      <p style={{ color: 'var(--c-text)', fontSize: 28, fontWeight: 700, lineHeight: 1, marginBottom: 6 }}>{value}</p>
      <p style={{ color: 'var(--c-muted)', fontSize: 13 }}>{sub}</p>
    </div>
  );
}

// ─── AlertBanner ───────────────────────────────────────────────────────────────

function AlertBannerClickable({
  level, message, onView,
}: {
  level: 'red' | 'orange';
  message: string;
  onView?: () => void;
}) {
  const styles = level === 'red'
    ? { background: 'rgba(239,68,68,0.1)', border: '0.5px solid rgba(239,68,68,0.25)', iconColor: '#EF4444' }
    : { background: 'rgba(249,115,22,0.1)', border: '0.5px solid rgba(249,115,22,0.25)', iconColor: '#F97316' };
  return (
    <div className="flex items-center gap-3 rounded-lg px-4 py-2.5" style={{ background: styles.background, border: styles.border }}>
      <AlertTriangle className="w-4 h-4 flex-shrink-0" style={{ color: styles.iconColor }} />
      <span className="flex-1 text-sm" style={{ color: 'var(--c-text2)' }}>{message}</span>
      {onView && (
        <button onClick={onView} className="text-xs font-semibold flex-shrink-0 transition-opacity hover:opacity-70" style={{ color: 'var(--accent-texte)' }}>
          Voir →
        </button>
      )}
    </div>
  );
}

// ─── AvatarCircle ──────────────────────────────────────────────────────────────

// Pastilles d'initiales : chaque teinte porte du blanc à 4,5:1 au moins, dans
// les deux thèmes. Les initiales étaient écrites en `--c-text`, donc bleu nuit
// sur bleu nuit en thème clair.
const AVATAR_PALETTE = ['#003082', '#047857', '#C2410C', '#B91C1C', '#6D28D9', '#0E7490', '#92400E', '#BE185D'];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function AvatarCircle({
  url, nom, prenom, size = 'md',
}: {
  url: string | null;
  nom: string;
  prenom: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass = size === 'sm' ? 'w-7 h-7 text-xs' : size === 'lg' ? 'w-16 h-16 text-xl' : 'w-10 h-10 text-sm';
  if (url) {
    return <img src={url} alt={`${prenom} ${nom}`} className={`${sizeClass} rounded-full object-cover flex-shrink-0`} />;
  }
  const bg = avatarColor(`${nom}${prenom}`);
  return (
    <div className={`${sizeClass} rounded-full flex items-center justify-center font-bold flex-shrink-0`} style={{ background: bg, color: '#fff' }}>
      {initials(nom, prenom)}
    </div>
  );
}

// ─── SousOnglets : barre horizontale scrollable sous un menu parent ────────────

function SousOnglets<T extends string>({ tabs, active, onChange, secondaire = false }: {
  tabs: { key: T; label: string; compte?: number }[];
  active: T;
  onChange: (k: T) => void;
  /** Seconde barre, à l'intérieur d'un écran : des pastilles, pour qu'on ne la
   *  confonde pas avec les onglets de l'espace juste au-dessus. */
  secondaire?: boolean;
}) {
  if (secondaire) {
    return (
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            aria-pressed={active === t.key}
            className="px-3.5 text-[13px] font-semibold whitespace-nowrap transition rounded-full flex-shrink-0"
            style={{
              minHeight: 36,
              background: active === t.key ? 'rgba(37,99,235,0.12)' : 'var(--c-card)',
              color: active === t.key ? 'var(--c-text)' : 'var(--c-muted)',
              border: `1px solid ${active === t.key ? '#2563EB' : 'var(--c-border)'}`,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="flex gap-1 mb-5 overflow-x-auto pb-1" style={{ borderBottom: '1px solid var(--c-border)' }}>
      {tabs.map(t => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          // `flex-shrink-0` N'EST PAS DÉCORATIF ICI. Un enfant de `flex` se
          // laisse comprimer par défaut ; avec `whitespace-nowrap` le texte ne
          // suit pas et déborde de son bouton. Résultat sur un écran étroit :
          // quatre libellés imprimés les uns SUR les autres — vu sur « Licenciés
          // & équipe » dès que le groupe est passé à quatre onglets. Le
          // `overflow-x-auto` du parent ne servait à rien, puisque rien ne
          // dépassait jamais : tout se chevauchait à l'intérieur.
          className="px-4 text-sm font-semibold whitespace-nowrap transition rounded-t-lg flex-shrink-0"
          style={{
            minHeight: 44,
            background: active === t.key ? 'var(--c-surface)' : 'transparent',
            color: active === t.key ? 'var(--c-text)' : 'var(--c-muted)',
            borderBottom: active === t.key ? '2px solid #2563EB' : '2px solid transparent',
          }}
        >
          {t.label}
          {t.compte != null && t.compte > 0 && (
            <span className="ml-2 text-xs rounded-full px-1.5 py-0.5 font-semibold tabular-nums"
              style={{ background: 'rgba(239,68,68,0.2)', color: 'var(--sev-critique)' }}>
              {t.compte}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── À traiter : une seule liste pour tout ce qui attend une décision ──────────

/**
 * Quatre pastilles rouges vivaient dans quatre coins du menu. On les lit ici
 * d'un coup d'œil, chacune avec son lien : la liste ne compte rien elle-même,
 * elle affiche les compteurs déjà chargés par la page (`compteurs_a_traiter`).
 */
function ATraiterSection({ lignes }: {
  lignes: { cle: string; label: string; detail: string; compte: number; ouvrir: () => void }[];
}) {
  const enAttente = lignes.filter(l => l.compte > 0);
  const total = enAttente.reduce((n, l) => n + l.compte, 0);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--c-text)' }}>À traiter</h1>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--c-muted)' }}>
          {total === 0
            ? 'Rien n’attend de décision pour l’instant.'
            : `${total} élément${total > 1 ? 's' : ''} attend${total > 1 ? 'ent' : ''} une décision.`}
        </p>
      </div>
      {enAttente.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
          <CheckCircle2 className="w-9 h-9 mx-auto mb-3" style={{ color: 'var(--sev-conforme)' }} aria-hidden />
          <p className="text-sm font-semibold" style={{ color: 'var(--c-text)' }}>Tout est à jour</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {enAttente.map(l => (
            <li key={l.cle}>
              <button type="button" onClick={l.ouvrir}
                className="w-full flex items-center gap-4 rounded-2xl px-5 text-left transition hover:brightness-[0.98]"
                style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)', minHeight: 68 }}>
                <span className="text-2xl font-extrabold tabular-nums flex-shrink-0 text-center"
                  style={{ color: 'var(--sev-critique)', minWidth: 44 }}>{l.compte}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold" style={{ color: 'var(--c-text)' }}>{l.label}</span>
                  <span className="block text-xs truncate" style={{ color: 'var(--c-muted)' }}>{l.detail}</span>
                </span>
                <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--c-dim)' }} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {lignes.some(l => l.compte === 0) && enAttente.length > 0 && (
        <p className="text-xs" style={{ color: 'var(--c-dim)' }}>
          À jour : {lignes.filter(l => l.compte === 0).map(l => l.label.toLowerCase()).join(', ')}.
        </p>
      )}
    </div>
  );
}

// ─── Placeholder « à venir » pour une sous-partie pas encore construite ────────

// (exporté : prêt à accueillir les sous-parties des modules à venir)
export function SousPartieAVenir({ icone, titre, detail }: { icone: React.ReactNode; titre: string; detail: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center rounded-2xl"
      style={{ background: 'var(--c-surface)', border: '1px dashed var(--c-border-f)' }}>
      <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ background: 'rgba(37,99,235,0.12)' }}>
        {icone}
      </div>
      <p className="font-bold" style={{ color: 'var(--c-text)' }}>{titre}</p>
      <p className="text-sm mt-1 max-w-sm" style={{ color: 'var(--c-dim)' }}>{detail}</p>
      <span className="mt-4 text-xs px-3 py-1 rounded-full font-semibold"
        style={{ background: 'rgba(245,158,11,0.12)', color: '#FCD34D', border: '1px solid rgba(245,158,11,0.3)' }}>
        À venir
      </span>
    </div>
  );
}

// ─── Récap « En cours » du dashboard : lecture seule, renvoie aux sous-onglets ─

const tuileRecap = 'rounded-xl p-4 text-left w-full transition hover:opacity-90';
const tuileRecapStyle = { background: 'var(--c-surface)', border: '1px solid var(--c-border)' } as const;

// Tuile Encadrement du jour (zone « Aujourd'hui »)
function TuileEncadrementDZ({ centreId, onGo }: { centreId: string; onGo: (section: string, tab?: string) => void }) {
  const enc = useEncadrement(centreId);
  const manque = compterExigencesNonCouvertes(enc.seances, enc.regles, enc.presents);
  return (
    <button className={tuileRecap} style={tuileRecapStyle} onClick={() => onGo('equipe', 'encadrement')}>
      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-dim)' }}>Encadrement des séances</p>
      {/* État vide illustré (pas de tiret orphelin) ; ✓ vectoriel quand conforme. */}
      <p className="text-2xl font-extrabold mt-1 flex items-center" style={{ color: enc.seances.length === 0 ? 'var(--c-dim)' : manque === 0 ? 'var(--sev-conforme)' : 'var(--sev-vigilance)', minHeight: 32 }}>
        {enc.seances.length === 0
          ? <CalendarOff className="w-6 h-6" />
          : manque === 0
            ? <CheckCircle2 className="w-7 h-7" />
            : manque}
      </p>
      <p className="text-xs mt-1" style={{ color: enc.seances.length === 0 ? 'var(--accent-texte)' : 'var(--c-dim)' }}>
        {enc.seances.length === 0
          ? 'Aucune séance ouverte — en ouvrir une →'
          : manque === 0
            ? `${enc.seances.length} séance${enc.seances.length > 1 ? 's' : ''} — encadrement réglementaire`
            : `${manque} exigence${manque > 1 ? 's' : ''} non couverte${manque > 1 ? 's' : ''}`}
      </p>
    </button>
  );
}

// Tuile Échéances à relancer (zone « À traiter ») — masquée si module absent
function TuileRelancesDZ({ centreId, onGo }: { centreId: string; onGo: (section: string, tab?: string) => void }) {
  const [relancesDues, setRelancesDues] = useState<number | null>(null);
  useEffect(() => {
    supabase.rpc('relances_apercu', { p_centre_id: centreId }).then(({ data, error }) => {
      if (error) { console.error('Aperçu relances échoué :', error); setRelancesDues(null); return; }
      const rows = (data as { deja_envoye: boolean }[] | null) ?? [];
      setRelancesDues(rows.filter(r => !r.deja_envoye).length);
    });
  }, [centreId]);
  if (relancesDues === null) return null;
  return (
    <button className={tuileRecap} style={tuileRecapStyle} onClick={() => onGo('messages', 'relances')}>
      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--c-dim)' }}>Échéances à relancer</p>
      <p className="text-2xl font-extrabold mt-1" style={{ color: relancesDues === 0 ? 'var(--sev-conforme)' : 'var(--sev-vigilance)' }}>{relancesDues}</p>
      <p className="text-xs mt-1" style={{ color: 'var(--c-dim)' }}>
        {relancesDues === 0 ? 'Documents à jour selon les paliers.' : 'Licences / certificats arrivant à échéance.'}
      </p>
    </button>
  );
}

// Titre de zone du dashboard (Aujourd'hui / À traiter / Pilotage)
function ZoneTitre({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-widest pt-1" style={{ color: 'var(--c-dim)', letterSpacing: '1.5px' }}>{children}</p>;
}

// ─── DashboardHome ─────────────────────────────────────────────────────────────

function DashboardHome({
  centre, stats, onNavigate, carnetsEnAttente, presentsDuJour = 0, mode,
  briefingSlot, acquittementSlot, terrainSlot, presentsSlot, meteoSlot, onAllerGestion,
  encadrementSlot, relancesSlot, vigilanceSlot, enAttenteAvionnage = 0,
  avionnageDisponible = true, espace, salut,
}: {
  centre: Centre | null;
  stats: DashStats;
  onNavigate: (s: string) => void;
  carnetsEnAttente: number;
  /** Têtes déclarées présentes aujourd'hui, repartis exclus. */
  presentsDuJour?: number;
  /** « journee » : la page Aujourd'hui. « gestion » : le Suivi du centre.
   *  Ce sont deux ADRESSES désormais, plus une bascule dans la page. */
  mode: ModeEcran;
  /** Les réglages personnels du DT (« Mon espace ») et son mot d'accueil. */
  espace: MonEspace;
  salut?: string;
  briefingSlot?: React.ReactNode;      // Briefing du jour (mode Journée)
  acquittementSlot?: React.ReactNode;  // F01 — carte compacte à côté du briefing
  terrainSlot?: React.ReactNode;       // F08 — tableau unique « Sur le terrain »
  presentsSlot?: React.ReactNode;      // Aperçu nominatif des présents (mode Gestion)
  meteoSlot?: React.ReactNode;         // F03 — tiroir replié
  /** F07 — ouvre la file visée. */
  onAllerGestion: (section: string, sousOnglet?: string) => void;
  encadrementSlot?: React.ReactNode;   // Encadrement des séances (zone Aujourd'hui)
  relancesSlot?: React.ReactNode;      // Échéances à relancer (zone À traiter)
  vigilanceSlot?: React.ReactNode;     // Vigilance charge alaire (zone À traiter)
  /** Pastille de la bascule : personnes en file. Comptée UNE fois, dans la page. */
  enAttenteAvionnage?: number;
  /** Module Avionnage souscrit. Défaut vrai : aucun appelant existant ne change. */
  avionnageDisponible?: boolean;
}) {
  // P15.4 — L'encadrement manquant devient une pastille de la barre d'état,
  // avec sa cible : le grand 7 neutre ne menait nulle part. Même calcul que la
  // tuile du mode Gestion (compterExigencesNonCouvertes), pas un second.
  const encJour = useEncadrement(centre?.id);
  const exigencesNonCouvertes = compterExigencesNonCouvertes(
    encJour.seances, encJour.regles, encJour.presents);

  const [alerteExpires, setAlerteExpires] = useState(0);
  const [alerteMedical, setAlerteMedical] = useState(0);
  const [recentSauts, setRecentSauts] = useState<SautSummary[]>([]);
  const [sautsThisMonth, setSautsThisMonth] = useState(0);

  // Validities for conformity card
  const [licencesValides, setLicencesValides] = useState(0);
  const [licencesExpirees, setLicencesExpirees] = useState(0);
  const [certifOk, setCertifOk] = useState(0);
  const [certifExpirant, setCertifExpirant] = useState(0);

  useEffect(() => {
    if (!centre?.id) return;
    (async () => {
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
      const today = new Date().toISOString().split('T')[0];

      // Fetch member count via direct licencies_centres query (no in() needed)
      const { data: membresIds } = await supabase
        .from('licencies_centres')
        .select('parachutiste_id')
        .eq('centre_id', centre.id)
        .eq('statut', 'actif');

      const ids = (membresIds ?? []).map((m: { parachutiste_id: string }) => m.parachutiste_id);
      void ids; // conservés : d'autres blocs s'en servent

      // Use RPCs to avoid long in() lists that cause 503 on HEAD requests
      const [
        { data: expLicData },
        { data: expMedData },
        { data: monthCountData },
      ] = await Promise.all([
        supabase.rpc('get_licences_expirees', { p_centre_id: centre.id, p_today: today }),
        supabase.rpc('get_certificats_expirants', { p_centre_id: centre.id, p_today: today, p_in_30: thirtyDaysFromNow.toISOString().split('T')[0] }),
        supabase.rpc('get_sauts_mois', { p_centre_id: centre.id, p_first_of_month: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0] }),
      ]);

      const expLic = (expLicData as number) ?? 0;
      const expMed = (expMedData as number) ?? 0;
      setAlerteExpires(expLic);
      setLicencesExpirees(expLic);
      setAlerteMedical(expMed);
      setCertifExpirant(expMed);
      setSautsThisMonth((monthCountData as number) ?? 0);

      // ── Conformité : SOURCE UNIQUE ────────────────────────────────────────
      // Ce bloc calculait auparavant « total − expirés », ce qui comptait un
      // document ABSENT comme valide, et s'appuyait sur son propre total (démos
      // incluses) alors que le dénominateur les excluait : la jauge montait à
      // 112 %. On passe par get_conformite_licencies, déjà utilisée par la liste
      // et les filtres, et par getComplianceStatus, qui classe explicitement un
      // document non renseigné en « inconnu » — donc NON conforme.
      const { data: confData, error: confErr } = await supabase
        .rpc('get_conformite_licencies', { p_centre_id: centre.id });
      if (confErr) {
        console.error('Conformité du centre — chargement échoué :', {
          code: confErr.code, message: confErr.message, details: confErr.details, hint: confErr.hint,
        });
      } else {
        const lignes = (confData ?? []) as Array<{
          licence_expiration: string | null; certificat_expiration: string | null;
        }>;
        const conforme = (s: ComplianceStatus) => s === 'ok' || s === 'bientot';
        setLicencesValides(lignes.filter(l => conforme(getComplianceStatus(l.licence_expiration))).length);
        setCertifOk(lignes.filter(l => conforme(getComplianceStatus(l.certificat_expiration))).length);
      }

      // Recent sauts via join to avoid long in() on GET
      if (ids.length > 0) {
        const { data: sautsData } = await supabase
          .from('sauts')
          .select('id, parachutiste_id, date_saut, lieu, hauteur_m, categorie, statut, is_tunnel, profiles!parachutiste_id(nom, prenom)')
          .in('parachutiste_id', ids)
          .order('date_saut', { ascending: false })
          .limit(5);

        if (sautsData && sautsData.length > 0) {
          setRecentSauts((sautsData as unknown as Array<SautSummary & { profiles: { nom: string; prenom: string } | null }>).map((s) => ({
            ...s,
            parachutiste_nom: s.profiles?.nom,
            parachutiste_prenom: s.profiles?.prenom,
          })));
        }
      }
    })();
  }, [centre]);

  const totalMembers = stats.totalLicencies;
  const conformite = totalMembers > 0
    ? Math.round(((licencesValides + certifOk) / (totalMembers * 2)) * 100)
    : 100;
  const conformiteColor = conformite >= 80 ? 'var(--sev-conforme)' : conformite >= 50 ? 'var(--sev-vigilance)' : 'var(--sev-critique)';

  return (
    <div className="space-y-6">
      {/* En mode Journée, la bannière d'identité cède la place au cockpit : c'était
          la bande la plus visible de l'écran, et la seule qui ne change jamais. */}
      {mode !== 'journee' && (<>
      {/* ── 1 · EN-TÊTE — bandeau Centre DZ (identité + licenciés) ── */}
      <div className="rounded-2xl p-5 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, var(--c-dropdown) 0%, #12294d 55%, #1a3a6e 100%)', border: '1px solid var(--c-border-f)', boxShadow: '0 8px 28px rgba(0,0,0,0.28)' }}>
        {/* Reflet « matière » pour un rendu premium cohérent avec la carte de licence */}
        <div aria-hidden className="absolute inset-x-0 top-0 pointer-events-none" style={{ height: 70, background: 'linear-gradient(180deg, rgba(255,255,255,0.06), transparent)' }} />
        {/* Mobile : identité en pleine largeur puis chiffres dessous · Desktop : en ligne */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 relative">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            {centre?.logo_url ? (
              <img src={centre.logo_url} alt={centre.nom} className="w-16 h-16 rounded-2xl object-contain flex-shrink-0 p-1.5" style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.14)' }} />
            ) : (
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-xl text-white/45 flex-shrink-0" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}>{(centre?.nom ?? 'DZ').slice(0, 2).toUpperCase()}</div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase mb-1 truncate" style={{ color: 'var(--c-muted)', letterSpacing: '1.5px' }}>Centre DZ{centre?.ville ? ` · ${centre.ville}` : ''}</p>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="min-w-0 break-words" style={{ color: 'var(--c-text)', fontSize: 22, fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.01em' }}>{centre?.nom ?? 'Mon Centre'}</h1>
                {/* Statut « Agréé » valorisé en badge distinct */}
                {isPlanActif(centre) ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold flex-shrink-0"
                    style={{ background: 'rgba(16,185,129,0.16)', color: 'var(--sev-conforme)', border: '1px solid rgba(16,185,129,0.35)' }}>
                    <BadgeCheck className="w-3.5 h-3.5" /> Agréé
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold flex-shrink-0"
                    style={{ background: 'rgba(148,163,184,0.15)', color: 'var(--c-dim)', border: '1px solid var(--c-border-f)' }}>
                    {planLabel(centre?.plan)}
                  </span>
                )}
              </div>
              <p className="text-[13px] mt-1 truncate" style={{ color: 'var(--c-muted)' }}>
                {[centre?.numero_agrement_ffp ? `Code FFP ${centre.numero_agrement_ffp}` : null, centre?.nom_dt ? `DT ${centre.nom_dt}` : null].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          {/* P12 — « 25 licenciés · 6 sauts / mois » sont des STATISTIQUES.
              Elles ne pilotent pas la journée : elles ne s'affichent qu'en
              mode Gestion, et vivent en entier dans l'écran Statistiques. */}
          {mode === 'gestion' && (
          <div className="flex gap-2 sm:flex-shrink-0">
            <div className="flex-1 sm:flex-initial rounded-xl px-3.5 py-2 text-center" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}>
              <p style={{ color: '#60A5FA', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{stats.totalLicencies}</p>
              <p style={{ color: 'var(--c-muted)', fontSize: 13, marginTop: 2 }}>licenciés</p>
            </div>
            <div className="flex-1 sm:flex-initial rounded-xl px-3.5 py-2 text-center" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}>
              <p style={{ color: 'var(--sev-conforme)', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{sautsThisMonth}</p>
              <p style={{ color: 'var(--c-muted)', fontSize: 13, marginTop: 2 }}>sauts / mois</p>
            </div>
          </div>
          )}
        </div>
      </div>

      </>)}

      {/* ══ MODE JOURNÉE — le terrain ═══════════════════════════════════════
          F14 : deux métiers, deux modes. L'ordre suit le geste du DT —
          ciel → décision → briefing → personnes. */}
      {mode === 'journee' && (
        <>
          {/* LE COCKPIT : l'état du jour en grand, d'abord. Il lit, il ne
              décide rien — mêmes compteurs que la barre d'état. */}
          <CockpitDuJour centreId={centre?.id} centreNom={centre?.nom ?? ''}
            logoUrl={centre?.logo_url ?? null} fondUrl={photoDuBandeau(espace, centre?.fond_url)} presents={presentsDuJour}
            sauts={stats.sautsAujourdhui} enFile={enAttenteAvionnage}
            avionnageDisponible={avionnageDisponible}
            voile={espace.voile} cadrage={espace.cadrage} salut={salut}
            montrerTuiles={espace.blocs.tuiles} montrerFrise={espace.blocs.frise}
            // LA DÉCISION D'ABORD : « peut-on sauter ? » se lit avant les
            // chiffres. Elle était sous la frise, hors de l'écran à l'ouverture.
            apresBandeau={espace.blocs.decision ? (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                <DecisionDuJour centreId={centre?.id} />
                <div className="space-y-4">{briefingSlot}{acquittementSlot}</div>
              </div>
            ) : undefined} />

          {/* F07 + F12 — six pastilles au lieu de six rangées pleine largeur.
              La barre est construite ICI, où licencesExpirees et alerteMedical
              vivent déjà : les recalculer dans la page aurait créé un second
              chiffre, ce que la règle 3 interdit.
              Un compteur de DÉFAUT porte une gravité et une action obligatoire ;
              un compteur d'ACTIVITÉ est neutre et ne mène nulle part. */}
          {/* Les libellés sont COURTS : ce ne sont plus des tuiles mais des
              pastilles en ligne, et une pastille se lit d'un regard ou ne se
              lit pas. Les deux chiffres d'activité passent en tête — c'est
              l'état du terrain, pas une tâche. */}
          {/* Les chiffres d'activité vivent désormais dans les tuiles du
              cockpit : la barre ne garde que ce qui reste À FAIRE. */}
          <BarreEtat compteurs={[
            { genre: 'defaut', cle: 'encadrement', valeur: exigencesNonCouvertes,
              libelle: 'encadrement à couvrir', gravite: 'critique',
              onAller: () => onAllerGestion('equipe', 'encadrement') },
            { genre: 'defaut', cle: 'licences', valeur: licencesExpirees,
              libelle: 'licences expirées', gravite: 'critique',
              onAller: () => onAllerGestion('licencies') },
            { genre: 'defaut', cle: 'carnets', valeur: carnetsEnAttente,
              libelle: 'carnets à valider', gravite: 'vigilance',
              onAller: () => onAllerGestion('validations') },
            { genre: 'defaut', cle: 'medical', valeur: alerteMedical,
              libelle: 'certificats à renouveler', gravite: 'vigilance',
              onAller: () => onAllerGestion('licencies') },
            { genre: 'defaut', cle: 'adhesions', valeur: stats.demandesAttente,
              libelle: 'adhésions en attente', gravite: 'vigilance',
              onAller: () => onAllerGestion('demandes') },
          ]} />

          {espace.blocs.terrain && terrainSlot}

          {espace.blocs.meteo && meteoSlot}
        </>
      )}

      {/* ══ MODE GESTION — le centre ════════════════════════════════════════
          Les files à traiter. Aucun bloc n'a disparu : ils sont ici. */}
      {mode === 'gestion' && (
      <>
      <ZoneTitre>Aujourd'hui</ZoneTitre>
      {/* LE MODE GESTION NE MONTRAIT PERSONNE. Une tuile « Sauts aujourd'hui »
          sous-titrée « Sur le terrain » : un chiffre d'activité qui empruntait
          le vocabulaire des présences sans en donner une seule. L'aperçu
          nominatif prend sa place en tête, et le compteur de sauts redevient
          ce qu'il est — un compteur de sauts. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {presentsSlot}
        {encadrementSlot}
        <CentreKpiCard accent="var(--c-border-f)" label="Sauts aujourd'hui" value={stats.sautsAujourdhui} sub="Sauts enregistrés sur la journée" />
      </div>

      {/* ── 3 · À TRAITER — les actions en attente ── */}
      <ZoneTitre>À traiter</ZoneTitre>

      {/* Carnets à valider — chiffre ACTIONNABLE DOMINANT (priorité métier du DT).
          Zéro POSITIF (rien à valider = rassurant, vert) distingué du « à action »
          (orange + CTA « Valider »). */}
      <button onClick={() => onNavigate('validations')}
        className="w-full rounded-2xl p-4 flex items-center gap-4 text-left transition"
        style={{ background: carnetsEnAttente > 0 ? 'rgba(249,115,22,0.12)' : 'rgba(16,185,129,0.08)', border: `1px solid ${carnetsEnAttente > 0 ? 'rgba(249,115,22,0.4)' : 'rgba(16,185,129,0.25)'}` }}>
        <span className="flex-shrink-0" style={{ color: carnetsEnAttente > 0 ? '#F97316' : 'var(--sev-conforme)' }}>
          {carnetsEnAttente > 0 ? <BookCheck className="w-8 h-8" /> : <CheckCircle2 className="w-8 h-8" />}
        </span>
        <div className="flex-1 min-w-0">
          {carnetsEnAttente > 0 ? (
            <>
              <div className="text-3xl font-extrabold leading-none" style={{ color: 'var(--accent-texte)' }}>{carnetsEnAttente}</div>
              <div className="text-sm font-semibold mt-1" style={{ color: 'var(--c-text)' }}>Carnets à valider</div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold" style={{ color: 'var(--sev-conforme)' }}>Tout est à jour</div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--c-dim)' }}>Aucun carnet en attente de validation</div>
            </>
          )}
        </div>
        <span className="text-sm font-bold flex-shrink-0" style={{ color: carnetsEnAttente > 0 ? 'var(--accent-texte)' : 'var(--c-dim)' }}>{carnetsEnAttente > 0 ? 'Valider →' : 'Voir →'}</span>
      </button>

      {/* Alertes ponctuelles (faible volume) — SOUS le chiffre dominant. */}
      {(alerteExpires > 0 || alerteMedical > 0 || !centre?.logo_url) && (
        <div className="space-y-2">
          {alerteExpires > 0 && (
            <AlertBannerClickable level="red"
              message={`${alerteExpires} licencié${alerteExpires > 1 ? 's' : ''} avec une licence expirée`}
              onView={() => onNavigate('licencies')} />
          )}
          {alerteMedical > 0 && (
            <AlertBannerClickable level="orange"
              message={`${alerteMedical} certificat${alerteMedical > 1 ? 's' : ''} médical${alerteMedical > 1 ? 'aux' : ''} expirant dans les 30 prochains jours`}
              onView={() => onNavigate('licencies')} />
          )}
          {!centre?.logo_url && (
            <button onClick={() => onNavigate('centre')} className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl transition"
              style={{ background: 'rgba(249,115,22,0.07)', border: '1px solid rgba(249,115,22,0.2)' }}>
              <span className="flex-shrink-0" style={{ color: 'var(--accent-texte)' }}><Palette className="w-5 h-5" /></span>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium" style={{ color: 'var(--accent-texte)' }}>Ajoutez votre logo officiel</span>
                <span className="text-xs ml-2" style={{ color: 'rgba(249,115,22,0.7)' }}>Il apparaîtra sur les carnets de vos licenciés → Mon centre</span>
              </div>
              <span className="text-xs font-semibold flex-shrink-0" style={{ color: 'var(--accent-texte)' }}>Configurer →</span>
            </button>
          )}
        </div>
      )}
      {vigilanceSlot}

      {/* Demandes d'adhésion — secondaire (chiffre informatif). */}
      <CentreKpiCard accent={stats.demandesAttente > 0 ? '#F97316' : 'var(--c-border-f)'} label="Demandes d'adhésion"
        value={<span style={{ color: stats.demandesAttente > 0 ? '#F97316' : 'var(--c-text)' }}>{stats.demandesAttente}</span>}
        sub="En attente" onClick={() => onNavigate('demandes')} />
      {relancesSlot}

      {/* ── 4 · PILOTAGE — le fond, consultable ── */}
      <ZoneTitre>Pilotage</ZoneTitre>
      <div className="flex flex-col lg:flex-row gap-3">

        {/* 4 — Activité récente */}
        <div style={{ flex: 2, background: 'var(--c-dropdown)', border: '1px solid var(--c-border)', borderRadius: 12, overflow: 'hidden', minWidth: 0 }}>
          <div className="flex items-center justify-between px-5 py-3.5" style={{ borderBottom: '1px solid var(--c-border-s)' }}>
            <h2 style={{ color: 'var(--c-text)', fontSize: 14, fontWeight: 600 }}>Activité récente</h2>
            <button onClick={() => onNavigate('sauts')} style={{ color: 'var(--accent-texte)', fontSize: 13 }} className="font-medium hover:opacity-70 transition-opacity">
              Voir tout →
            </button>
          </div>
          {recentSauts.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm" style={{ color: 'var(--c-muted)' }}>Aucune activité récente</div>
          ) : (
            <div>
              {recentSauts.map((s, i) => {
                const nom = s.parachutiste_nom ?? '?';
                const prenom = s.parachutiste_prenom ?? '?';
                const isLast = i === recentSauts.length - 1;
                return (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 px-5 py-3"
                    style={{ borderBottom: isLast ? 'none' : '1px solid rgba(255,255,255,0.05)' }}
                  >
                    <AvatarCircle url={null} nom={nom} prenom={prenom} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p style={{ color: 'var(--c-text)', fontSize: 13, fontWeight: 500 }}>{prenom} {nom}</p>
                      <p style={{ color: 'var(--c-muted)', fontSize: 13 }}>{fr(s.date_saut)} · {s.lieu} · {s.hauteur_m}m</p>
                    </div>
                    <span className="text-xs font-medium flex-shrink-0" style={
                      s.statut === 'valide'
                        ? { background: 'rgba(16,185,129,0.12)', color: 'var(--sev-conforme)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: 20, padding: '3px 10px' }
                        : s.statut === 'refuse'
                        ? { background: 'rgba(239,68,68,0.12)', color: 'var(--sev-critique)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 20, padding: '3px 10px' }
                        : { background: 'rgba(249,115,22,0.12)', color: 'var(--accent-texte)', border: '1px solid rgba(249,115,22,0.25)', borderRadius: 20, padding: '3px 10px' }
                    }>
                      {s.statut === 'valide' ? 'Validé' : s.statut === 'refuse' ? 'Refusé' : 'En attente'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5 — Validités licenciés */}
        <div style={{ flex: 1, background: 'var(--c-dropdown)', border: '1px solid var(--c-border)', borderRadius: 12, padding: 20, minWidth: 0 }}>
          <h2 style={{ color: 'var(--c-text)', fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Validités licenciés</h2>
          <div className="space-y-3">
            {[
              // Sémantique stricte : vert = conforme/OK · orange = à surveiller · rouge = critique.
              // Les valeurs POSITIVES (valides, médicaux OK) sont vertes — le manque
              // éventuel est déjà signalé par « expirées » (rouge) juste en dessous.
              { label: 'Licences valides', value: licencesValides, total: totalMembers, color: 'var(--sev-conforme)' },
              { label: 'Licences expirées', value: licencesExpirees, total: null, color: licencesExpirees > 0 ? '#EF4444' : 'var(--sev-conforme)' },
              { label: 'Certificats médicaux OK', value: certifOk, total: totalMembers, color: 'var(--sev-conforme)' },
              { label: 'Expirant dans 30j', value: certifExpirant, total: null, color: certifExpirant > 0 ? '#F97316' : 'var(--sev-conforme)' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <span style={{ color: 'var(--c-text2)', fontSize: 13 }}>{item.label}</span>
                <span style={{ color: item.color, fontSize: 13, fontWeight: 600 }}>
                  {item.value}{item.total !== null ? ` / ${item.total}` : ''}
                </span>
              </div>
            ))}
          </div>

          {/* Conformity score */}
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: 'var(--c-border-s)' }}>
            <div className="flex items-center justify-between mb-2">
              <span style={{ color: 'var(--c-text2)', fontSize: 13 }}>Conformité globale</span>
              <span style={{ color: conformiteColor, fontSize: 14, fontWeight: 700 }}>{conformite}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: 'var(--c-border)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${conformite}%`, background: conformiteColor, borderRadius: 3, transition: 'width 0.5s ease' }} />
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
}

// ─── LicenciesSection ──────────────────────────────────────────────────────────

// ─── ModalPromotion ────────────────────────────────────────────────────────────

const DIPLOMES = [
  { value: 'BPA', label: 'BPA — Brevet de Parachutisme' },
  { value: 'BPJEPS', label: 'BPJEPS — Brevet Professionnel' },
  { value: 'BEES', label: 'BEES — Brevet d\'État' },
  { value: 'delegation_interne', label: 'Délégation interne centre' },
];

function ModalPromotion({ licencie, onConfirm, onClose }: {
  licencie: LicencieSummary;
  onConfirm: (opts: { diplome: string; numeroDiplome: string; dateFin: string | null }) => Promise<void>;
  onClose: () => void;
}) {
  const [diplome, setDiplome] = useState('delegation_interne');
  const [numeroDiplome, setNumeroDiplome] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" style={{ background: '#fff', border: '1px solid rgba(0,0,0,0.1)' }}>
        {/* Header */}
        <div className="px-6 py-5 flex items-center gap-4" style={{ background: 'linear-gradient(135deg,#0F2549,#1a3a6e)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)' }}>
            <GraduationCap className="w-5 h-5 text-green-400" />
          </div>
          <div>
            <h2 className="font-bold text-base" style={{ color: '#fff' }}>Promouvoir en moniteur délégué</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--c-muted)' }}>{licencie.prenom} {licencie.nom}</p>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Diplôme */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Type de qualification</label>
            <div className="space-y-2">
              {DIPLOMES.map(d => (
                <label key={d.value} className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition" style={{ border: `1px solid ${diplome === d.value ? 'rgba(16,185,129,0.5)' : '#e5e7eb'}`, background: diplome === d.value ? 'rgba(16,185,129,0.06)' : '#f9fafb' }}>
                  <input type="radio" name="diplome" value={d.value} checked={diplome === d.value} onChange={() => setDiplome(d.value)} className="w-4 h-4 accent-green-500" />
                  <span className="text-sm text-gray-700">{d.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Numéro */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Numéro de diplôme <span className="font-normal normal-case">(optionnel)</span></label>
            <input
              value={numeroDiplome}
              onChange={e => setNumeroDiplome(e.target.value)}
              placeholder="Ex : BPJEPS-2023-4521"
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none focus:ring-2 focus:ring-green-300"
              style={{ border: '1px solid #d1d5db', background: '#f9fafb', color: '#111827' }}
            />
          </div>

          {/* Date fin */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Délégation valable jusqu'au <span className="font-normal normal-case">(optionnel)</span></label>
            <input
              type="date"
              value={dateFin}
              onChange={e => setDateFin(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none focus:ring-2 focus:ring-green-300"
              style={{ border: '1px solid #d1d5db', background: '#f9fafb', color: '#111827' }}
            />
          </div>

          {/* Info */}
          <div className="rounded-xl p-3 flex items-start gap-2" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)' }}>
            <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-green-700 leading-relaxed">
              <strong>{licencie.prenom}</strong> verra l'onglet <strong>Validations</strong> apparaître immédiatement dans son application et pourra valider les sauts de vos licenciés.
            </p>
          </div>

          {/* Boutons */}
          <div className="flex gap-3 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-medium transition" style={{ border: '1px solid #d1d5db', background: '#f9fafb', color: '#6b7280' }}>
              Annuler
            </button>
            <button
              onClick={async () => { setLoading(true); await onConfirm({ diplome, numeroDiplome, dateFin: dateFin || null }); setLoading(false); }}
              disabled={loading}
              className="flex-[2] py-2.5 rounded-xl text-sm font-semibold text-white transition disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: '#10B981' }}
            >
              {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <GraduationCap className="w-4 h-4" />}
              Confirmer la promotion
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── MenuActionsLicencie ────────────────────────────────────────────────────────

function MenuActionsLicencie({ licencie, onOpenDrawer, onMessage, onPromouvoir, onRevoquer }: {
  licencie: LicencieSummary;
  onOpenDrawer: () => void;
  onMessage: () => void;
  onPromouvoir: () => void;
  onRevoquer: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isMoniteur = licencie.role === 'moniteur_delegue' || licencie.role === 'moniteur';

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative" onClick={e => e.stopPropagation()}>
      <button
        onClick={() => setOpen(v => !v)}
        className="p-1.5 rounded-lg transition"
        style={{ color: open ? 'white' : 'rgba(255,255,255,0.4)', background: open ? 'rgba(255,255,255,0.12)' : 'transparent' }}
        onMouseEnter={e => (e.currentTarget.style.color = 'white')}
        onMouseLeave={e => { if (!open) e.currentTarget.style.color = 'rgba(255,255,255,0.4)'; }}
        title="Actions"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 rounded-xl overflow-hidden shadow-2xl py-1 min-w-[190px]"
          style={{ background: '#1E3A5F', border: '1px solid rgba(255,255,255,0.12)' }}>
          <button className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition"
            style={{ color: 'var(--c-text2)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            onClick={() => { setOpen(false); onOpenDrawer(); }}>
            <Eye className="w-4 h-4 opacity-60" /> Voir le passeport
          </button>
          <button className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition"
            style={{ color: 'var(--c-text2)' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            onClick={() => { setOpen(false); onMessage(); }}>
            <MessageSquare className="w-4 h-4 opacity-60" /> Envoyer un message
          </button>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '4px 0' }} />

          {!isMoniteur ? (
            <button className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition"
              style={{ color: 'var(--sev-conforme)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(52,211,153,0.1)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              onClick={() => { setOpen(false); onPromouvoir(); }}>
              <GraduationCap className="w-4 h-4" /> Promouvoir moniteur
            </button>
          ) : (
            <button className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left transition"
              style={{ color: 'var(--sev-critique)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(248,113,113,0.1)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              onClick={() => { setOpen(false); onRevoquer(); }}>
              <UserMinus className="w-4 h-4" /> Retirer statut moniteur
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── LicenciesSection ─────────────────────────────────────────────────────────

function LicenciesSection({ centreId, onOpenDrawer, onOpenMessages }: { centreId: string | undefined; onOpenDrawer: (l: LicencieSummary) => void; onOpenMessages: (l: LicencieSummary) => void }) {
  const { profile: adminProfile } = useAuth();
  const [licencies, setLicencies] = useState<LicencieSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sautCounts, setSautCounts] = useState<Record<string, number>>({});
  const [brevets, setBrevets] = useState<Record<string, string>>({});
  const [promoLicencie, setPromoLicencie] = useState<LicencieSummary | null>(null);
  const { rules: complianceRules } = useComplianceRules();
  const { rules: currencyRules } = useCurrencyRules();
  const [conformiteMap, setConformiteMap] = useState<Record<string, ComplianceStatus>>({});
  /**
   * LE FEU VERT « DOSSIER » — celui qu'on peut lire n'importe quel jour.
   * Le verdict complet mêle des faits du jour (briefing acquitté, météo face au
   * brevet, vérification du principal) qui n'existent qu'au pied de l'avion :
   * hors d'une planche, ils sont « indisponibles » et le voyant reste gris pour
   * tout le monde. Un voyant toujours gris n'apprend rien.
   * `verdicts_dossier` ne retient que les règles répondables sur pièces.
   */
  const [dossierMap, setDossierMap] = useState<Record<string,
    { verdict: string; bloquants: number; vigilances: number; motifs: string | null }>>({});
  const [dernierSautMap, setDernierSautMap] = useState<Record<string, string | null>>({});
  const [filtreConformite, setFiltreConformite] = useState<'tous' | ComplianceStatus>('tous');
  // Briefing du jour + acquittements
  const [briefingDuJourId, setBriefingDuJourId] = useState<string | null>(null);
  const [acksSet, setAcksSet] = useState<Set<string>>(new Set()); // user_ids ayant acquitté

  useEffect(() => {
    if (!centreId) return;
    (async () => {
      const today = new Date().toISOString().substring(0, 10);
      const { data: brief, error: bErr } = await supabase
        .from('dz_briefings').select('id, published_at').eq('dz_id', centreId).eq('date_briefing', today)
        .order('revision', { ascending: false }).limit(1).maybeSingle();
      if (bErr) { console.error('Chargement briefing du jour échoué :', bErr); return; }
      if (!brief) { setBriefingDuJourId(null); return; }
      setBriefingDuJourId(brief.id);
      const { data: acks, error: aErr } = await supabase
        .from('briefing_acknowledgements').select('user_id, acknowledged_at').eq('briefing_id', brief.id);
      if (aErr) { console.error('Chargement acquittements échoué :', aErr); return; }
      // Un acquittement antérieur à la (re)publication est périmé
      setAcksSet(new Set((acks ?? [])
        .filter(a => new Date(a.acknowledged_at) >= new Date(brief.published_at))
        .map(a => a.user_id)));
    })();
  }, [centreId]);

  // Conformité (licence + médical + matériel) + récence via RPC sécurisée
  useEffect(() => {
    if (!centreId) return;
    supabase.rpc('get_conformite_licencies', { p_centre_id: centreId }).then(({ data, error }) => {
      if (error) { console.error('Chargement conformité licenciés échoué :', error); return; }
      const map: Record<string, ComplianceStatus> = {};
      const sautMap: Record<string, string | null> = {};
      for (const row of (data ?? []) as Array<{ parachutiste_id: string; licence_expiration: string | null; certificat_expiration: string | null; materiel_echeance: string | null; dernier_saut: string | null }>) {
        // Badge/filtre/segments = statut LICENCE fédérale UNIQUEMENT (décision
        // produit). licence_expiration = max(date_expiration) des licences actives ;
        // médical & matériel sont suivis par leurs propres indicateurs (compteur
        // médical du dashboard, vigilance matériel, détail de la fiche).
        map[row.parachutiste_id] = licenceStatus(
          { statut: 'actif', date_expiration: row.licence_expiration },
          complianceRules
        );
        sautMap[row.parachutiste_id] = row.dernier_saut;
      }
      setConformiteMap(map);
      setDernierSautMap(sautMap);
    });
  }, [centreId, complianceRules]);

  const fetchLicencies = useCallback(async () => {
    if (!centreId) return;
    setLoading(true);
    // LE FILTRE `est_demo` CACHAIT LES LICENCIÉS D'UN CENTRE DE DÉMONSTRATION.
    // L'intention est juste — un profil de démo n'a rien à faire dans la liste
    // d'un centre de production (P11.1) — mais appliquée partout, elle vidait
    // aussi la liste des centres qui SONT des démonstrations : Royan affichait
    // 8 licenciés sur 25. On ne masque donc les profils de démo que sur un
    // centre réel.
    const { data: ctr } = await supabase
      .from('centres').select('is_demo').eq('id', centreId).maybeSingle();
    const centreDemo = ctr?.is_demo === true;

    let requete = supabase
      .from('licencies_centres')
      .select(`statut, date_adhesion, profiles!parachutiste_id!inner(id, nom, prenom, email, numero_licence, photo_profil_url, created_at, role, est_demo)`)
      .eq('centre_id', centreId)
      .eq('statut', 'actif');
    if (!centreDemo) requete = requete.eq('profiles.est_demo', false);
    const { data } = await requete;

    if (data) {
      const list: LicencieSummary[] = data.map((d: {
        statut: string; date_adhesion: string | null;
        profiles: { id: string; nom: string; prenom: string; email: string; numero_licence: string; photo_profil_url: string | null; role: string };
      }) => ({
        id: d.profiles.id,
        nom: d.profiles.nom,
        prenom: d.profiles.prenom,
        email: d.profiles.email,
        numero_licence: d.profiles.numero_licence,
        photo_profil_url: d.profiles.photo_profil_url,
        role: d.profiles.role,
        statut_adhesion: d.statut as LicencieSummary['statut_adhesion'],
        date_adhesion: d.date_adhesion,
      }));
      // Deduplicate by id (a licencié might have multiple active rows)
      const seen = new Set<string>();
      const deduped = list.filter(l => { if (seen.has(l.id)) return false; seen.add(l.id); return true; });
      setLicencies(deduped);

      const ids = deduped.map(l => l.id);
      if (ids.length > 0) {
        // Total canonique (hors soufflerie, tous statuts) — même définition que
        // le carnet du parachutiste (useJumpCounts), pour un chiffre identique
        // sur toutes les vues (Prompt F).
        // ON COMPTE EN BASE, PLUS DANS LE NAVIGATEUR. Cet écran téléchargeait
        // UNE LIGNE PAR SAUT de tous ses licenciés puis les comptait en
        // JavaScript. PostgREST plafonne une réponse à 1000 lignes : au-delà,
        // les sauts suivants n'arrivent jamais. À Royan — plus de 5900 sauts —
        // la plupart des compteurs étaient tronqués, et Sophie MARTIN affichait
        // « 0 saut » pour 57 réels. Invisible tant qu'un centre reste petit :
        // le pire genre de bogue, il attend la croissance.
        const { data: cpt, error: eCpt } = await supabase.rpc('compteurs_sauts', { p_ids: ids });
        if (eCpt) {
          console.error('Compteurs de sauts — lecture échouée :', {
            code: eCpt.code, message: eCpt.message, details: eCpt.details, hint: eCpt.hint });
        }
        const counts: Record<string, number> = {};
        (cpt ?? []).forEach((c: { parachutiste_id: string; total: number }) => {
          counts[c.parachutiste_id] = c.total;
        });
        setSautCounts(counts);

        // Le Feu Vert de dossier, pour toute la liste d'un coup.
        const { data: vd, error: eVd } = await supabase.rpc('verdicts_dossier', {
          p_centre_id: centreId, p_ids: ids,
        });
        if (eVd) {
          console.error('Feu Vert dossier — lecture échouée :', {
            code: eVd.code, message: eVd.message, details: eVd.details, hint: eVd.hint });
        }
        const dMap: Record<string, { verdict: string; bloquants: number; vigilances: number; motifs: string | null }> = {};
        (vd ?? []).forEach((v: { parachutiste_id: string; verdict: string;
                                 nb_bloquants: number; nb_vigilances: number; motifs: string | null }) => {
          dMap[v.parachutiste_id] = { verdict: v.verdict, bloquants: v.nb_bloquants,
                                      vigilances: v.nb_vigilances, motifs: v.motifs };
        });
        setDossierMap(dMap);

        // LE BREVET AFFICHÉ ÉTAIT LE PLUS RÉCENT, PAS LE PLUS ÉLEVÉ. Trié par
        // date décroissante, le premier gagnait : une qualification passée
        // après un brevet D s'affichait à sa place, et Claire DUBOIS
        // apparaissait « BPA » avec 1192 sauts. `brevetPrincipal` retient le
        // plus haut de l'échelle — c'est déjà la règle partout ailleurs.
        const { data: brevetsData } = await supabase
          .from('brevets')
          .select('parachutiste_id, type_brevet, date_obtention')
          .in('parachutiste_id', ids);
        const parPersonne = new Map<string, { type_brevet: string; date_obtention: string }[]>();
        (brevetsData ?? []).forEach((b: { parachutiste_id: string; type_brevet: string; date_obtention: string }) => {
          const l = parPersonne.get(b.parachutiste_id) ?? [];
          l.push({ type_brevet: b.type_brevet, date_obtention: b.date_obtention });
          parPersonne.set(b.parachutiste_id, l);
        });
        const bMap: Record<string, string> = {};
        for (const [pid, liste] of parPersonne) {
          const principal = brevetPrincipal(liste);
          if (principal) bMap[pid] = principal.type_brevet;
        }
        setBrevets(bMap);
      }
    }
    setLoading(false);
  }, [centreId]);

  useEffect(() => { fetchLicencies(); }, [fetchLicencies]);

  const handlePromouvoir = async (opts: { diplome: string; numeroDiplome: string; dateFin: string | null }) => {
    if (!promoLicencie || !centreId || !adminProfile) return;
    const now = new Date().toISOString();
    // 1. Create or reactivate delegation
    await supabase.from('delegations_validation').upsert({
      moniteur_id: promoLicencie.id,
      centre_id: centreId,
      dt_id: adminProfile.id,
      actif: true,
      date_delegation: now,
      date_expiration: opts.dateFin ? new Date(opts.dateFin).toISOString() : null,
      note: opts.numeroDiplome || null,
    }, { onConflict: 'centre_id,moniteur_id' });

    // 2. Update role
    await supabase.from('profiles').update({ role: 'moniteur_delegue' }).eq('id', promoLicencie.id);

    // 3. Send notification
    await supabase.from('notifications').insert({
      user_id: promoLicencie.id,
      titre: 'Délégation de validation accordée',
      message: `${adminProfile.prenom} ${adminProfile.nom} vous a accordé une délégation de validation à ${(await supabase.from('centres').select('nom').eq('id', centreId).maybeSingle()).data?.nom ?? 'votre centre'}.`,
      type: 'success',
      lue: false,
    });

    setPromoLicencie(null);
    // Refresh list to show updated badge
    setLicencies(prev => prev.map(l => l.id === promoLicencie.id ? { ...l, role: 'moniteur_delegue' } : l));
  };

  const handleRevoquer = async (licencie: LicencieSummary) => {
    if (!centreId) return;
    const ok = confirm(`Retirer le statut moniteur à ${licencie.prenom} ${licencie.nom} ?\n\nIl ne pourra plus valider de sauts. Son carnet reste intact.`);
    if (!ok) return;

    // 1. Deactivate delegation for this centre
    await supabase.from('delegations_validation')
      .update({ actif: false, date_expiration: new Date().toISOString() })
      .eq('moniteur_id', licencie.id)
      .eq('centre_id', centreId);

    // 2. Check remaining active delegations across all centres
    const { data: autres } = await supabase.from('delegations_validation')
      .select('id').eq('moniteur_id', licencie.id).eq('actif', true);

    // 3. Downgrade role only if no other active delegations
    if (!autres?.length) {
      await supabase.from('profiles').update({ role: 'parachutiste' }).eq('id', licencie.id);
      setLicencies(prev => prev.map(l => l.id === licencie.id ? { ...l, role: 'parachutiste' } : l));
    } else {
      setLicencies(prev => prev.map(l => l.id === licencie.id ? { ...l, role: 'moniteur_delegue' } : l));
    }
  };

  const filtered = licencies.filter(l =>
    `${l.prenom} ${l.nom} ${l.numero_licence}`.toLowerCase().includes(search.toLowerCase())
    && (filtreConformite === 'tous' || (conformiteMap[l.id] ?? 'inconnu') === filtreConformite)
  );

  if (loading) return <LoaderParaPass taille={72} message={null} />;

  return (
    <div className="space-y-5">
      {promoLicencie && (
        <ModalPromotion
          licencie={promoLicencie}
          onConfirm={handlePromouvoir}
          onClose={() => setPromoLicencie(null)}
        />
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--c-text)' }}>Mes licenciés <span className="font-normal text-lg" style={{ color: 'var(--c-dim)' }}>({licencies.length})</span></h1>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--c-dim)' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="pl-9 pr-4 py-2 rounded-xl text-sm focus:outline-none w-52 placeholder:opacity-60"
              style={{ background: 'var(--c-border)', border: '1px solid var(--c-border-f)', color: 'var(--c-text)' }}
            />
          </div>
          <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid var(--c-border-f)' }}>
            <button onClick={() => setViewMode('grid')} className="px-3 py-2 text-sm transition" style={{ background: viewMode === 'grid' ? '#2563EB' : 'transparent', color: viewMode === 'grid' ? 'white' : 'var(--c-muted)' }}>Grille</button>
            <button onClick={() => setViewMode('list')} className="px-3 py-2 text-sm transition" style={{ background: viewMode === 'list' ? '#2563EB' : 'transparent', color: viewMode === 'list' ? 'white' : 'var(--c-muted)' }}>Liste</button>
          </div>
        </div>
      </div>

      {/* Filtre conformité */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--c-dim)' }}>Conformité :</span>
        {([
          { key: 'tous' as const, label: 'Tous' },
          { key: 'expire' as const, label: 'Expiré' },
          { key: 'bientot' as const, label: 'Bientôt' },
          { key: 'ok' as const, label: 'À jour' },
          { key: 'inconnu' as const, label: 'Non renseigné' },
        ]).map(f => {
          // Chaque licencié tombe dans exactement un segment (inconnu compris) :
          // expire + bientot + ok + inconnu === effectif total (« Tous »).
          const count = f.key === 'tous' ? licencies.length : licencies.filter(l => (conformiteMap[l.id] ?? 'inconnu') === f.key).length;
          const active = filtreConformite === f.key;
          const color = f.key === 'expire' ? 'var(--sev-critique)' : f.key === 'bientot' ? 'var(--sev-vigilance)' : f.key === 'ok' ? 'var(--sev-conforme)' : 'var(--action-texte)';
          return (
            <button
              key={f.key}
              onClick={() => setFiltreConformite(f.key)}
              className="text-xs font-semibold px-3 rounded-full transition"
              style={{
                minHeight: 36,
                background: active ? `color-mix(in srgb, ${color} 15%, transparent)` : 'var(--c-border)',
                color: active ? color : 'var(--c-muted)',
                border: `1px solid ${active ? `color-mix(in srgb, ${color} 40%, transparent)` : 'var(--c-border-f)'}`,
              }}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16" style={{ color: 'var(--c-dim)' }}>Aucun licencié trouvé</div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(l => {
            const isMoniteur = l.role === 'moniteur_delegue' || l.role === 'moniteur';
            return (
              <div
                key={l.id}
                className="rounded-2xl p-4 cursor-pointer transition flex flex-col items-center text-center gap-2 relative"
                style={{ background: 'var(--c-surface)', border: `1px solid ${isMoniteur ? 'rgba(52,211,153,0.3)' : 'var(--c-border)'}` }}
                onClick={() => onOpenDrawer(l)}
                onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = 'var(--c-hover)'}
                onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'var(--c-surface)'}
              >
                {/* 3-dot menu */}
                <div className="absolute top-3 right-3">
                  <MenuActionsLicencie
                    licencie={l}
                    onOpenDrawer={() => onOpenDrawer(l)}
                    onMessage={() => onOpenMessages(l)}
                    onPromouvoir={() => setPromoLicencie(l)}
                    onRevoquer={() => handleRevoquer(l)}
                  />
                </div>

                <AvatarCircle url={l.photo_profil_url} nom={l.nom} prenom={l.prenom} size="lg" />
                <div>
                  <p className="font-semibold flex items-center justify-center gap-2" style={{ color: 'var(--c-text)' }}>
                    <ComplianceDot status={conformiteMap[l.id] ?? 'inconnu'} />
                    {l.prenom} {l.nom}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--c-dim)' }}>{brevets[l.id] ?? '—'}</p>
                  {/* LE DOSSIER, EN UN MOT. Une pastille de couleur seule oblige
                      à connaître le code ; le mot se lit sans apprentissage, et
                      l'infobulle donne le détail avec sa référence. */}
                  <FeuDossier d={dossierMap[l.id]} />
                  {/* « 1 sauts » se remarque tout de suite sur une fiche. */}
                  <p className="text-xs" style={{ color: 'var(--c-dim)' }}>
                    {sautCounts[l.id] ?? 0} saut{(sautCounts[l.id] ?? 0) > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  <span className="text-xs rounded-full px-2 py-0.5" style={{ background: 'rgba(16,185,129,0.2)', color: 'var(--sev-conforme)', border: '1px solid rgba(16,185,129,0.3)' }}>Actif</span>
                  {isMoniteur && (
                    <span className="text-xs rounded-full px-2 py-0.5 flex items-center gap-1" style={{ background: 'rgba(52,211,153,0.15)', color: 'var(--sev-conforme)', border: '1px solid rgba(52,211,153,0.4)' }}>
                      <GraduationCap className="w-3 h-3" /> Moniteur
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--c-card)', borderBottom: '1px solid var(--c-border)' }}>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Membre</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Brevet</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Sauts</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Statut</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Reprise</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Briefing</th>
                <th className="text-left px-4 py-3 font-medium" style={{ color: 'var(--c-dim)' }}>Adhésion</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(l => {
                const isMoniteur = l.role === 'moniteur_delegue' || l.role === 'moniteur';
                return (
                  <tr key={l.id} className="transition cursor-pointer" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                    onClick={() => onOpenDrawer(l)}
                    onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = 'var(--c-hover)'}
                    onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <AvatarCircle url={l.photo_profil_url} nom={l.nom} prenom={l.prenom} size="sm" />
                        <div>
                          <p className="font-medium flex items-center gap-2" style={{ color: 'var(--c-text)' }}>
                            <ComplianceDot status={conformiteMap[l.id] ?? 'inconnu'} />
                            {l.prenom} {l.nom}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--c-dim)' }}>{l.numero_licence}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--c-dim)' }}>{brevets[l.id] ?? '—'}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--c-dim)' }}>{sautCounts[l.id] ?? 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs rounded-full px-2 py-0.5" style={{ background: 'rgba(16,185,129,0.2)', color: 'var(--sev-conforme)', border: '1px solid rgba(16,185,129,0.3)' }}>Actif</span>
                        {isMoniteur && (
                          <span className="text-xs rounded-full px-2 py-0.5 flex items-center gap-1" style={{ background: 'rgba(52,211,153,0.15)', color: 'var(--sev-conforme)', border: '1px solid rgba(52,211,153,0.4)' }}>
                            <GraduationCap className="w-3 h-3" /> Moniteur
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const st = getCurrencyStatus(dernierSautMap[l.id], brevets[l.id], currencyRules);
                        const cfg = CURRENCY_STATUS_CONFIG[st];
                        const label = st === 'reprise_obligatoire' ? 'Reprise' : st === 'reprise_conseillee' ? 'Conseillée' : st === 'a_jour' ? 'À jour' : '—';
                        return (
                          <span className="text-xs rounded-full px-2 py-0.5 inline-flex items-center gap-1.5" style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
                            title={dernierSautMap[l.id] ? `Dernier saut : ${new Date(dernierSautMap[l.id]!).toLocaleDateString('fr-FR')} — selon les règles paramétrées` : 'Aucun saut connu'}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.color }} />
                            {label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        if (!briefingDuJourId) return <span className="text-xs" style={{ color: 'var(--c-dim)' }}>—</span>;
                        const st = acksSet.has(l.id)
                          ? { label: 'Acquitté', color: 'var(--sev-conforme)', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)' }
                          : { label: 'Non lu', color: 'var(--sev-critique)', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.3)' };
                        return (
                          <span className="text-xs rounded-full px-2 py-0.5 inline-flex items-center gap-1.5" style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.color }} />
                            {st.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--c-dim)' }}>{fr(l.date_adhesion)}</td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <MenuActionsLicencie
                        licencie={l}
                        onOpenDrawer={() => onOpenDrawer(l)}
                        onMessage={() => onOpenMessages(l)}
                        onPromouvoir={() => setPromoLicencie(l)}
                        onRevoquer={() => handleRevoquer(l)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── DemandesSection ───────────────────────────────────────────────────────────

function DemandesSection({ centreId, onAccepted }: { centreId: string | undefined; onAccepted: () => void }) {
  const [demandes, setDemandes] = useState<LicencieSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [centre, setCentre] = useState<{ nom: string } | null>(null);

  const fetchDemandes = useCallback(async () => {
    if (!centreId) return;
    setLoading(true);
    const { data: centreData } = await supabase.from('centres').select('nom').eq('id', centreId).maybeSingle();
    setCentre(centreData);

    const { data } = await supabase
      .from('licencies_centres')
      .select(`statut, date_adhesion, profiles!parachutiste_id(id, nom, prenom, email, numero_licence, photo_profil_url, role)`)
      .eq('centre_id', centreId)
      .eq('statut', 'en_attente')
      .order('date_adhesion', { ascending: false });

    if (data) {
      setDemandes(data.map((d: {
        statut: string; date_adhesion: string | null;
        profiles: { id: string; nom: string; prenom: string; email: string; numero_licence: string; photo_profil_url: string | null; role: string };
      }) => ({
        id: d.profiles.id,
        nom: d.profiles.nom,
        prenom: d.profiles.prenom,
        email: d.profiles.email,
        numero_licence: d.profiles.numero_licence,
        photo_profil_url: d.profiles.photo_profil_url,
        role: d.profiles.role,
        statut_adhesion: 'en_attente' as const,
        date_adhesion: d.date_adhesion,
      })));
    }
    setLoading(false);
  }, [centreId]);

  useEffect(() => { fetchDemandes(); }, [fetchDemandes]);

  const handleAccept = async (profileId: string) => {
    if (!centreId) return;
    await supabase
      .from('licencies_centres')
      .update({ statut: 'actif', date_adhesion: new Date().toISOString().split('T')[0] })
      .eq('centre_id', centreId)
      .eq('parachutiste_id', profileId);
    await supabase.from('notifications').insert({
      user_id: profileId,
      titre: 'Demande acceptée',
      message: `${centre?.nom ?? 'Le centre'} a accepté votre demande d'adhésion.`,
      lue: false,
    });
    setDemandes(prev => prev.filter(d => d.id !== profileId));
    onAccepted();
  };

  const handleRefuse = async (profileId: string) => {
    if (!centreId) return;
    await supabase
      .from('licencies_centres')
      .update({ statut: 'inactif' })
      .eq('centre_id', centreId)
      .eq('parachutiste_id', profileId);
    await supabase.from('notifications').insert({
      user_id: profileId,
      titre: 'Demande refusée',
      message: `${centre?.nom ?? 'Le centre'} a refusé votre demande d'adhésion.`,
      lue: false,
    });
    setDemandes(prev => prev.filter(d => d.id !== profileId));
  };

  if (loading) return <LoaderParaPass taille={72} message={null} />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold" style={{ color: 'var(--c-text)' }}>Demandes d'adhésion <span className="font-normal text-lg" style={{ color: 'var(--c-dim)' }}>({demandes.length})</span></h1>
      {demandes.length === 0 ? (
        <div className="rounded-2xl p-16 text-center" style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
          <CheckCircle className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--sev-conforme)' }} />
          <p style={{ color: 'var(--c-dim)' }}>Aucune demande en attente</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {demandes.map(d => (
            <div key={d.id} className="rounded-2xl p-5 flex items-center gap-4" style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border-f)' }}>
              <AvatarCircle url={d.photo_profil_url} nom={d.nom} prenom={d.prenom} size="md" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold" style={{ color: 'var(--c-text)' }}>{d.prenom} {d.nom}</p>
                <p className="text-xs" style={{ color: 'var(--c-dim)' }}>{d.numero_licence}</p>
                {d.date_adhesion && (
                  <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: 'var(--c-dim)' }}>
                    <Clock className="w-3 h-3" /> Demande il y a {daysSince(d.date_adhesion)} jour(s)
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleAccept(d.id)}
                  className="px-3 py-2 rounded-xl text-sm flex items-center gap-1 transition"
                  style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--sev-conforme)', border: '1px solid rgba(16,185,129,0.2)' }}
                  onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = 'rgba(16,185,129,0.25)'}
                  onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'rgba(16,185,129,0.15)'}
                >
                  <UserCheck className="w-4 h-4" /> Accepter
                </button>
                <button
                  onClick={() => handleRefuse(d.id)}
                  className="px-3 py-2 rounded-xl text-sm flex items-center gap-1 transition"
                  style={{ background: 'transparent', color: 'var(--sev-critique)', border: '1px solid rgba(239,68,68,0.3)' }}
                  onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.1)'}
                  onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                >
                  <UserX className="w-4 h-4" /> Refuser
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * LE FEU VERT D'UN DOSSIER, EN UN MOT.
 *
 * Une pastille de couleur seule suppose qu'on connaisse le code ; le mot se lit
 * sans rien apprendre. Et il ne promet QUE ce qu'il sait : « dossier complet »
 * ne dit pas « peut sauter » — le briefing, la météo face au brevet et la
 * vérification du matériel se constatent au pied de l'avion, pas sur pièces.
 * Promettre l'aptitude ici serait la promesse qu'on ne pourrait pas tenir.
 */
function FeuDossier({ d }: { d?: { verdict: string; bloquants: number; vigilances: number; motifs: string | null } }) {
  if (!d) return null;
  // LES COULEURS VIENNENT DES JETONS DE SÉVÉRITÉ, PAS D'ICI. J'avais écrit des
  // teintes pâles (#6EE7B7, #FBBF24…) choisies pour un fond sombre : posées
  // telles quelles en mode jour elles tombaient à 2:1 — mesuré, 23 pastilles
  // illisibles sur cette seule liste. Les jetons `--sev-*` sont redéfinis par
  // thème, donc lisibles des deux côtés sans que ce composant ait à le savoir.
  const CFG: Record<string, { mot: string; fond: string; texte: string; bord: string }> = {
    vert:   { mot: 'Dossier complet',    fond: 'rgba(16,185,129,0.12)', texte: 'var(--sev-conforme)',  bord: 'rgba(16,185,129,0.35)' },
    orange: { mot: 'À surveiller',       fond: 'rgba(245,158,11,0.12)', texte: 'var(--sev-vigilance)', bord: 'rgba(245,158,11,0.35)' },
    rouge:  { mot: 'Dossier incomplet',  fond: 'rgba(239,68,68,0.12)',  texte: 'var(--sev-critique)',  bord: 'rgba(239,68,68,0.35)' },
    gris:   { mot: 'À renseigner',       fond: 'rgba(148,163,184,0.12)',texte: 'var(--sev-neutre)',    bord: 'rgba(148,163,184,0.3)' },
  };
  const c = CFG[d.verdict] ?? CFG.gris;
  const nb = d.bloquants + d.vigilances;
  return (
    <span
      className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full"
      style={{ fontSize: 13, fontWeight: 700, background: c.fond, color: c.texte,
               border: `1px solid ${c.bord}` }}
      title={(d.motifs ?? 'Aucune anomalie sur pièces.')
             + '\n\nLe briefing, la météo face au brevet et la vérification du matériel'
             + ' se constatent à l’embarquement — ils ne figurent pas ici.'}>
      {c.mot}{nb > 0 && ` · ${nb}`}
    </span>
  );
}

// ─── SautsSection ──────────────────────────────────────────────────────────────

function SautsSection({ centreId, onNavigate }: { centreId: string | undefined; onNavigate?: (s: string) => void }) {
  const { profile: adminProfile } = useAuth();
  const [tab, setTab] = useState<'attente' | 'today' | 'historique'>('attente');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sauts, setSauts] = useState<SautSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  const fetchSauts = useCallback(async () => {
    if (!centreId) return;
    setLoading(true);

    // LA FILE EST DÉFINIE EN BASE, PLUS ICI.
    //
    // Elle l'était dans cet écran, en trois filtres qu'on pouvait recombiner
    // de travers — et ça s'est produit deux fois, dans les deux sens. D'abord
    // « tous les sauts de mes licenciés, où qu'ils aient sauté » : BigAir
    // devait signer un saut fait à Royan. Puis, en corrigeant, les deux
    // conditions sont restées cumulées — licencié DU centre ET saut fait AU
    // centre — et un parachutiste de passage devenait invisible de la DZ qui
    // l'avait pourtant vu sauter.
    //
    // `sauts_du_centre` porte désormais LA définition, une seule fois : les
    // sauts faits chez ce centre, licencié ou visiteur. L'écran ne compose
    // plus rien.
    const { data, error } = await supabase.rpc('sauts_du_centre', {
      p_centre_id: centreId,
      p_onglet: tab === 'attente' ? 'attente' : tab === 'today' ? 'today' : 'historique',
      p_limit: tab === 'historique' ? PAGE_SIZE : 200,
      p_offset: tab === 'historique' ? page * PAGE_SIZE : 0,
    });
    if (error) {
      console.error('File de validation — lecture échouée :', {
        code: error.code, message: error.message, details: error.details, hint: error.hint,
      });
      setSauts([]); setLoading(false); return;
    }

    setSauts(((data ?? []) as (SautSummary & { nom: string; prenom: string; visiteur: boolean })[])
      .map(s => ({ ...s, parachutiste_nom: s.nom, parachutiste_prenom: s.prenom })));
    setLoading(false);
  }, [centreId, tab, page]);

  useEffect(() => { fetchSauts(); }, [fetchSauts]);

  const validateurNom = adminProfile ? `${adminProfile.prenom} ${adminProfile.nom}` : 'Admin Centre';

  // Valide UN saut → passe au suivant (retrait de la file), MAJ locale immédiate.
  const handleValider = async (sautId: string) => {
    setActionError(null);
    const { error } = await supabase.from('sauts').update({
      statut: 'valide', valide_le: new Date().toISOString(), valide_par: validateurNom,
    }).eq('id', sautId);
    if (error) { console.error('Validation échouée :', error); setActionError('Validation impossible. Réessayez.'); return; }
    setSauts(prev => prev.filter(s => s.id !== sautId));
  };

  // Refuse UN saut — ne valide rien d'autre (Prompt Q).
  const handleRefuser = async (sautId: string) => {
    setActionError(null);
    const { error } = await supabase.from('sauts').update({
      statut: 'refuse', valide_le: new Date().toISOString(), valide_par: validateurNom,
    }).eq('id', sautId);
    if (error) { console.error('Refus échoué :', error); setActionError('Refus impossible. Réessayez.'); return; }
    setSauts(prev => prev.filter(s => s.id !== sautId));
  };

  // Lot : valide les sauts en attente d'AUJOURD'HUI des PRÉSENTS du jour. Chaque
  // saut reste tracé individuellement (validateur + horodatage). Confirmation DT.
  const [batching, setBatching] = useState(false);
  const handleBatchPresents = async () => {
    if (!centreId) return;
    setActionError(null);
    const today = new Date().toISOString().slice(0, 10);
    const { data: pres, error: presErr } = await supabase
      .from('dz_presences').select('user_id').eq('dz_id', centreId).eq('date_presence', today).eq('statut', 'present');
    if (presErr) { console.error('Chargement présents échoué :', presErr); setActionError('Impossible de charger les présents.'); return; }
    const presentIds = new Set((pres ?? []).map((p: { user_id: string }) => p.user_id));
    const cibles = sauts.filter(s => s.statut === 'en_attente' && s.date_saut === today && presentIds.has(s.parachutiste_id));
    if (cibles.length === 0) { setActionError('Aucun saut en attente aujourd\'hui pour les présents.'); return; }
    if (!confirm(`Valider ${cibles.length} saut(s) en attente d'aujourd'hui des présents ? Chacun sera tracé à votre nom.`)) return;
    setBatching(true);
    const nowIso = new Date().toISOString();
    const ids = cibles.map(s => s.id);
    const { error } = await supabase.from('sauts').update({
      statut: 'valide', valide_le: nowIso, valide_par: validateurNom,
    }).in('id', ids);
    setBatching(false);
    if (error) { console.error('Validation groupée échouée :', error); setActionError('Validation groupée impossible.'); return; }
    setSauts(prev => prev.filter(s => !ids.includes(s.id)));
  };

  const exportCSV = () => {
    // Export avec traçabilité (validateur + horodatage) — Prompt Q.
    const blob = new Blob([sautsToCSV(sauts)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sauts_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    { key: 'attente', label: 'Sauts à valider' },
    { key: 'today', label: "Aujourd'hui" },
    { key: 'historique', label: 'Historique' },
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--c-text)' }}>Activité des sauts</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Validation des sauts individuels (onglet « Sauts à valider »).
            {onNavigate && (
              <> Pour attester un carnet complet, voir{' '}
                <button onClick={() => onNavigate('validations')} className="font-semibold text-blue-600 hover:underline">Attestation de carnet</button>.
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {tab === 'attente' && sauts.some(s => s.statut === 'en_attente') && (
            <button onClick={handleBatchPresents} disabled={batching}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50 transition"
              style={{ background: '#047857' }}>
              <CheckCircle className="w-4 h-4" /> {batching ? 'Validation…' : 'Valider la séance (présents du jour)'}
            </button>
          )}
          <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50 transition">
            <Download className="w-4 h-4" /> Exporter CSV
          </button>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="px-4 py-2.5 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200">
          {actionError}
        </div>
      )}

      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setPage(0); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === t.key ? 'bg-white text-[#001A4D] shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoaderParaPass taille={72} message={null} />
      ) : sauts.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center text-gray-400">Aucun saut</div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Parachutiste</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Lieu</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Hauteur</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Catégorie</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Statut</th>
                {tab === 'attente' && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sauts.map(s => (
                <Fragment key={s.id}>
                <tr
                  className="hover:bg-gray-50 transition cursor-pointer"
                  onClick={() => setExpandedId(id => id === s.id ? null : s.id)}
                >
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {s.parachutiste_prenom} {s.parachutiste_nom}
                    {/* Un nom inconnu du fichier des licenciés surprend et fait
                        soupçonner une erreur. Il est normal : on saute en
                        voyage, et c'est la DZ d'accueil qui atteste. */}
                    {s.visiteur && (
                      <span className="ml-2 text-xs font-semibold px-1.5 py-0.5 rounded-full align-middle"
                        style={{ background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE' }}
                        title="A sauté chez vous sans être licencié de votre centre. C’est vous qui l’avez vu sauter, c’est donc vous qui attestez.">
                        visiteur
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{fr(s.date_saut)}</td>
                  <td className="px-4 py-3 text-gray-600">{s.lieu}</td>
                  <td className="px-4 py-3 text-gray-600">{s.is_tunnel ? '—' : `${s.hauteur_m}m`}</td>
                  <td className="px-4 py-3 text-gray-600">{s.is_tunnel ? 'Soufflerie' : s.categorie}</td>
                  <td className="px-4 py-3">
                    {s.statut === 'valide' && (
                      <span className="text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5">Validé</span>
                    )}
                    {s.statut === 'en_attente' && <span className="text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">En attente</span>}
                    {s.statut === 'refuse' && <span className="text-xs bg-red-100 text-red-600 rounded-full px-2 py-0.5">Refusé</span>}
                    {/* Trace inline (validateur + horodatage) — visible dans la liste (Prompt Q). */}
                    {(s.statut === 'valide' || s.statut === 'refuse') && s.valide_par && (
                      <div className="text-xs text-gray-400 mt-0.5">{s.valide_par}{s.valide_le ? ` · ${formatDateTimeParis(s.valide_le)}` : ''}</div>
                    )}
                  </td>
                  {tab === 'attente' && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button onClick={(e) => { e.stopPropagation(); handleValider(s.id); }} className="px-3 py-1.5 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg text-xs flex items-center gap-1 transition">
                          <CheckCircle className="w-3 h-3" /> Valider
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); handleRefuser(s.id); }} className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs flex items-center gap-1 transition">
                          <X className="w-3 h-3" /> Refuser
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
                {expandedId === s.id && (
                  <tr className="bg-gray-50/60">
                    <td colSpan={tab === 'attente' ? 7 : 6} className="px-4 py-3">
                      <div className="text-xs text-gray-600 space-y-1">
                        {/* Moniteur DÉCLARÉ au log — distinct du validateur, non modifiable. */}
                        <div>Moniteur déclaré : <span className="font-medium text-gray-900">{s.moniteur_nom_libre || '—'}</span></div>
                        {/* Trace de validation — identique côté parachutiste. */}
                        {s.statut === 'valide' && (
                          <div>Validé par <span className="font-medium text-gray-900">{s.valide_par || '—'}</span>{s.valide_le ? ` le ${formatDateTimeParis(s.valide_le)}` : ''}</div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {tab === 'historique' && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg disabled:opacity-40">Précédent</button>
              <span className="text-sm text-gray-500">Page {page + 1}</span>
              <button disabled={sauts.length < PAGE_SIZE} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg disabled:opacity-40">Suivant</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── OrdreDuMenu ───────────────────────────────────────────────────────────────

/**
 * Ranger soi-même les entrées du menu.
 *
 * Deux boutons par ligne plutôt qu'un glisser-déposer : ça marche au doigt sur
 * un téléphone dans un hangar, au clavier, et avec un lecteur d'écran — ce que
 * le glisser-déposer ne fait qu'au prix d'un code bien plus lourd.
 *
 * On n'enregistre QUE les entrées visibles aujourd'hui. Un module souscrit plus
 * tard se rangera à sa place par défaut, sans que personne ait rien à refaire.
 */
function OrdreDuMenu({ centre, entrees, onSaved }: {
  centre: Centre | null;
  entrees: { key: string; label: string }[];
  onSaved: () => void;
}) {
  const [ordre, setOrdre] = useState<string[]>(() => entrees.map(e => e.key));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Les entrées changent avec l'abonnement : on repart de ce qui est visible.
  useEffect(() => { setOrdre(entrees.map(e => e.key)); setSaved(false); },
    [entrees.map(e => e.key).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const libelle = (cle: string) => entrees.find(e => e.key === cle)?.label ?? cle;

  const deplacer = (i: number, sens: -1 | 1) => {
    const j = i + sens;
    if (j < 0 || j >= ordre.length) return;
    const copie = [...ordre];
    [copie[i], copie[j]] = [copie[j], copie[i]];
    setOrdre(copie); setSaved(false);
  };

  const enregistrer = async (valeur: string[] | null) => {
    if (!centre) return;
    setSaving(true); setErreur(null);
    const { data: written, error } = await supabase
      .from('centres').update({ ordre_menu: valeur }).eq('id', centre.id).select('id');
    setSaving(false);
    if (error || !written || written.length === 0) {
      console.error('Enregistrement de l’ordre du menu échoué :', error);
      setErreur(error?.message ?? 'L’ordre n’a pas pu être enregistré.');
      return;
    }
    setSaved(true);
    onSaved();
  };

  return (
    <div className="rounded-2xl p-5" style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
      <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--c-text)' }}>Ordre du menu</h2>
      <p className="text-xs mb-4" style={{ color: 'var(--c-muted)' }}>
        Rangez les espaces de la colonne de gauche dans l’ordre qui correspond à votre
        journée. Les écrans de chaque espace restent à leur place, dans ses onglets.
      </p>

      <ol className="space-y-1 mb-4">
        {ordre.map((cle, i) => (
          <li key={cle} className="flex items-center gap-2 rounded-lg px-3 py-2"
            style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border)' }}>
            <span className="text-xs tabular-nums w-6 flex-shrink-0" style={{ color: 'var(--c-dim)' }}>{i + 1}.</span>
            <span className="text-sm flex-1 truncate" style={{ color: 'var(--c-text)' }}>{libelle(cle)}</span>
            <button type="button" onClick={() => deplacer(i, -1)} disabled={i === 0}
              aria-label={`Monter ${libelle(cle)}`} title="Monter"
              className="p-1.5 rounded disabled:opacity-25"
              style={{ color: 'var(--c-muted)', minHeight: 32, minWidth: 32 }}>
              <ChevronUp className="w-4 h-4" aria-hidden />
            </button>
            <button type="button" onClick={() => deplacer(i, 1)} disabled={i === ordre.length - 1}
              aria-label={`Descendre ${libelle(cle)}`} title="Descendre"
              className="p-1.5 rounded disabled:opacity-25"
              style={{ color: 'var(--c-muted)', minHeight: 32, minWidth: 32 }}>
              <ChevronDown className="w-4 h-4" aria-hidden />
            </button>
          </li>
        ))}
      </ol>

      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" onClick={() => enregistrer(ordre)} disabled={saving}
          className="px-4 rounded-lg text-sm font-bold text-white disabled:opacity-50"
          style={{ background: '#F97316', minHeight: 40 }}>
          {saving ? 'Enregistrement…' : 'Enregistrer l’ordre'}
        </button>
        <button type="button" onClick={() => enregistrer(null)} disabled={saving}
          className="text-xs underline" style={{ color: 'var(--c-dim)', minHeight: 32 }}>
          revenir à l’ordre par défaut
        </button>
        {saved && <span className="text-xs font-semibold" style={{ color: 'var(--sev-conforme)' }}>Ordre enregistré.</span>}
        {erreur && <span role="alert" className="text-xs font-semibold" style={{ color: 'var(--sev-critique)' }}>{erreur}</span>}
      </div>
    </div>
  );
}

// ─── MonCentreSection ──────────────────────────────────────────────────────────

// QUATRE ONGLETS AU LIEU D'UNE LONGUE PAGE. Les huit blocs empilés faisaient
// près de quatre hauteurs d'écran, et mêlaient l'officiel (cachet, abonnement)
// au confort (ordre du menu). Rien n'est supprimé : chaque bloc a son onglet.
type OngletCentre = 'identite' | 'documents' | 'abonnement' | 'menu';
const ONGLETS_CENTRE: { key: OngletCentre; label: string }[] = [
  { key: 'identite', label: 'Identité' },
  { key: 'documents', label: 'Documents officiels' },
  { key: 'abonnement', label: 'Abonnement et modules' },
  { key: 'menu', label: 'Menu' },
];

function MonCentreSection({ centre, onSaved, menuSlot, onVoirModules }: {
  centre: Centre | null; onSaved: () => void;
  /** L'ordre du menu (et les réglages internes) : rendus dans l'onglet « Menu ». */
  menuSlot?: React.ReactNode;
  onVoirModules?: () => void;
}) {
  const [onglet, setOnglet] = useState<OngletCentre>('identite');
  const [form, setForm] = useState({
    nom: centre?.nom ?? '',
    ville: centre?.ville ?? '',
    email: centre?.email ?? '',
    telephone: centre?.telephone ?? '',
    numero_agrement_ffp: centre?.numero_agrement_ffp ?? '',
    tampon_nom_officiel: centre?.tampon_nom_officiel ?? '',
    nom_dt: centre?.nom_dt ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Signature DT upload
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [uploadedSignature, setUploadedSignature] = useState(false);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // Logo DZ upload
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadedLogo, setUploadedLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [dragOverLogo, setDragOverLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (centre) {
      setForm({
        nom: centre.nom,
        ville: centre.ville,
        email: centre.email ?? '',
        telephone: centre.telephone ?? '',
        numero_agrement_ffp: centre.numero_agrement_ffp ?? '',
        tampon_nom_officiel: centre.tampon_nom_officiel ?? '',
        nom_dt: centre.nom_dt ?? '',
      });
      if (centre.signature_dt_url) {
        setSignatureUrl(
          `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/parapass-docs/${centre.signature_dt_url}`
        );
      }
      if ((centre as unknown as Record<string,unknown>).logo_url) {
        const raw = (centre as unknown as Record<string,unknown>).logo_url as string;
        setLogoUrl(raw.startsWith('/') || raw.startsWith('http') ? raw : `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/centre-logos/${raw}`);
      }
    }
  }, [centre]);

  const handleSave = async () => {
    if (!centre?.id) return;
    setSaving(true);
    await supabase.from('centres').update(form).eq('id', centre.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    onSaved();
  };

  const handleSignatureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSignatureFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setSignaturePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleUploadSignature = async () => {
    if (!signatureFile || !centre?.id) return;
    setUploadingSignature(true);
    try {
      const path = `signatures/${centre.id}/dt.png`;
      const { error: uploadError } = await supabase.storage
        .from('parapass-docs')
        .upload(path, signatureFile, { upsert: true, contentType: signatureFile.type });
      if (uploadError) throw uploadError;

      await supabase.from('centres').update({ signature_dt_url: path }).eq('id', centre.id);
      setSignatureUrl(
        `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/parapass-docs/${path}`
      );
      setSignatureFile(null);
      setSignaturePreview(null);
      setUploadedSignature(true);
      setTimeout(() => setUploadedSignature(false), 3000);
      onSaved();
    } catch (err) {
      console.error('Signature upload error:', err);
    } finally {
      setUploadingSignature(false);
    }
  };

  const handleRemoveSignature = async () => {
    if (!centre?.id) return;
    await supabase.from('centres').update({ signature_dt_url: null }).eq('id', centre.id);
    setSignatureUrl(null);
    setSignatureFile(null);
    setSignaturePreview(null);
    onSaved();
  };

  const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
  const LOGO_MAX_SIZE = 2 * 1024 * 1024;

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    if (!LOGO_TYPES.includes(file.type)) {
      setLogoError('Format non supporté. Utilisez PNG, JPG, SVG ou WebP.');
      return;
    }
    if (file.size > LOGO_MAX_SIZE) {
      setLogoError('Fichier trop lourd. Maximum 2 Mo.');
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => handleLogoFile(e.target.files?.[0]);

  const handleLogoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverLogo(false);
    handleLogoFile(e.dataTransfer.files[0]);
  };

  const handleUploadLogo = async () => {
    if (!logoFile || !centre?.id) return;
    setUploadingLogo(true);
    setLogoError(null);
    try {
      const ext = logoFile.name.split('.').pop()?.toLowerCase() || 'png';
      const fileName = `logo-${centre.id}.${ext}`;
      const { error } = await supabase.storage.from('centre-logos').upload(fileName, logoFile, { upsert: true, contentType: logoFile.type });
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from('centre-logos').getPublicUrl(fileName);
      const bust = `${publicUrl}?t=${Date.now()}`;
      await supabase.from('centres').update({ logo_url: bust, logo_updated_at: new Date().toISOString() }).eq('id', centre.id);
      setLogoUrl(bust);
      setLogoFile(null);
      setLogoPreview(null);
      setUploadedLogo(true);
      setTimeout(() => setUploadedLogo(false), 4000);
      onSaved();
    } catch (err) {
      setLogoError(`Erreur lors de l'upload : ${err instanceof Error ? err.message : 'Erreur inconnue'}`);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDeleteLogo = async () => {
    if (!centre?.id) return;
    // « Supprimer » effaçait le lien et laissait le FICHIER dans le seau. Un
    // cachet officiel retiré doit l'être vraiment : on retire l'objet, dans
    // toutes les extensions possibles — l'écran accepte quatre formats et ne
    // sait pas lequel a servi.
    const { error: errStockage } = await supabase.storage.from('centre-logos').remove(
      ['png', 'jpg', 'jpeg', 'svg', 'webp'].map(e => `logo-${centre.id}.${e}`));
    if (errStockage) console.error('Suppression du fichier logo échouée :', errStockage);
    await supabase.from('centres').update({ logo_url: null }).eq('id', centre.id);
    setLogoUrl(null);
    setLogoFile(null);
    setLogoPreview(null);
    onSaved();
  };

  const field = (label: string, key: keyof typeof form, type = 'text') => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type={type}
        value={form[key]}
        onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#001A4D]/20"
      />
    </div>
  );

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Mon centre</h1>
      <SousOnglets tabs={ONGLETS_CENTRE} active={onglet} onChange={setOnglet} secondaire />

      {/* ── Identité visuelle ── */}
      {onglet === 'identite' && (<>
      <div className="rounded-2xl overflow-hidden shadow-sm border border-gray-100" style={{ background: 'linear-gradient(135deg, #001A4D 0%, #0f1a30 100%)' }}>
        <div className="px-6 pt-5 pb-4 border-b border-white/10">
          <h2 className="text-base font-semibold" style={{ color: 'var(--c-text)' }}>Identité visuelle du centre</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--c-dim)' }}>
            Votre logo apparaît comme cachet officiel sur le verso des carnets de vos parachutistes
          </p>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Left — preview */}
          <div className="flex flex-col items-center gap-3">
            <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: 'var(--c-dim)' }}>Aperçu cachet DZ</p>
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
              style={{ background: 'rgba(255,255,255,0.07)', border: '2px solid rgba(249,115,22,0.4)' }}
            >
              {(logoPreview || logoUrl) ? (
                <img
                  src={logoPreview ?? logoUrl ?? ''}
                  alt="Logo DZ"
                  className="w-full h-full object-contain p-2"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <span className="text-2xl font-black text-white/30">{centre?.nom?.substring(0, 2).toUpperCase() || 'DZ'}</span>
              )}
            </div>
            <p className="text-xs text-center max-w-[120px] leading-snug" style={{ color: 'var(--c-muted)' }}>{centre?.nom}</p>
            {logoUrl && !logoPreview && (
              <button
                onClick={handleDeleteLogo}
                className="text-xs text-red-400 hover:text-red-300 transition flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Supprimer le logo
              </button>
            )}
          </div>

          {/* Right — drop zone + instructions */}
          <div className="flex flex-col gap-3">
            <div
              className="rounded-xl p-4 flex flex-col items-center gap-2 cursor-pointer transition-all select-none"
              style={{
                border: `2px dashed ${dragOverLogo ? '#F97316' : 'rgba(255,255,255,0.15)'}`,
                background: dragOverLogo ? 'rgba(249,115,22,0.06)' : 'rgba(255,255,255,0.02)',
              }}
              onDragOver={(e) => { e.preventDefault(); setDragOverLogo(true); }}
              onDragLeave={() => setDragOverLogo(false)}
              onDrop={handleLogoDrop}
              onClick={() => logoInputRef.current?.click()}
            >
              <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'rgba(249,115,22,0.12)' }}>
                <Upload className="w-4 h-4" style={{ color: 'var(--accent-texte)' }} />
              </div>
              <p className="text-xs text-center font-medium" style={{ color: 'var(--c-text2)' }}>
                {uploadingLogo ? 'Upload en cours…' : 'Glisser-déposer ou cliquer'}
              </p>
              <p className="text-xs text-center" style={{ color: 'var(--c-dim)' }}>
                PNG, JPG, SVG, WebP · Max 2 Mo
              </p>
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              onChange={handleLogoChange}
            />

            {logoError && (
              <div className="flex items-start gap-1.5 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                {logoError}
              </div>
            )}

            {logoFile && !logoError && (
              <button
                onClick={handleUploadLogo}
                disabled={uploadingLogo}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition disabled:opacity-60"
                style={{ background: '#F97316' }}
              >
                {uploadingLogo ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Envoi en cours…</>
                ) : (
                  <><Upload className="w-4 h-4" /> Enregistrer le logo</>
                )}
              </button>
            )}

            {uploadedLogo && (
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2">
                <CheckCircle className="w-3.5 h-3.5" />
                Logo mis à jour — appliqué sur tous les carnets
              </div>
            )}

            <div className="rounded-lg px-3 py-2.5 text-xs leading-relaxed" style={{ background: 'rgba(255,255,255,0.04)', color: 'var(--c-dim)' }}>
              <p className="font-semibold mb-1" style={{ color: 'var(--c-muted)' }}>Conseils</p>
              <p>· Fond transparent (PNG) pour un rendu optimal</p>
              <p>· Logo carré ou circulaire idéalement</p>
              <p>· Appliqué immédiatement sur toutes les cartes</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Photo de fond ── */}
      {centre?.id && <PhotoFondCentre centreId={centre.id} fondUrl={centre.fond_url ?? null} onSaved={() => onSaved()} />}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Informations générales</h2>
        {field('Nom du centre', 'nom')}
        {field('Ville', 'ville')}
        {field('Email de contact', 'email', 'email')}
        {field('Téléphone', 'telephone', 'tel')}
        {field("N° agrément FFP", 'numero_agrement_ffp')}

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2">
            {saved && <span className="text-sm text-green-600 flex items-center gap-1"><CheckCircle className="w-4 h-4" /> Enregistré</span>}
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 bg-[#001A4D] text-white rounded-xl text-sm font-medium hover:bg-[#001A4D]/90 disabled:opacity-60 transition"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>

      </>)}

      {/* Cachet officiel */}
      {onglet === 'documents' && (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
        <div>
          <h2 className="font-semibold text-gray-900">Cachet officiel</h2>
          <p className="text-xs text-gray-500 mt-1">
            Le cachet apparaît au verso de la carte du licencié. Renseignez le nom officiel du centre et du Directeur Technique.
          </p>
        </div>

        {field("Nom officiel (pour le cachet)", 'tampon_nom_officiel')}
        {field("Nom du Directeur Technique", 'nom_dt')}

        <div className="flex items-center justify-between pt-1">
          <div />
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-[#001A4D] text-white rounded-xl text-sm font-medium hover:bg-[#001A4D]/90 disabled:opacity-60 transition"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer le cachet'}
          </button>
        </div>

        {/* Signature DT upload */}
        <div className="pt-3 border-t border-gray-100">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-sm font-medium text-gray-800">Signature numérique DT</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Importez une image PNG/JPG de votre signature (fond transparent recommandé).
                Elle remplacera le cachet SVG sur le verso.
              </p>
            </div>
            {signatureUrl && !signaturePreview && (
              <button
                onClick={handleRemoveSignature}
                className="text-xs text-red-500 hover:text-red-700 transition flex items-center gap-1 flex-shrink-0 ml-4"
              >
                <X className="w-3.5 h-3.5" /> Supprimer
              </button>
            )}
          </div>

          {/* Preview zone */}
          {(signaturePreview || signatureUrl) && (
            <div className="mb-4 p-3 bg-gray-900 rounded-xl flex items-center justify-center" style={{ minHeight: 88 }}>
              <img
                src={signaturePreview ?? signatureUrl ?? ''}
                alt="Aperçu signature"
                className="max-h-16 max-w-xs object-contain"
                style={{ filter: signaturePreview ? 'none' : 'invert(1) sepia(1) saturate(2) hue-rotate(190deg)', opacity: 0.9 }}
              />
            </div>
          )}

          <input
            ref={signatureInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleSignatureChange}
          />

          <div className="flex items-center gap-3">
            <button
              onClick={() => signatureInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition"
            >
              <Upload className="w-4 h-4" />
              {signatureUrl && !signaturePreview ? 'Changer la signature' : 'Choisir un fichier'}
            </button>

            {signatureFile && (
              <button
                onClick={handleUploadSignature}
                disabled={uploadingSignature}
                className="flex items-center gap-2 px-4 py-2 bg-[#001A4D] text-white rounded-xl text-sm font-medium hover:bg-[#001A4D]/90 disabled:opacity-60 transition"
              >
                {uploadingSignature ? (
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {uploadingSignature ? 'Envoi...' : 'Enregistrer'}
              </button>
            )}

            {uploadedSignature && (
              <span className="text-sm text-green-600 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Signature enregistrée
              </span>
            )}
          </div>
        </div>
      </div>
      )}

      {onglet === 'abonnement' && (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h2 className="font-semibold text-gray-900 mb-3">Plan</h2>
        <div className="flex items-center gap-3">
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${isPlanActif(centre) ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
            {planLabel(centre?.plan)}
          </span>
          {!isPlanActif(centre) && (
            <span className="text-sm text-gray-500">Passez en Centre Agréé pour accéder à toutes les fonctionnalités</span>
          )}
        </div>
        {!isPlanActif(centre) && (
          <button className="mt-4 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition">
            Passer en Centre Agréé
          </button>
        )}
        {onVoirModules && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="text-sm text-gray-500 mb-3">
              Avionnage, Pliage, Academy, Tandem, Finances : chaque module s'active à part.
            </p>
            <button onClick={onVoirModules}
              className="px-5 py-2.5 bg-[#001A4D] text-white rounded-xl text-sm font-medium hover:bg-[#001A4D]/90 transition">
              Voir les modules
            </button>
          </div>
        )}
      </div>
      )}

      {onglet === 'menu' && menuSlot}
    </div>
  );
}

// ─── LicencieDrawer ────────────────────────────────────────────────────────────

const MESSAGES_RAPIDES = [
  { label: 'Licence expire', text: 'Bonjour, votre licence expire bientôt. Pensez à la renouveler avant votre prochain saut.' },
  { label: 'Certificat médical', text: 'Bonjour, votre certificat médical est expiré ou arrive à échéance. Un certificat valide est obligatoire pour sauter.' },
  { label: 'Saut validé', text: 'Votre saut a été validé. Bon saut et à bientôt sur la DZ !' },
  { label: 'Stage PAC', text: 'Un stage PAC est disponible prochainement dans notre centre. Êtes-vous intéressé(e) ?' },
  { label: 'Bienvenue', text: "Bienvenue dans notre centre ! N'hésitez pas à nous contacter pour toute question." },
];

function ChatMessages({
  conversationId,
  currentUserId,
  otherName,
}: {
  conversationId: string | null;
  currentUserId: string;
  otherName: string;
}) {
  const { messages, loading } = useConversationMessages(conversationId, currentUserId);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [destinataireId, setDestinatataireId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!conversationId) return;
    supabase.from('conversations').select('participant_1_id, participant_2_id').eq('id', conversationId).maybeSingle().then(({ data }) => {
      if (!data) return;
      setDestinatataireId(data.participant_1_id === currentUserId ? data.participant_2_id : data.participant_1_id);
    });
  }, [conversationId, currentUserId]);

  const handleSend = async () => {
    if (!input.trim() || !destinataireId || !conversationId) return;
    setSending(true);
    try {
      await sendMessage(currentUserId, destinataireId, input.trim());
      setInput('');
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const fmt = (d: string) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="w-6 h-6 border-4 border-[#001A4D] border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 text-sm py-8">
            Commencez la conversation avec {otherName}
          </div>
        )}
        {messages.map((m: Message) => {
          const isMine = m.expediteur_id === currentUserId;
          return (
            <div key={m.id} className={`flex ${isMine ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 ${isMine ? 'bg-[#001A4D] text-white rounded-tl-sm' : 'bg-gray-100 text-gray-900 rounded-tr-sm'}`}>
                <p className="text-sm whitespace-pre-wrap break-words">{m.contenu}</p>
                <div className={`flex items-center gap-1 mt-1 ${isMine ? 'justify-start' : 'justify-end'}`}>
                  <span className={`text-xs ${isMine ? 'text-white/50' : 'text-gray-400'}`}>{fmt(m.created_at)}</span>
                  {!isMine && (
                    <span className={`text-xs ${m.lu ? 'text-blue-500' : 'text-gray-300'}`}>
                      {m.lu ? '✓✓' : '✓'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Quick messages */}
      <div className="px-4 py-2 border-t border-gray-100 flex gap-1.5 overflow-x-auto">
        {MESSAGES_RAPIDES.map(mr => (
          <button
            key={mr.label}
            onClick={() => setInput(mr.text)}
            className="flex-shrink-0 text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-full px-3 py-1 transition"
          >
            {mr.label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-gray-100 flex items-end gap-2">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Écrire un message... (Entrée pour envoyer)"
          rows={2}
          maxLength={2000}
          className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#001A4D]/20 resize-none"
        />
        <button
          onClick={handleSend}
          disabled={sending || !input.trim()}
          className="p-2.5 bg-[#001A4D] text-white rounded-xl hover:bg-[#001A4D]/90 disabled:opacity-50 transition flex-shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function LicencieDrawer({
  licencie, centreId, onClose, initialTab,
}: {
  licencie: LicencieSummary | null;
  centreId: string;
  onClose: () => void;
  initialTab?: 'carte' | 'sauts' | 'messages' | 'actions';
}) {
  const { profile: currentProfile } = useAuth();
  const [tab, setTab] = useState<'carte' | 'sauts' | 'messages' | 'actions'>(initialTab ?? 'carte');
  const [sauts, setSauts] = useState<SautSummary[]>([]);
  const [loadingSauts, setLoadingSauts] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [confirmRetrait, setConfirmRetrait] = useState(false);
  const [showAddSaut, setShowAddSaut] = useState(false);
  const [erreurValidation, setErreurValidation] = useState<string | null>(null);

  // Le contrôle documentaire manuel a été retiré : Feu Vert établit la même
  // chose sur 14 règles, cite le texte fédéral, et le consigne dans un
  // journal chaîné. La table controle_documents (3 lignes, dernière le
  // 23/07/2026) est conservée — c'est un historique, on ne réécrit pas le passé.

  // Conformité globale du licencié (licence + médical + matériel)
  const { rules: drawerRules } = useComplianceRules();
  const [drawerConformite, setDrawerConformite] = useState<ComplianceStatus | null>(null);
  useEffect(() => {
    if (!licencie) { setDrawerConformite(null); return; }
    supabase.rpc('get_conformite_licencies', { p_centre_id: centreId }).then(({ data, error }) => {
      if (error) { console.error('Chargement conformité fiche échoué :', error); return; }
      const row = ((data ?? []) as Array<{ parachutiste_id: string; licence_expiration: string | null; certificat_expiration: string | null; materiel_echeance: string | null }>)
        .find(r => r.parachutiste_id === licencie.id);
      if (!row) { setDrawerConformite('inconnu'); return; }
      // Entête de fiche = même source que le badge/filtre : statut LICENCE seul.
      setDrawerConformite(licenceStatus(
        { statut: 'actif', date_expiration: row.licence_expiration },
        drawerRules
      ));
    });
  }, [licencie, centreId, drawerRules]);

  useEffect(() => {
    setTab(initialTab ?? 'carte');
  }, [initialTab, licencie?.id]);

  useEffect(() => {
    if (!licencie) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [licencie, onClose]);

  useEffect(() => {
    if (!licencie || tab !== 'sauts') return;
    setLoadingSauts(true);
    supabase
      .from('sauts')
      .select('id, parachutiste_id, date_saut, lieu, hauteur_m, categorie, statut, centre_id, is_tunnel')
      .eq('parachutiste_id', licencie.id)
      .order('date_saut', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        setSauts(data ?? []);
        setLoadingSauts(false);
      });
  }, [licencie, tab]);

  // Load or create conversation when switching to messages tab
  useEffect(() => {
    if (!licencie || tab !== 'messages' || !currentProfile) return;
    getOrCreateConversation(currentProfile.id, licencie.id).then(conv => {
      setConversationId(conv.id);
    });
  }, [licencie, tab, currentProfile]);


  /**
   * LA LISTE MONTRE TOUT LE CARNET, LA VALIDATION N'EN COUVRE QU'UNE PART.
   * Ce bouton signait tous les sauts en attente du licencié, y compris ceux
   * faits sur une autre DZ — et il marquait la liste « validée » sans jamais
   * lire les erreurs, si bien qu'un échec passait pour un succès. La base les
   * refuse désormais ; l'écran ne les propose plus, et dit ce qu'il a fait.
   */
  const sautsValidablesIci = sauts.filter(
    s => s.statut === 'en_attente' && s.centre_id === centreId);

  const handleBatchValider = async () => {
    if (!licencie || sautsValidablesIci.length === 0) return;
    const validateur = currentProfile ? `${currentProfile.prenom} ${currentProfile.nom}` : 'Admin Centre';
    setErreurValidation(null);
    const faits: string[] = [];
    let echecs = 0;
    for (const s of sautsValidablesIci) {
      const { error } = await supabase.from('sauts').update({
        statut: 'valide',
        valide_le: new Date().toISOString(),
        valide_par: validateur,
      }).eq('id', s.id);
      if (error) { echecs++; continue; }
      faits.push(s.id);
    }
    setSauts(prev => prev.map(s => faits.includes(s.id) ? { ...s, statut: 'valide' as const } : s));
    if (echecs > 0) {
      setErreurValidation(`${echecs} saut(s) n'ont pas pu être validés — ils n'ont pas eu lieu dans ce centre.`);
    }
  };

  const handleRetirerDuCentre = async () => {
    if (!licencie) return;
    await supabase
      .from('licencies_centres')
      .update({ statut: 'inactif' })
      .eq('centre_id', centreId)
      .eq('parachutiste_id', licencie.id);
    onClose();
  };

  // handleControlerDocuments retiré avec le contrôle documentaire manuel.

  const handleGeneratePDF = async () => {
    if (!licencie) return;
    const { data: profileData } = await supabase.from('profiles').select('*').eq('id', licencie.id).maybeSingle();
    if (!profileData) return;
    const { data: sautsAll } = await supabase.from('sauts').select('*').eq('parachutiste_id', licencie.id).eq('statut', 'valide');
    const { data: licences } = await supabase.from('licences').select('*').eq('parachutiste_id', licencie.id);
    const { data: brevetsAll } = await supabase.from('brevets').select('*').eq('parachutiste_id', licencie.id);
    const { data: certs } = await supabase.from('certificats_medicaux').select('*').eq('parachutiste_id', licencie.id);
    const { data: quals } = await supabase.from('qualifications').select('*').eq('parachutiste_id', licencie.id);
    generatePDF({
      profile: profileData,
      sauts: sautsAll ?? [],
      licences: licences ?? [],
      brevets: brevetsAll ?? [],
      certificats: certs ?? [],
      qualifications: quals ?? [],
    });
  };

  if (!licencie) return null;

  const tabs = [
    { key: 'carte', label: 'Carte' },
    { key: 'sauts', label: 'Sauts' },
    { key: 'messages', label: 'Messages' },
    { key: 'actions', label: 'Actions' },
  ] as const;

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      {/* CE TIROIR EST UNE ÎLE CLAIRE DANS UNE APPLICATION EN THÈME SOMBRE.
          Son fond est `bg-white` en dur, mais les jetons (--c-text, --c-muted,
          --c-surface…) gardent les valeurs du thème courant : tout composant
          qui les utilise s'y affiche en BLANC SUR BLANC. Mesuré sur cette
          fiche : 66 textes sous le seuil de lisibilité.
          On ne repeint pas chaque composant un par un — on déclare le thème
          RÉELLEMENT en vigueur ici. Les jetons se résolvent alors en valeurs
          claires, et tout ce qui les respecte devient correct d'un coup, y
          compris ce qu'on ajoutera demain. */}
      <div data-theme="light"
        className="fixed right-0 top-0 h-full w-full max-w-[480px] bg-white z-50 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <AvatarCircle url={licencie.photo_profil_url} nom={licencie.nom} prenom={licencie.prenom} size="md" />
            <div>
              <p className="font-semibold text-gray-900 flex items-center gap-2">
                {licencie.prenom} {licencie.nom}
                {drawerConformite && drawerConformite !== 'ok' && (
                  <ComplianceBadge status={drawerConformite} />
                )}
              </p>
              <p className="text-xs text-gray-500">{licencie.numero_licence}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 py-3 border-b border-gray-100 bg-gray-50">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${tab === t.key ? 'bg-[#001A4D] text-white' : 'text-gray-500 hover:bg-gray-200'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className={`flex-1 min-h-0 ${tab === 'messages' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto p-6 space-y-4'}`} key={`${licencie?.id}-${tab}`}>
          {tab === 'carte' && licencie && currentProfile && (
            <>
              <PasseportCardView
                userId={licencie.id}
                centreId={centreId}
                adminId={currentProfile.id}
              />
              {/* LA LISTE ANNONÇAIT « Dossier incomplet · 1 » ET LA FICHE SE
                  TAISAIT. Une anomalie qu'on ne sait pas résoudre n'est qu'un
                  reproche : chaque ligne dit désormais ce qui est constaté, ce
                  qu'il faut faire, et le texte qui la fonde. */}
              <ConformiteDossier parachutisteId={licencie.id} centreId={centreId} />
            </>
          )}

          {tab === 'sauts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-700">10 derniers sauts</p>
                <div className="flex items-center gap-2">
                  {sautsValidablesIci.length > 0 && (
                    <button
                      onClick={handleBatchValider}
                      title="Seuls les sauts faits dans ce centre peuvent être validés ici : valider, c’est signer."
                      className="px-3 py-1.5 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg text-xs flex items-center gap-1 transition"
                    >
                      <CheckCircle className="w-3 h-3" /> Valider {sautsValidablesIci.length} saut{sautsValidablesIci.length > 1 ? 's' : ''}
                    </button>
                  )}
                  <button
                    onClick={() => setShowAddSaut(true)}
                    className="px-3 py-1.5 bg-[#001A4D] text-white hover:bg-[#001A4D]/90 rounded-lg text-xs flex items-center gap-1 transition"
                  >
                    <Plus className="w-3 h-3" /> Ajouter un saut
                  </button>
                </div>
              </div>
              {erreurValidation && (
                <p role="alert" className="text-xs text-red-600">{erreurValidation}</p>
              )}
              {sauts.some(s => s.statut === 'en_attente' && s.centre_id !== centreId) && (
                <p className="text-xs text-gray-500">
                  Certains sauts en attente ont eu lieu sur une autre DZ : c’est
                  elle qui les atteste. Valider, ici, c’est signer — ce centre
                  ne peut certifier que ce qu’il a vu.
                </p>
              )}
              {loadingSauts ? (
                <LoaderParaPass taille={56} message={null} />
              ) : sauts.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">Aucun saut enregistré</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {sauts.map(s => (
                    <div key={s.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{fr(s.date_saut)}</p>
                        <p className="text-xs text-gray-500">{s.lieu} — {s.hauteur_m}m — {s.categorie}</p>
                      </div>
                      {s.statut === 'valide' && <span className="text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5">Validé</span>}
                      {s.statut === 'en_attente' && <span className="text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5">En attente</span>}
                      {s.statut === 'refuse' && <span className="text-xs bg-red-100 text-red-600 rounded-full px-2 py-0.5">Refusé</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'messages' && currentProfile && (
            <ChatMessages
              conversationId={conversationId}
              currentUserId={currentProfile.id}
              otherName={`${licencie.prenom} ${licencie.nom}`}
            />
          )}

          {tab === 'actions' && (
            <div className="space-y-5">

              {/* Le bloc « Contrôle documentaire » vivait ici : une case à
                  cocher pour attester d'avoir vu des papiers. Retiré — Feu
                  Vert le fait sur 14 règles, cite le texte fédéral et le
                  consigne dans un journal chaîné. Le verdict du jour est dans
                  l'onglet Carte, au récapitulatif des validités. */}

              {/* Messagerie rapide */}
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-900 flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Messagerie</p>
                  <p className="text-xs text-blue-600 mt-0.5">Échangez des messages avec {licencie.prenom}</p>
                </div>
                <button
                  onClick={() => setTab('messages')}
                  className="px-3 py-1.5 bg-[#001A4D] text-white rounded-xl text-xs hover:bg-[#001A4D]/90 transition flex items-center gap-1"
                >
                  <Send className="w-3 h-3" /> Ouvrir
                </button>
              </div>

              {/* PDF */}
              <div className="border-t border-gray-100 pt-4">
                <button
                  onClick={handleGeneratePDF}
                  className="w-full flex items-center gap-3 px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-xl text-sm text-gray-700 transition"
                >
                  <Download className="w-4 h-4 text-gray-500" />
                  Générer le carnet PDF
                </button>
              </div>

              {/* Retirer du centre */}
              <div className="border-t border-gray-100 pt-4">
                {!confirmRetrait ? (
                  <button
                    onClick={() => setConfirmRetrait(true)}
                    className="w-full flex items-center gap-3 px-4 py-3 bg-red-50 hover:bg-red-100 rounded-xl text-sm text-red-600 transition"
                  >
                    <UserX className="w-4 h-4" />
                    Retirer du centre
                  </button>
                ) : (
                  <div className="bg-red-50 rounded-xl p-4 space-y-3">
                    <p className="text-sm text-red-700 font-medium">Confirmer le retrait de {licencie.prenom} {licencie.nom} ?</p>
                    <div className="flex gap-2">
                      <button onClick={handleRetirerDuCentre} className="flex-1 py-2 bg-red-600 text-white rounded-xl text-sm hover:bg-red-700 transition">Confirmer</button>
                      <button onClick={() => setConfirmRetrait(false)} className="flex-1 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl text-sm hover:bg-gray-50 transition">Annuler</button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      {showAddSaut && licencie && (
        <AddSautModal
          open={showAddSaut}
          onClose={() => setShowAddSaut(false)}
          targetParachutisteId={licencie.id}
          onAdded={(saut) => {
            setShowAddSaut(false);
            setSauts(prev => [{ ...saut, parachutiste_nom: licencie.nom, parachutiste_prenom: licencie.prenom } as SautSummary, ...prev.slice(0, 9)]);
          }}
        />
      )}
    </>
  );
}

// ─── MessagesSection ───────────────────────────────────────────────────────────

function MessagesSection({ currentUserId }: { currentUserId: string }) {
  const { conversations, loading } = useConversations(currentUserId);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const selectedConv = conversations.find(c => c.id === selectedConvId) ?? null;

  if (loading) return <LoaderParaPass taille={72} message={null} />;

  return (
    <div className="h-[calc(100vh-120px)] flex gap-0 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      {/* Conversation list */}
      <div className={`w-full md:w-72 border-r border-gray-100 flex flex-col ${selectedConvId ? 'hidden md:flex' : 'flex'}`}>
        <div className="px-4 py-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-900 flex items-center gap-2"><MessageSquare className="w-5 h-5" /> Messages</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="text-center text-gray-500 text-sm p-8">Aucune conversation</div>
          ) : conversations.map(conv => {
            const isActive = conv.id === selectedConvId;
            return (
              <button
                key={conv.id}
                onClick={() => setSelectedConvId(conv.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition text-left ${isActive ? 'bg-blue-50' : ''}`}
              >
                <div className="w-9 h-9 rounded-full text-white flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: conv.avatarCouleur }}>
                  {conv.avatarInitiales}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900 truncate">{conv.nomAffiche}</p>
                    {(conv.non_lus ?? 0) > 0 && (
                      <span className="text-xs bg-red-500 text-white rounded-full px-1.5 py-0.5 ml-1 flex-shrink-0">{conv.non_lus}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{conv.dernier_message || 'Nouvelle conversation'}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat area */}
      <div className={`flex-1 flex flex-col ${!selectedConvId ? 'hidden md:flex' : 'flex'}`}>
        {!selectedConvId ? (
          <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
            Sélectionnez une conversation
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
              <button onClick={() => setSelectedConvId(null)} className="md:hidden p-1.5 hover:bg-gray-100 rounded-lg">
                <ChevronRight className="w-4 h-4 rotate-180 text-gray-500" />
              </button>
              <div className="w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold"
                style={{ background: selectedConv?.avatarCouleur || '#001A4D' }}>
                {selectedConv?.avatarInitiales || '?'}
              </div>
              <p className="font-medium text-gray-900 text-sm">
                {selectedConv?.nomAffiche || '—'}
              </p>
            </div>
            <ChatMessages
              conversationId={selectedConvId}
              currentUserId={currentUserId}
              otherName={selectedConv?.nomAffiche || ''}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ─── CentreDashboardPage ───────────────────────────────────────────────────────

export function CentreDashboardPage() {
  const { profile, signOut, loading: authLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [centre, setCentre] = useState<Centre | null>(null);
  const [centreId, setCentreId] = useState<string | undefined>(undefined);
  const [stats, setStats] = useState<DashStats>({ totalLicencies: 0, demandesAttente: 0, sautsAujourdhui: 0, alertes: 0 });
  // ── Navigation pilotée par l'URL (P1) ──────────────────────────────────────
  // activeSection n'est plus un état local : c'est une LECTURE de l'URL. Chaque
  // écran devient donc adressable, le retour navigateur fonctionne, et deux
  // onglets peuvent afficher deux écrans différents.
  const { section: segmentUrl, sousOnglet: segmentSousOnglet } = useParams();
  const [searchParams] = useSearchParams();
  const activeSection = sectionDepuisUrl(segmentUrl);
  const modeKiosque = searchParams.get('kiosque') === '1';

  // Les trois « modes » du tableau de bord (Journée, Avionnage, Gestion)
  // faisaient double emploi avec le menu. Chacun a désormais son adresse :
  // Aujourd'hui, l'espace Avionnage, et « Suivi du centre » dans Gestion.
  // Un ancien favori en `?mode=…` est reconduit au bon endroit plus bas.
  const modeUrl = searchParams.get('mode');
  // Personnes en file d'avionnage (tuile « En file » du cockpit). Lu
  // depuis file_avionnage — la même autorité que l'écran, pas un calcul à part.
  const [enAttenteAvionnage, setEnAttenteAvionnage] = useState(0);
  useEffect(() => {
    if (!centreId) return;
    const lire = () => supabase.from('file_avionnage')
      .select('id', { count: 'exact', head: true })
      .eq('centre_id', centreId).eq('statut', 'attente')
      .eq('date_jour', ymdLocal(new Date()))
      .then(({ count }) => setEnAttenteAvionnage(count ?? 0));
    lire();
    const canal = supabase.channel(`pastille-avionnage-${centreId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'file_avionnage', filter: `centre_id=eq.${centreId}` }, lire)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, [centreId]);

  // Les enfants continuent d'appeler onNavigate('validations') : on traduit ici.
  const setActiveSection = useCallback((s: string, sousOnglet?: string) => {
    navigate(urlDeSection(s, sousOnglet));
  }, [navigate]);

  // Sous-onglets : Messages = la communication, Mon équipe = les gens et leur encadrement
  // Ils sont lus dans l'URL (/centre/equipe/encadrement) et donc conservés au rechargement.
  const messagesTab = (sousOngletValide('messages', segmentSousOnglet) ?? 'conversations') as 'conversations' | 'relances';
  const equipeTab = (sousOngletValide('equipe', segmentSousOnglet) ?? 'equipe') as 'encadrement' | 'equipe';
  const academyTab = (sousOngletValide('academy', segmentSousOnglet) ?? 'pac') as 'quiz' | 'pac' | 'brevets' | 'questions' | 'documents';
  const setMessagesTab = useCallback((t: string) => navigate(urlDeSection('messages', t)), [navigate]);
  const setAcademyTab = useCallback((t: string) => navigate(urlDeSection('academy', t)), [navigate]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  /**
   * Barre latérale repliée : icônes seules. Le choix SURVIT au rechargement —
   * un réglage d'affichage qu'il faut refaire chaque matin n'est pas un
   * réglage. Il ne vaut que pour le poste, d'où le localStorage.
   */
  //
  // SOUS 1 280 PX, LE MENU SE REPLIE DE LUI-MÊME. Déployé, il prend 220 px :
  // sur un portable de 1 280 px ou une tablette en paysage, c'est un sixième de
  // l'écran pour des libellés qu'on connaît par cœur, et les noms des tableaux
  // se tronquaient. Le choix explicite du bouton l'emporte toujours : qui
  // déploie le menu sur son 1 100 px le retrouve déployé.
  // (Nouvelle clé : l'ancienne valait « deployee » pour quiconque avait cliqué
  // une fois, ce qui aurait empêché tout repli automatique.)
  const [choixNav, setChoixNav] = useState<'auto' | 'repliee' | 'deployee'>(() => {
    try {
      const v = localStorage.getItem('parapass.centre.nav2');
      return v === 'repliee' || v === 'deployee' ? v : 'auto';
    } catch { return 'auto'; }
  });
  const [etroit, setEtroit] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1280);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)');
    const maj = () => setEtroit(mq.matches);
    maj();
    mq.addEventListener('change', maj);
    return () => mq.removeEventListener('change', maj);
  }, []);
  const navRepliee = choixNav === 'repliee' || (choixNav === 'auto' && etroit);
  const basculerNav = () => {
    const suivant = navRepliee ? 'deployee' : 'repliee';
    try { localStorage.setItem('parapass.centre.nav2', suivant); } catch { /* mode privé */ }
    setChoixNav(suivant);
  };
  const [loading, setLoading] = useState(true);
  const [notifCount, setNotifCount] = useState(0);
  // « Ce qui attend une décision » : adhésions, attestations de carnet, sauts.
  // Une seule source (`compteurs_a_traiter`), sinon la pastille du menu et
  // l'écran finissent par annoncer deux nombres différents.
  const [aTraiter, setATraiter] = useState({ adhesions: 0, carnets: 0, sauts: 0, brevets: 0, questions: 0, presents: 0 });
  const carnetsEnAttente = aTraiter.carnets;
  const [activeModules, setActiveModules] = useState<Set<string>>(new Set());
  // ── Avionnage : module optionnel, facturé à part ───────────────────────────
  // Tant qu'il n'est pas souscrit, le troisième mode n'existe pas — et une URL
  // ?mode=avionnage tapée à la main ne le fait pas apparaître non plus.
  // Le module est le DROIT D'USAGE ; centres.avionnage_actif reste
  // l'interrupteur du jour. Deux questions distinctes, deux réglages : un seul
  // drapeau pour les deux nous avait déjà coûté un bouton qui ne partait pas.
  const avionnageDisponible = activeModules.has('avionnage');
  const mode: ModeEcran = activeSection === 'suivi' ? 'gestion' : 'journee';
  useEffect(() => {
    if (activeSection !== 'dashboard' || !modeUrl) return;
    if (modeUrl === 'gestion') navigate(urlDeSection('suivi'), { replace: true });
    else if (modeUrl === 'avionnage' && avionnageDisponible) navigate(urlDeSection('rotations'), { replace: true });
  }, [activeSection, modeUrl, avionnageDisponible, navigate]);
  const { espace, local: espaceLocal, enregistrer: enregistrerEspace } = useMonEspace(profile, centre?.is_demo === true);
  const couleurAccent = ACCENTS[espace.accent].couleur;
  const [drawerLicencie, setDrawerLicencie] = useState<LicencieSummary | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'carte' | 'sauts' | 'messages' | 'actions'>('carte');
  // Le tiroir d'une fiche licencié a sa propre URL (/centre/licencies/<id>) :
  // il se ferme donc par le bouton retour du navigateur.
  const idLicencieUrl = estIdentifiant(segmentSousOnglet) ? segmentSousOnglet : undefined;

  // L'URL fait autorité sur le tiroir : ouverture par lien direct (partage,
  // favori) et fermeture par le bouton retour du navigateur.
  useEffect(() => {
    if (!idLicencieUrl) { setDrawerLicencie(null); return; }
    let annule = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, nom, prenom, email, numero_licence, photo_profil_url, role')
        .eq('id', idLicencieUrl).maybeSingle();
      if (error) {
        console.error('Fiche licencié — chargement échoué :', {
          code: error.code, message: error.message, details: error.details, hint: error.hint,
        });
        return;
      }
      if (!data || annule) return;
      const { data: aff } = await supabase
        .from('licencies_centres').select('statut, date_adhesion')
        .eq('parachutiste_id', idLicencieUrl).eq('centre_id', centreId ?? '').maybeSingle();
      if (annule) return;
      setDrawerLicencie({
        id: data.id, nom: data.nom, prenom: data.prenom, email: data.email,
        numero_licence: data.numero_licence, photo_profil_url: data.photo_profil_url,
        role: data.role,
        statut_adhesion: (aff?.statut ?? 'actif') as 'en_attente' | 'actif' | 'inactif',
        date_adhesion: aff?.date_adhesion ?? null,
      });
    })();
    return () => { annule = true; };
    // drawerLicencie volontairement absent : il est PILOTÉ par cet effet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idLicencieUrl, centreId]);

  // Titre de l'onglet du navigateur, par écran (favoris et historique lisibles).
  useEffect(() => {
    const libelle = activeSection === 'dashboard'
      ? "Aujourd'hui" : (LIBELLE_SECTION[activeSection] ?? 'Centre');
    document.title = centre?.nom ? `${libelle} — ${centre.nom} · ParaPass` : `${libelle} — ParaPass`;
  }, [activeSection, centre?.nom]);
  const { totalUnread: msgUnread } = useConversations(profile?.id);

  useEffect(() => {
    if (!authLoading && (!profile || (profile.role !== 'admin' && profile.role !== 'moniteur'))) {
      // Allow if role is admin_centre via profile role field; fall through to data check
    }
  }, [authLoading, profile, navigate]);

  const fetchCentreData = useCallback(async () => {
    if (!profile) return;

    // Try via admin_centres join first, fallback to admin_centre_id on profile
    let resolvedCentreId: string | null = null;
    let centreData: Centre | null = null;

    // Step 1: get centre_id from admin_centres (no join to avoid RLS issues)
    const { data: adminData } = await supabase
      .from('admin_centres')
      .select('centre_id, role')
      .eq('profile_id', profile.id)
      .maybeSingle();

    resolvedCentreId = adminData?.centre_id ?? profile.admin_centre_id ?? null;

    // Step 2: load centre directly
    if (resolvedCentreId) {
      const { data: directCentre } = await supabase
        .from('centres')
        .select('*')
        .eq('id', resolvedCentreId)
        .maybeSingle();
      if (directCentre) centreData = directCentre as Centre;
    }

    if (centreData && resolvedCentreId) {
      setCentre(centreData);
      setCentreId(resolvedCentreId);

      // Les profils de démonstration sont EXCLUS des compteurs (P11.1) : sinon
      // ils gonflent les chiffres du tableau de bord d'un centre de production.
      // !inner force la jointure, ce qui rend le filtre est_demo effectif.
      const { count: licCount } = await supabase
        .from('licencies_centres')
        .select('*, profiles!parachutiste_id!inner(est_demo)', { count: 'exact', head: true })
        .eq('centre_id', resolvedCentreId)
        .eq('statut', 'actif')
        .eq('profiles.est_demo', false);

      const { count: pendingCount } = await supabase
        .from('licencies_centres')
        .select('*, profiles!parachutiste_id!inner(est_demo)', { count: 'exact', head: true })
        .eq('centre_id', resolvedCentreId)
        .eq('statut', 'en_attente')
        .eq('profiles.est_demo', false);

      const today = new Date().toISOString().split('T')[0];
      // Use RPC to avoid long in() list that causes 503 on HEAD requests
      const { data: sautsTodayData } = await supabase.rpc('get_sauts_today', {
        p_centre_id: resolvedCentreId,
        p_today: today,
      });
      const sautsToday = (sautsTodayData as number) ?? 0;

      setStats({
        totalLicencies: licCount ?? 0,
        demandesAttente: pendingCount ?? 0,
        sautsAujourdhui: sautsToday,
        alertes: 0,
      });

      // Active modules — règle unique du catalogue (ligne explicite, sinon défaut)
      const { data: modulesData, error: modulesError } = await supabase
        .from('centre_modules')
        .select('module_id, active')
        .eq('centre_id', resolvedCentreId);
      if (modulesError) console.error('Chargement centre_modules échoué :', modulesError);
      setActiveModules(computeActiveModules(modulesData ?? []));

      await chargerCompteurs(resolvedCentreId);
    }
    setLoading(false);
  }, [profile]);

  const centreIdRef = useRef<string | undefined>(undefined);
  const chargerCompteursRef = useRef<((id: string) => void) | null>(null);

  // Ce rappel est passé en PROP à un écran qui le met dans les dépendances de
  // son `useCallback` de chargement. Une lambda recréée à chaque rendu y
  // provoquait une boucle infinie : chargement → état → rendu → nouvelle
  // identité → chargement. C'est ce qui faisait clignoter les valeurs et
  // tourner le spinner sans fin sur l'onglet Attestations.
  const recompterApresValidation = useCallback(() => {
    if (centreIdRef.current) chargerCompteursRef.current?.(centreIdRef.current);
  }, []);

  // Les compteurs se rechargent SEULS. Ils ne se mettaient à jour qu'au
  // chargement de la page : une demande arrivée pendant que la DZ travaillait
  // ne se voyait qu'au prochain rafraîchissement — c'est-à-dire jamais, un
  // jour d'activité. Le temps réel est déjà le motif de la maison
  // (encadrement, sauts en attente) ; on l'applique aux trois guichets.
  const chargerCompteurs = useCallback(async (id: string) => {
    const { data, error } = await supabase.rpc('compteurs_a_traiter', { p_centre_id: id });
    if (error) { console.error('Comptage des dossiers à traiter échoué :', error); return; }
    const r = (data ?? {}) as {
      adhesions?: number; carnets?: number; sauts?: number; brevets?: number;
      questions?: number; presents?: number;
    };
    setATraiter({ adhesions: r.adhesions ?? 0, carnets: r.carnets ?? 0, sauts: r.sauts ?? 0,
                  brevets: r.brevets ?? 0, questions: r.questions ?? 0, presents: r.presents ?? 0 });
  }, []);

  useEffect(() => {
    centreIdRef.current = centreId;
    chargerCompteursRef.current = chargerCompteurs;
  }, [centreId, chargerCompteurs]);

  useEffect(() => {
    if (!centreId) return;
    const recharger = () => { chargerCompteurs(centreId); };
    const canal = supabase
      .channel(`a-traiter-${centreId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'licencies_centres', filter: `centre_id=eq.${centreId}` },
        recharger)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'sauts', filter: `centre_id=eq.${centreId}` },
        recharger)
      // Sans filtre de centre : une épreuve déclarée prête porte le centre_id
      // figé au clic, qui n'est pas forcément celui-ci — la progression suit le
      // parachutiste, pas la DZ. Le comptage, lui, refiltre correctement.
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'progression_epreuves' },
        recharger)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'dz_presences', filter: `dz_id=eq.${centreId}` },
        recharger)
      .subscribe();
    // Filet : si le temps réel n'est pas disponible (réseau du hangar, onglet
    // réveillé), on ne reste pas bloqué sur un compte périmé.
    const battement = window.setInterval(recharger, 120000);
    return () => { supabase.removeChannel(canal); window.clearInterval(battement); };
  }, [centreId, chargerCompteurs]);

  useEffect(() => {
    if (!authLoading) fetchCentreData();
  }, [authLoading, fetchCentreData]);

  // Notifications count
  useEffect(() => {
    if (!profile) return;
    supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', profile.id)
      .eq('lue', false)
      .then(({ count }) => setNotifCount(count ?? 0));
  }, [profile]);

  const isActivePlan = isPlanActif(centre);

  // ── Le menu : cinq espaces, plus « À traiter » ────────────────────────────
  // Chaque compteur est rattaché à l'ONGLET où la décision se prend ; la
  // pastille d'un espace n'est que la somme de ses onglets, et « À traiter »
  // les additionne tous. Un seul calcul, donc un seul nombre partout.
  const compteParOnglet: Record<string, number> = {
    demandes: aTraiter.adhesions,
    validations: aTraiter.carnets,
    sauts: aTraiter.sauts,
    academy: activeModules.has('academy') ? aTraiter.brevets + aTraiter.questions : 0,
    messages: msgUnread,
  };
  const totalATraiter = Object.values(compteParOnglet).reduce((n, v) => n + v, 0);
  compteParOnglet.atraiter = 0;
  const ICONE_ESPACE: Record<string, typeof Home> = {
    'esp-traiter': ClipboardList, 'esp-jour': Home, 'esp-avionnage': Plane,
    'esp-personnes': Users, 'esp-materiel': Wrench, 'esp-gestion': Settings,
  };
  const navItemsBruts = ESPACES
    .map(espace => ({ espace, onglets: ongletsVisibles(espace, activeModules) }))
    .filter(e => e.onglets.length > 0)
    .map(({ espace, onglets }) => ({
      key: espace.id,
      label: espace.label,
      icon: ICONE_ESPACE[espace.id] ?? Home,
      onglets,
      // « À traiter » porte le total ; les autres espaces n'affichent rien,
      // sinon le même dossier serait compté deux fois dans la colonne.
      badge: espace.id === 'esp-traiter' ? totalATraiter : 0,
    }));

  // L'ordre du centre s'applique ICI, sur la liste déjà filtrée par les modules
  // souscrits : un espace vide n'a pas de place à tenir.
  const navItems = ordonnerMenu(navItemsBruts, centre?.ordre_menu);
  const espaceActif = espaceDeSection(activeSection);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#001A4D' }}>
        <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!profile) {
    navigate('/');
    return null;
  }

  // No centre found yet
  if (!centre) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#001A4D' }}>
        <div className="rounded-2xl p-10 max-w-md text-center space-y-4" style={{ background: 'var(--c-surface)', border: '1px solid var(--c-border-f)' }}>
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto" style={{ background: 'rgba(245,158,11,0.15)' }}>
            <Clock className="w-8 h-8" style={{ color: 'var(--sev-vigilance)' }} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--c-text)' }}>Centre en cours de validation</h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--c-dim)' }}>
            Votre centre est en cours de validation. Nous vérifions votre agrément sous 24-48h.
            Vous recevrez une notification dès que votre centre sera approuvé.
          </p>
          <button
            onClick={signOut}
            className="px-5 py-2.5 rounded-xl text-sm transition"
            style={{ background: 'var(--c-border)', color: 'var(--c-dim)' }}
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  const SidebarContent = ({ compact = false }: { compact?: boolean }) => (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Centre info */}
      <div className={compact ? 'px-2 py-4' : 'px-4 py-5'} style={{ borderBottom: '1px solid var(--c-border)' }}>
        <div className="flex items-center gap-3">
          {centre.logo_url ? (
            <img src={centre.logo_url} alt={centre.nom} className="w-9 h-9 rounded-full object-contain flex-shrink-0" style={{ background: 'rgba(255,255,255,0.06)' }} />
          ) : (
            <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs text-white flex-shrink-0" style={{ background: 'var(--c-hover)' }}>
              {centre.nom.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className={`min-w-0 flex-1 ${compact ? 'hidden' : ''}`}>
            <p className="font-bold truncate" style={{ color: 'var(--c-text)',  fontSize: 13 }}>{centre.nom}</p>
            <span className="text-xs px-1.5 py-0.5 rounded-full font-semibold" style={{
              background: isActivePlan ? 'rgba(37,99,235,0.2)' : 'rgba(249,115,22,0.2)',
              color: isActivePlan ? '#60A5FA' : '#F97316',
              border: `1px solid ${isActivePlan ? 'rgba(37,99,235,0.3)' : 'rgba(249,115,22,0.3)'}`,
            }}>
              {planLabel(centre.plan)}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 min-h-0 px-2 py-3 space-y-0.5 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        {navItems.map(item => {
          const Icon = item.icon;
          // Un espace reste allumé sur n'importe lequel de ses écrans.
          const isActive = espaceActif?.id === item.key;
          const premier = item.onglets[0];
          return (
            <button
              key={item.key}
              onClick={() => { setActiveSection(premier.section, premier.sousOnglet); setSidebarOpen(false); }}
              aria-current={isActive ? 'page' : undefined}
              title={compact ? item.label : undefined}
              aria-label={compact ? item.label : undefined}
              className={`w-full flex items-center transition-all ${compact ? 'justify-center' : 'gap-2.5 px-3 text-left'}`}
              style={{
                position: 'relative',
                padding: compact ? '10px 0' : '9px 12px',
                fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                background: isActive ? `color-mix(in srgb, ${couleurAccent} 12%, transparent)` : 'transparent',
                color: isActive ? couleurAccent : 'var(--c-muted)',
                borderLeft: isActive ? `2px solid ${couleurAccent}` : '2px solid transparent',
                borderRadius: isActive ? '0 8px 8px 0' : 8,
              }}
              onMouseEnter={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.background = 'var(--c-card)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-text2)'; } }}
              onMouseLeave={(e) => { if (!isActive) { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)'; } }}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!compact && <span className="flex-1 truncate">{item.label}</span>}
              {item.badge != null && item.badge > 0 && (
                <span className="text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center font-semibold"
                  style={{ ...(compact ? { position: 'absolute', top: 2, right: 4, lineHeight: 1 } : {}),
                  background: 'rgba(239,68,68,0.2)', color: 'var(--sev-critique)',
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom: notifs + logout — always visible, never scrolled away */}
      <div className="px-2 py-3 space-y-0.5 flex-shrink-0" style={{ borderTop: '1px solid var(--c-border)', paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <button
          title={compact ? 'Notifications' : undefined}
          aria-label={compact ? 'Notifications' : undefined}
          className={`w-full flex items-center rounded-lg transition ${compact ? 'justify-center' : 'gap-2.5'}`}
          style={{ position: 'relative', padding: compact ? '10px 0' : '9px 12px', fontSize: 13, color: 'var(--c-dim)' }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--c-card)'; (e.currentTarget as HTMLElement).style.color = 'var(--c-text)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--c-dim)'; }}
        >
          <Bell className="w-4 h-4 flex-shrink-0" />
          {!compact && <span className="flex-1 text-left">Notifications</span>}
          {notifCount > 0 && (
            <span className="text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center font-semibold"
              style={{ ...(compact ? { position: 'absolute', top: 2, right: 4, lineHeight: 1 } : {}),
                       background: 'rgba(239,68,68,0.2)', color: 'var(--sev-critique)' }}>{notifCount}</span>
          )}
        </button>
        {/* Mes réglages d'affichage — à côté de mon nom, pas dans « Mon centre ». */}
        <button type="button"
          onClick={() => { setActiveSection('espace'); setSidebarOpen(false); }}
          aria-current={activeSection === 'espace' ? 'page' : undefined}
          title={compact ? 'Mon espace' : undefined}
          aria-label={compact ? 'Mon espace' : undefined}
          className={`w-full flex items-center rounded-lg transition ${compact ? 'justify-center' : 'gap-2.5'}`}
          style={{ padding: compact ? '10px 0' : '9px 12px', fontSize: 13,
                   fontWeight: activeSection === 'espace' ? 600 : 400,
                   color: activeSection === 'espace' ? couleurAccent : 'var(--c-dim)' }}>
          <SlidersHorizontal className="w-4 h-4 flex-shrink-0" />
          {!compact && <span className="flex-1 text-left">Mon espace</span>}
        </button>
        {/* En colonne quand la barre est réduite : quatre éléments côte à côte
            ne tiennent pas dans 60 px, et débordaient sur le contenu. */}
        <div className={compact
          ? 'flex flex-col items-center gap-1.5 py-1'
          : 'flex items-center gap-2.5 px-3 py-2'}>
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            title={compact ? `${profile.prenom} ${profile.nom}` : undefined}
            style={{ background: 'var(--c-border)' }}>
            {initials(profile.nom, profile.prenom)}
          </div>
          {!compact && (
            <p className="text-xs flex-1 truncate" style={{ color: 'var(--c-dim)', fontSize: 13 }}>{profile.prenom} {profile.nom}</p>
          )}
          <button onClick={toggleTheme} className="p-1 rounded-lg transition flex-shrink-0" title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
            style={{ color: 'var(--c-dim)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--c-text)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--c-dim)'; }}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button onClick={signOut} className="p-1 rounded-lg transition flex-shrink-0" title="Se déconnecter"
            style={{ color: 'var(--c-dim)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = '#F87171'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--c-dim)'; }}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex parapass-centre" data-densite={espace.densite}
      style={{ background: 'var(--c-bg)',
               // Lue par <main> ; neutralisée sous lg par la règle CSS.
               // On déclare la LARGEUR DE LA BARRE, pas la marge du contenu :
               // la feuille de styles décide seule à partir de quel seuil elle
               // s'applique (cf. `.parapass-centre` dans index.css). Poser
               // `--nav-largeur` ici écrasait la media query, et le contenu
               // gardait 220 px de marge sur un téléphone.
               ['--nav-largeur-desktop' as string]: navRepliee ? '60px' : '220px' }}>
      {/* Mode kiosque (?kiosque=1) : écran du hangar, sans aucune navigation.
          On masque la barre latérale et on laisse le contenu occuper l'écran. */}
      {!modeKiosque && (
      <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col fixed top-0 left-0 h-full z-30"
        style={{ width: navRepliee ? 60 : 220, background: 'var(--c-nav)',
                 borderRight: '1px solid var(--c-border)', transition: 'width .18s' }}>
        <SidebarContent compact={navRepliee} />
        {/* Replier / déployer. En bas : c'est un réglage d'affichage, il ne
            dispute pas la place aux entrées de navigation. */}
        <button type="button" onClick={basculerNav}
          title={navRepliee ? 'Déployer le menu' : 'Réduire le menu aux icônes'}
          aria-label={navRepliee ? 'Déployer le menu' : 'Réduire le menu aux icônes'}
          aria-expanded={!navRepliee}
          className="flex items-center justify-center gap-2 py-2.5"
          style={{ borderTop: '1px solid var(--c-border)', color: 'var(--c-muted)', fontSize: 13 }}>
          {navRepliee ? <ChevronRight className="w-4 h-4" aria-hidden />
                      : <><ChevronLeft className="w-4 h-4" aria-hidden /> Réduire</>}
        </button>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed top-0 left-0 z-50 lg:hidden flex flex-col" style={{ width: 220, height: '100dvh', background: 'var(--c-nav)', borderRight: '1px solid var(--c-border)' }}>
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--c-border)' }}>
              <span className="text-sm font-bold text-white">ParaPass</span>
              <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-lg" style={{ color: 'var(--c-muted)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <SidebarContent />
          </aside>
        </>
      )}

      {/* ── Téléphone : quatre boutons sous le pouce ──────────────────────
          Le menu était derrière trois traits, en haut à gauche — le coin le
          plus loin du pouce. Les trois écrans qu'on ouvre dix fois par jour
          sont ici ; « Plus » déroule le menu complet. Masquée dès qu'il y a
          la colonne de gauche (lg). */}
      <nav aria-label="Navigation principale" className="lg:hidden fixed bottom-0 left-0 right-0 z-30 flex"
        style={{ background: 'var(--c-nav)', borderTop: '1px solid var(--c-border)',
                 paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {([
          { cle: 'esp-jour', label: "Aujourd'hui", Icone: Home, aller: () => setActiveSection('dashboard'), badge: 0 },
          avionnageDisponible
            ? { cle: 'esp-avionnage', label: 'Avionnage', Icone: Plane, aller: () => setActiveSection('rotations'), badge: 0 }
            : { cle: 'esp-personnes', label: 'Personnes', Icone: Users, aller: () => setActiveSection('presents'), badge: 0 },
          { cle: 'esp-traiter', label: 'À traiter', Icone: ClipboardList, aller: () => setActiveSection('atraiter'), badge: totalATraiter },
        ]).map(b => {
          const actif = !sidebarOpen && espaceActif?.id === b.cle;
          return (
            <button key={b.cle} type="button" onClick={b.aller} aria-current={actif ? 'page' : undefined}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 relative"
              style={{ minHeight: 56, fontSize: 13, fontWeight: actif ? 700 : 500,
                       color: actif ? couleurAccent : 'var(--c-muted)' }}>
              <span className="relative">
                <b.Icone className="w-5 h-5" aria-hidden />
                {b.badge > 0 && (
                  <span className="absolute -top-2 -right-4 min-w-[20px] h-[20px] px-1 bg-red-500 text-white font-bold rounded-full flex items-center justify-center"
                    style={{ fontSize: 13 }}>{b.badge}</span>
                )}
              </span>
              {b.label}
            </button>
          );
        })}
        <button type="button" onClick={() => setSidebarOpen(true)} aria-expanded={sidebarOpen}
          className="flex-1 flex flex-col items-center justify-center gap-0.5"
          style={{ minHeight: 56, fontSize: 13, fontWeight: sidebarOpen ? 700 : 500,
                   color: sidebarOpen ? couleurAccent : 'var(--c-muted)' }}>
          <Menu className="w-5 h-5" aria-hidden />
          Plus
        </button>
      </nav>
      </>
      )}

      {/* Main content — sans marge de barre latérale en mode kiosque */}
      {/* La marge suit la barre : une classe Tailwind figée à 220 px laissait
          un trou de 160 px une fois le menu réduit. */}
      <main className={`flex-1 min-w-0 min-h-screen ${modeKiosque ? '' : 'parapass-centre-main'}`}
        style={modeKiosque ? undefined : { marginLeft: 'var(--nav-largeur, 0px)', transition: 'margin-left .18s' }}>
        {/* Top bar (mobile) */}
        <div className={`${modeKiosque ? 'hidden' : 'lg:hidden'} flex items-center justify-between px-4 py-3 sticky top-0 z-20`} style={{ background: 'var(--c-nav)', borderBottom: '1px solid var(--c-border)' }}>
          {/* Le menu est passé en bas, sous le pouce (bouton « Plus »). */}
          <span className="flex-1 min-w-0 truncate font-bold" style={{ color: 'var(--c-text)', fontSize: 14 }}>{centre.nom}</span>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="p-2 rounded-xl transition" style={{ color: 'var(--c-muted)' }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--c-text)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = 'var(--c-muted)'; }}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="relative">
              <Bell className="w-5 h-5" style={{ color: 'var(--c-muted)' }} />
              {notifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">{notifCount}</span>
            )}
            </div>
          </div>
        </div>

        {/* UNE SEULE LARGEUR DE CONTENU. Chaque écran posait la sienne — sans
            limite, 896, 768 ou 672 px — et certains rajoutaient un second
            p-6 : d'un onglet à l'autre, le bord gauche sautait de 24 px et la
            colonne changeait de largeur. Désormais le cadre est ici, une fois :
            1 280 px au plus, centré dans l'espace laissé par le menu. Les
            formulaires gardent une largeur de lecture À L'INTÉRIEUR de ce cadre.
            Le mode kiosque (écran de hangar) garde toute la largeur. */}
        <div className={`p-4 sm:p-6 w-full ${modeKiosque ? '' : 'mx-auto max-w-[1328px]'}`}>
          {/* Fil d'Ariane — situe l'écran et ramène à la Journée en un clic.
              Masqué en mode kiosque (écran de hangar, sans navigation). */}
          {!modeKiosque && (
            <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-xs mb-4">
              <button onClick={() => setActiveSection('dashboard')}
                className="hover:underline" style={{ color: 'var(--c-muted)', minHeight: 24 }}>
                {centre?.nom ?? 'Centre'}
              </button>
              <ChevronRight className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--c-dim)' }} aria-hidden />
              <span className="font-semibold" style={{ color: 'var(--c-text)' }}>
                {espaceActif?.label ?? LIBELLE_SECTION[activeSection] ?? activeSection}
              </span>
              {drawerLicencie && (
                <>
                  <ChevronRight className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--c-dim)' }} aria-hidden />
                  <span className="font-semibold" style={{ color: 'var(--c-text)' }}>
                    {drawerLicencie.prenom} {drawerLicencie.nom}
                  </span>
                </>
              )}
            </nav>
          )}
          {/* Les écrans d'un espace se choisissent ici, à l'horizontale : la
              colonne de gauche n'en porte plus qu'une entrée. Rien n'a bougé de
              place — chaque onglet garde sa section, son URL et ses favoris. */}
          {(() => {
            if (!espaceActif || modeKiosque) return null;
            const onglets = ongletsVisibles(espaceActif, activeModules);
            if (onglets.length < 2) return null;
            const actif = onglets.find(o =>
              o.section === activeSection && (!o.sousOnglet || o.sousOnglet === equipeTab));
            return (
              <SousOnglets
                tabs={onglets.map(o => ({
                  key: cleOnglet(o), label: o.label,
                  // Un compteur par SECTION : « Mon équipe » et « Encadrement »
                  // partagent la leur et n'en portent pas.
                  compte: o.sousOnglet ? 0 : compteParOnglet[o.section],
                }))}
                // Aucun onglet allumé sur un module non souscrit atteint par
                // son adresse : le message juste en dessous dit pourquoi.
                active={actif ? cleOnglet(actif) : ''}
                // UNE seule navigation : `setActiveSection` sait déjà poser le
                // sous-onglet. En appeler deux (setEquipeTab puis celle-ci)
                // faisait gagner la seconde, sans sous-onglet — « Encadrement du
                // jour » renvoyait sur « Mon équipe ».
                onChange={cle => {
                  const [section, sous] = cle.split(':');
                  setActiveSection(section, sous);
                }}
              />
            );
          })()}

          {/* Un module non souscrit atteint par son URL — favori, lien partagé,
              résiliation entre-temps — n'affichait RIEN : un fil d'Ariane seul
              au-dessus du vide, indiscernable d'une panne. On dit pourquoi. */}
          {(() => {
            const MODULE_DE_SECTION: Record<string, string> = {
              academy: 'Académie', pliage: 'Pliage', tandem: 'Tandem',
              rotations: 'Avionnage', finances: 'Finances',
            };
            const requis = MODULE_DE_SECTION[activeSection];
            const cle = activeSection === 'rotations' ? 'avionnage' : activeSection;
            if (!requis || activeModules.has(cle)) return null;
            return (
              <div className="rounded-2xl p-6" style={{ background: 'var(--c-card)', border: '1px solid var(--c-border)' }}>
                <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--c-text)' }}>
                  Module « {requis} » non souscrit
                </h1>
                <p className="text-sm mb-4" style={{ color: 'var(--c-muted)' }}>
                  Cet écran fait partie d'un module qui n'est pas activé sur votre centre.
                  Vos données ne sont pas perdues : elles réapparaissent dès l'activation.
                </p>
                <button onClick={() => setActiveSection('modules')}
                  className="px-4 rounded-lg text-sm font-bold text-white"
                  style={{ background: '#F97316', minHeight: 40 }}>
                  Voir les modules
                </button>
              </div>
            );
          })()}

          {(activeSection === 'dashboard' || activeSection === 'suivi') && (
            <>
              {/* Dashboard réagencé : En-tête → Aujourd'hui → À traiter → Pilotage → Météo.
                  Les blocs opérationnels sont passés en slots pour respecter l'ordre. */}
              {(() => {
                // Une seule navigation : la section ET le sous-onglet tiennent
                // désormais dans l'URL (/centre/equipe/encadrement).
                const goRecap = (section: string, tab?: string) => setActiveSection(section, tab);
                return (
                  <DashboardHome
                    centre={centre}
                    stats={stats}
                    onNavigate={setActiveSection}
                    carnetsEnAttente={carnetsEnAttente}
                    presentsDuJour={aTraiter.presents}
                    mode={mode}
                    espace={espace}
                    salut={espace.salut.trim() ? `${espace.salut.trim()} ${profile.prenom ?? ''}`.trim() : undefined}
                    onAllerGestion={setActiveSection}
                    briefingSlot={centreId ? <BriefingRecapDZ centreId={centreId} onOuvrir={() => setActiveSection('briefing')} /> : undefined}
                    acquittementSlot={centreId ? <SuiviAcquittements centreId={centreId} listerManquants={false} masquerSiComplet /> : undefined}
                    terrainSlot={centreId ? <SurLeTerrain centreId={centreId} /> : undefined}
                    presentsSlot={centreId ? <ApercuPresents centreId={centreId} /> : undefined}
                    avionnageDisponible={avionnageDisponible}
                    enAttenteAvionnage={enAttenteAvionnage}
                    meteoSlot={centreId ? (
                      <Tiroir cle="meteo" titre="Profil de vent, prévision et point de largage"
                        soustitre="Prévision indicative — Open-Meteo, aide à la décision, pas une source aéronautique certifiée">
                        <div className="pt-3 space-y-4">
                          <GrilleMeteoDZ centreId={centreId} />
                          <MeteoAltitudeDZ dzId={centreId} />
                        </div>
                      </Tiroir>
                    ) : undefined}
                    encadrementSlot={centreId ? <TuileEncadrementDZ centreId={centreId} onGo={goRecap} /> : undefined}
                    relancesSlot={centreId ? <TuileRelancesDZ centreId={centreId} onGo={goRecap} /> : undefined}
                    vigilanceSlot={centreId ? <VigilanceVoileDZ centreId={centreId} /> : undefined}
                  />
                );
              })()}
              {/* F13 — ZONE DE TEST, dernière position du mode GESTION.
                  Elle était au milieu du trajet du regard, dans le même langage
                  visuel que le reste : le jour d'une présentation fédérale, un
                  clic malheureux coûterait cher.
                  Double garde : compte interne ParaPass (P11.1) ET mode Gestion
                  — elle n'existe pas dans le DOM du mode Journée. */}
              {centreId && mode === 'gestion' && profile?.role === 'admin_centre' && profile?.compte_interne && (
                <div className="mt-8">
                  <DemoJourneeDZ centreId={centreId} centreNom={centre?.nom} onDone={fetchCentreData} />
                </div>
              )}
              {/* F03/P9 — la grille « Qui peut sauter ? » et le profil de vent
                  vivaient ICI, hors de tout mode : ils apparaissaient sous
                  l'Avionnage et la Gestion. Ils sont dans le tiroir meteoSlot
                  du mode Journée, leur seul endroit (règle 3). */}
            </>
          )}
          {activeSection === 'espace' && (
            <MonEspaceSection espace={espace} local={espaceLocal} enregistrer={enregistrerEspace}
              userId={profile.id} centreId={centreId} prenom={profile.prenom ?? ''}
              centreNom={centre.nom} fondDuCentre={centre.fond_url ?? null} />
          )}
          {activeSection === 'atraiter' && (
            <ATraiterSection lignes={[
              { cle: 'adhesions', label: "Demandes d'adhésion", compte: aTraiter.adhesions,
                detail: 'Des parachutistes demandent à rejoindre le centre',
                ouvrir: () => setActiveSection('demandes') },
              { cle: 'carnets', label: 'Attestations de carnet', compte: aTraiter.carnets,
                detail: 'Des carnets de sauts attendent votre signature',
                ouvrir: () => setActiveSection('validations') },
              { cle: 'sauts', label: 'Sauts à valider', compte: aTraiter.sauts,
                detail: 'Des sauts déclarés par vos licenciés',
                ouvrir: () => setActiveSection('sauts') },
              ...(activeModules.has('academy') ? [
                { cle: 'brevets', label: 'Épreuves de brevet', compte: aTraiter.brevets,
                  detail: 'Des élèves se déclarent prêts pour une épreuve',
                  ouvrir: () => setActiveSection('academy', 'brevets') },
                { cle: 'questions', label: 'Questions à relire', compte: aTraiter.questions,
                  detail: 'Des questions de quiz attendent votre relecture',
                  ouvrir: () => setActiveSection('academy', 'questions') },
              ] : []),
              { cle: 'messages', label: 'Messages non lus', compte: msgUnread,
                detail: 'Des conversations avec vos licenciés',
                ouvrir: () => setActiveSection('messages') },
            ]} />
          )}
          {activeSection === 'presents' && centreId && (
            <PresentsDuJour centreId={centreId} />
          )}
          {activeSection === 'licencies' && (
            <ErrorBoundary>
              <LicenciesSection
                centreId={centreId}
                onOpenDrawer={(l) => { setDrawerInitialTab('carte'); setDrawerLicencie(l); navigate(`/centre/licencies/${l.id}`); }}
                onOpenMessages={(l) => { setDrawerInitialTab('messages'); setDrawerLicencie(l); navigate(`/centre/licencies/${l.id}`); }}
              />
            </ErrorBoundary>
          )}
          {activeSection === 'demandes' && (
            <DemandesSection centreId={centreId} onAccepted={fetchCentreData} />
          )}
          {activeSection === 'sauts' && (
            <SautsSection centreId={centreId} onNavigate={setActiveSection} />
          )}
          {activeSection === 'stats' && (
            <StatistiquesCentre centreId={centreId} />
          )}
          {/* Mon équipe = les gens et leur encadrement : sous-onglets */}
          {activeSection === 'equipe' && (
            <div>
              {/* Pas de seconde barre : « Encadrement du jour » et « Mon équipe »
                  sont des onglets de l'espace « Personnes », juste au-dessus. */}
              {equipeTab === 'encadrement' && centreId && <EncadrementSection centreId={centreId} vue="jour" />}
              {equipeTab === 'equipe' && centreId && <EquipeUnifiee centreId={centreId} />}
            </div>
          )}
          {activeSection === 'centre' && (
            <MonCentreSection centre={centre} onSaved={fetchCentreData}
              onVoirModules={() => setActiveSection('modules')}
              menuSlot={
                <div className="space-y-6">
                  <OrdreDuMenu centre={centre} entrees={navItems} onSaved={fetchCentreData} />
                  {/* Même garde que la zone de test : compte interne ParaPass et
                      administrateur du centre. Un vrai club ne voit pas ce réglage. */}
                  {centreId && profile?.role === 'admin_centre' && profile?.compte_interne && (
                    <DemoQuotidienne centreId={centreId} centreNom={centre?.nom} onDone={fetchCentreData} />
                  )}
                </div>
              } />
          )}
          {activeSection === 'pliage' && centreId && activeModules.has('pliage') && (
            <GestionPliage centreId={centreId} />
          )}
          {activeSection === 'briefing' && centreId && (
            <>
              <BriefingSection centreId={centreId} />
              {/* P8 — ce que le parachutiste doit savoir avant de monter. */}
              <div className="mt-5"><BriefingOperationnel centreId={centreId} /></div>
              <div className="mt-4"><SuiviAcquittements centreId={centreId} /></div>
            </>
          )}
          {/* Academy = la formation : quiz sécurité, progression brevets, documents FFP */}
          {activeSection === 'academy' && centreId && activeModules.has('academy') && (
            <div>
              <SousOnglets
                tabs={[
                  // L'ordre suit le parcours de l'élève : la PAC, puis les
                  // brevets, puis le quiz qui les accompagne, puis les textes.
                  { key: 'pac' as const, label: 'Carnet PAC' },
                  { key: 'brevets' as const, label: 'Progression des brevets' },
                  { key: 'quiz' as const, label: 'Académie (quiz sécurité)' },
                  // La relecture vit À CÔTÉ du quiz : c'est le même sujet vu de
                  // l'autre bout — ce qui sera servi, et par qui c'est signé.
                  { key: 'questions' as const,
                    label: `Questions à relire${aTraiter.questions > 0 ? ` (${aTraiter.questions})` : ''}` },
                  { key: 'documents' as const, label: 'Documents officiels' },
                ]}
                active={academyTab}
                onChange={setAcademyTab}
                secondaire
              />
              {academyTab === 'quiz' && <AcademyScoresDZ centreId={centreId} />}
              {academyTab === 'pac' && <PacStaff centreId={centreId} />}
              {academyTab === 'brevets' && <BrevetsSection centreId={centreId} />}
              {academyTab === 'questions' && <RelectureQuestions centreId={centreId} />}
              {academyTab === 'documents' && <DocumentsFFPDZ centreId={centreId} dtId={profile?.id} />}
            </div>
          )}
          {activeSection === 'planning' && centreId && (
            <ErrorBoundary>
              <PlanningCentre centreId={centreId} />
            </ErrorBoundary>
          )}
          {/* Messages = la communication : sous-onglets */}
          {activeSection === 'messages' && profile && (
            <div>
              <SousOnglets
                tabs={[
                  { key: 'conversations' as const, label: 'Conversations' },
                  { key: 'relances' as const, label: 'Relances documents' },
                ]}
                active={messagesTab}
                onChange={setMessagesTab}
                secondaire
              />
              {messagesTab === 'conversations' && <MessagesSection currentUserId={profile.id} />}
              {messagesTab === 'relances' && centreId && <RelancesSection centreId={centreId} />}
            </div>
          )}
          {/* L'écran ne dicte plus le compteur : il signale qu'il a écrit, et
              c'est `compteurs_a_traiter` qui recompte. Deux sources pour un même
              nombre, c'est deux nombres à terme. */}
          {activeSection === 'validations' && centreId && (
            <ValidationsCarnet dzId={centreId} onNavigate={setActiveSection}
              onCompteur={recompterApresValidation} />
          )}
          {activeSection === 'tandem' && centreId && activeModules.has('tandem') && (
            <TandemSection centreId={centreId} />
          )}
          {activeSection === 'rotations' && centreId && activeModules.has('avionnage') && (
            <Avionnage centreId={centreId} />
          )}
          {activeSection === 'materiel' && centreId && (
            <EcheancesMateriel centreId={centreId} />
          )}
          {activeSection === 'securite' && centreId && (
            <EvenementsSecurite centreId={centreId} />
          )}
          {/* Feu Vert · P2 — le référentiel se lit et se règle, il ne s'édite pas. */}
          {activeSection === 'regles' && centreId && (
            <ReglesSecurite centreId={centreId} />
          )}
          {activeSection === 'journal' && centreId && (
            <JournalDeBord centreId={centreId} />
          )}
          {activeSection === 'modules' && centreId && (
            <ModulesSection centreId={centreId} onActiveChange={setActiveModules} />
          )}
          {activeSection === 'finances' && centreId && activeModules.has('finances') && (
            isActivePlan
              ? <FinancesSection dzId={centreId} />
              : (
                <div className="flex items-center justify-center py-16 px-6">
                  <div className="max-w-md w-full rounded-2xl p-8 text-center space-y-4" style={{ background: 'var(--c-surface)', border: '1px solid rgba(249,115,22,0.3)' }}>
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto" style={{ background: 'rgba(249,115,22,0.12)' }}>
                      <Euro className="w-7 h-7" style={{ color: 'var(--accent-texte)' }} />
                    </div>
                    <h3 className="text-xl font-bold" style={{ color: 'var(--c-text)' }}>Module Finances</h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--c-dim)' }}>
                      Gérez les tarifs, suivez les soldes de vos licenciés et encaissez en ligne via Stripe.
                    </p>
                    <div className="rounded-xl py-3 px-4" style={{ background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.2)' }}>
                      <p className="text-lg font-bold" style={{ color: 'var(--accent-texte)' }}>{MODULES.find(m => m.id === 'finances')?.prix?.toFixed(2).replace('.', ',')} € / mois</p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--c-dim)' }}>Sans engagement</p>
                    </div>
                    <a href="mailto:contact@parapass.fr?subject=Activation module Finances"
                      className="block w-full py-3 rounded-xl text-sm font-bold text-white transition"
                      style={{ background: 'linear-gradient(135deg, #F97316, #EA580C)' }}>
                      Contacter l'équipe ParaPass
                    </a>
                  </div>
                </div>
              )
          )}
        </div>
      </main>

      {/* Licencie Drawer */}
      {drawerLicencie && centreId && (
        <LicencieDrawer
          licencie={drawerLicencie}
          centreId={centreId}
          onClose={() => { setDrawerLicencie(null); navigate('/centre/licencies'); }}
          initialTab={drawerInitialTab}
        />
      )}
    </div>
  );
}
