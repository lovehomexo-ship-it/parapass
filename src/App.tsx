import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { MaintenancePage } from './pages/MaintenancePage';
import { LoaderParaPass } from './components/LoaderParaPass';
const AdminSecretPage = lazy(() => import('./pages/AdminSecret').then(m => ({ default: m.AdminSecretPage })));
import { AuthProvider, useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { AlertesProvider } from './lib/AlertesContext';
import { GlobalDemoProvider, DemoToastProvider } from './lib/DemoContext';
import { ThemeProvider } from './lib/ThemeContext';
import { CompleteProfileModal, isProfileIncomplete } from './components/CompleteProfileModal';
import { LandingChutePage } from './pages/LandingChute';
import { MentionsLegalesPage } from './pages/MentionsLegales';
import { LoginPage } from './pages/Login';
import { RegisterPage } from './pages/Register';
import { DashboardPage } from './pages/Dashboard';
import { QRCodePage } from './pages/QRCode';
import { VerifyPage } from './pages/Verify';
import { VerifyOfflinePage } from './pages/VerifyOffline';
const MoniteurPage = lazy(() => import('./pages/Moniteur').then(m => ({ default: m.MoniteurPage })));
import { ValidationsPage } from './pages/Validations';
const AdminPage = lazy(() => import('./pages/Admin').then(m => ({ default: m.AdminPage })));
const ParachutisteViewPage = lazy(() => import('./pages/ParachutisteView').then(m => ({ default: m.ParachutisteViewPage })));
import { PasseportPage } from './pages/Passeport';
import { MaterielPage } from './pages/Materiel';
const BriefingTVPage = lazy(() => import('./pages/BriefingTV').then(m => ({ default: m.BriefingTVPage })));
const EmbarquementPage = lazy(() => import('./pages/centre/Embarquement').then(m => ({ default: m.EmbarquementPage })));
import { StatsRoute } from './pages/StatsRoute';
const TamponAdminPage = lazy(() => import('./pages/TamponAdmin').then(m => ({ default: m.TamponAdminPage })));
import { ProfilPage } from './pages/Profil';
import { ParametresPage } from './pages/Parametres';
import { MoiPage } from './pages/Moi';
import { ReglesFFPPage } from './pages/ReglesFFP';
import { CommunautePage } from './pages/Communaute';
import { ProfilPublicPage } from './pages/ProfilPublic';
const InscriptionCentrePage = lazy(() => import('./pages/InscriptionCentre').then(m => ({ default: m.InscriptionCentrePage })));
const CentreDashboardPage = lazy(() => import('./pages/CentreDashboard').then(m => ({ default: m.CentreDashboardPage })));
import { MessagesPage } from './pages/Messages';
import { BadgesPage } from './pages/Badges';
import { ProgressionPage } from './pages/Progression';
const DemoPage = lazy(() => import('./pages/Demo').then(m => ({ default: m.DemoPage })));
const DemoDashboardPage = lazy(() => import('./pages/demo/DemoDashboard').then(m => ({ default: m.DemoDashboardPage })));
const DemoCentrePage = lazy(() => import('./pages/demo/DemoCentre').then(m => ({ default: m.DemoCentrePage })));
import { ProtectedRoute } from './components/ProtectedRoute';
const ScanPliagePage = lazy(() => import('./pages/ScanPliage').then(m => ({ default: m.ScanPliagePage })));
const SacPage = lazy(() => import('./pages/SacPage').then(m => ({ default: m.SacPage })));
const AcademiePage = lazy(() => import('./pages/Academie').then(m => ({ default: m.AcademiePage })));
const AcademieQuizPage = lazy(() => import('./pages/AcademieQuiz').then(m => ({ default: m.AcademieQuizPage })));
const QuizAdminPage = lazy(() => import('./pages/admin/QuizAdmin').then(m => ({ default: m.QuizAdminPage })));
const ConformiteAdminPage = lazy(() => import('./pages/admin/ConformiteAdmin').then(m => ({ default: m.ConformiteAdminPage })));
const ReflexeDuJourPage = lazy(() => import('./pages/ReflexeDuJour').then(m => ({ default: m.ReflexeDuJourPage })));
const DrillAdminPage = lazy(() => import('./pages/admin/DrillAdmin').then(m => ({ default: m.DrillAdminPage })));
const TandemPublicPage = lazy(() => import('./pages/TandemPublicPage').then(m => ({ default: m.TandemPublicPage })));
const TandemPreparerPage = lazy(() => import('./pages/TandemPreparerPage').then(m => ({ default: m.TandemPreparerPage })));
const TandemCertifPage = lazy(() => import('./pages/TandemCertifPage').then(m => ({ default: m.TandemCertifPage })));
import { ErrorBoundary } from './components/ErrorBoundary';
import { supabase } from './lib/supabase';

// ─── AuthRedirect ─────────────────────────────────────────────────────────────

function AuthRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return <LoaderParaPass pleinEcran />;
  if (!user) return <Navigate to="/login" replace />;
  if (profile?.role === 'admin_centre') return <Navigate to="/centre/dashboard" replace />;
  if (profile?.role === 'admin') return <Navigate to="/admin" replace />;
  return <Navigate to="/dashboard" replace />;
}

// ─── 404 applicatif ───────────────────────────────────────────────────────────
// Une route inconnue EN SESSION ne doit jamais renvoyer la landing publique
// (« Se connecter »), qui donne l'impression d'être déconnecté. On garde la
// session et la navigation, et on propose un retour vers une route valide.

function NotFoundInApp() {
  const location = useLocation();
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-20">
      <div className="text-6xl font-black" style={{ color: 'var(--c-text, #001A4D)' }}>404</div>
      <h1 className="mt-3 text-xl font-bold" style={{ color: 'var(--c-text, #0F172A)' }}>Page introuvable</h1>
      <p className="mt-2 text-sm max-w-sm" style={{ color: 'var(--c-dim, #64748B)' }}>
        L'adresse <code className="px-1 py-0.5 rounded bg-black/10 break-all">{location.pathname}</code> n'existe pas. Votre session reste active.
      </p>
      <Link to="/dashboard" replace className="mt-6 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
        style={{ background: 'linear-gradient(135deg, #001A4D, #1E3A5F)' }}>
        Retour au tableau de bord
      </Link>
    </div>
  );
}

function NotFoundPage() {
  const { user, profile, loading } = useAuth();
  if (loading) return <LoaderParaPass pleinEcran />;
  // Déconnecté : la landing publique est légitime.
  if (!user) return <Navigate to="/" replace />;
  // Admins : renvoyés vers LEUR tableau de bord (session conservée, jamais la landing).
  if (profile?.role === 'admin_centre') return <Navigate to="/centre/dashboard" replace />;
  if (profile?.role === 'admin') return <Navigate to="/admin" replace />;
  // Parachutiste / moniteur : 404 applicatif avec la navigation principale (Layout).
  return <Layout><NotFoundInApp /></Layout>;
}

// ─── ProfileGate ──────────────────────────────────────────────────────────────

function ProfileGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, refreshProfile } = useAuth();
  const showGate = !loading && !!user && isProfileIncomplete(profile) && !profile?.is_demo;
  if (showGate) {
    return (
      <>
        {children}
        <CompleteProfileModal onComplete={refreshProfile} />
      </>
    );
  }
  return <>{children}</>;
}

// ─── MaintenanceGate ─────────────────────────────────────────────────────────
// Sits inside BrowserRouter so it can read useLocation().
// The /admin-fp2026 route always bypasses maintenance.

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const [maintenanceOn, setMaintenanceOn] = useState(
    import.meta.env.VITE_MAINTENANCE_MODE === 'true',
  );

  useEffect(() => {
    const check = async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'maintenance_mode')
        .maybeSingle();
      if (data) setMaintenanceOn(data.value === 'true');
    };
    check();
    const interval = setInterval(check, 60_000);
    return () => clearInterval(interval);
  }, []);

  if (maintenanceOn && pathname !== '/admin-fp2026') {
    return <MaintenancePage />;
  }

  return <>{children}</>;
}

// ─── App ──────────────────────────────────────────────────────────────────────

function App() {
  return (
    <BrowserRouter>
      <MaintenanceGate>
        {/* LE CODE EST DÉCOUPÉ. L'application tenait en un bloc de 3 Mo chargé
            d'un coup au premier lancement — espace DZ, administration et démos
            compris, qu'un parachutiste n'ouvre jamais. Ces écrans arrivent
            maintenant à la demande ; le quotidien du parachutiste reste dans
            le bloc principal et s'ouvre sans attente. */}
        <Suspense fallback={<LoaderParaPass pleinEcran />}>
        <Routes>
          {/* Secret admin route — outside auth providers, always accessible */}
          <Route path="/admin-fp2026" element={<AdminSecretPage />} />

          {/* All other routes wrapped in auth/theme/alert providers */}
          <Route path="*" element={
            <GlobalDemoProvider>
            <AuthProvider>
              <DemoToastProvider>
              <ThemeProvider>
              <AlertesProvider>
              <ProfileGate>
              {/* Boundary GLOBAL : une page qui plante affiche un message utile
                  (et logge l'erreur) au lieu d'emporter toute l'application */}
              <ErrorBoundary>
              <Routes>
                <Route path="/" element={<LandingChutePage />} />
                <Route path="/mentions-legales" element={<MentionsLegalesPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/dashboard" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><DashboardPage /></ProtectedRoute>} />
                <Route path="/passeport" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><PasseportPage /></ProtectedRoute>} />
                <Route path="/stats" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><StatsRoute /></ProtectedRoute>} />
                <Route path="/progression" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><ProgressionPage /></ProtectedRoute>} />
                <Route path="/materiel" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><MaterielPage /></ProtectedRoute>} />
                <Route path="/badges" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><BadgesPage /></ProtectedRoute>} />
                <Route path="/communaute" element={<ProtectedRoute><CommunautePage /></ProtectedRoute>} />
                <Route path="/briefing/tv/:dzId" element={<ProtectedRoute><BriefingTVPage /></ProtectedRoute>} />
                <Route path="/qr-code" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><QRCodePage /></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><ErrorBoundary><MessagesPage /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/regles-securite" element={<ProtectedRoute><ErrorBoundary><ReglesFFPPage /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/regles-ffp" element={<Navigate to="/regles-securite" replace />} />
                <Route path="/validations" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><ValidationsPage /></ProtectedRoute>} />
                <Route path="/moniteur" element={<ProtectedRoute roles={['moniteur']}><MoniteurPage /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminPage /></ProtectedRoute>} />
                <Route path="/parachutiste/:id" element={<ProtectedRoute roles={['admin']}><ParachutisteViewPage /></ProtectedRoute>} />
                <Route path="/tampon" element={<ProtectedRoute roles={['admin']}><TamponAdminPage /></ProtectedRoute>} />
                <Route path="/profil" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue', 'admin']}><ProfilPage /></ProtectedRoute>} />
                <Route path="/parametres" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><ParametresPage /></ProtectedRoute>} />
                <Route path="/moi" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><MoiPage /></ProtectedRoute>} />
                {/* Espace Centre : chaque écran a désormais son URL (P1).
                    L'ancienne adresse unique reste valable et redirige, pour ne
                    casser aucun favori ni lien déjà partagé. */}
                <Route path="/centre/dashboard" element={<Navigate to="/centre/journee" replace />} />
                <Route path="/centre" element={<Navigate to="/centre/journee" replace />} />
                {/* Feu Vert · P5 — plein écran, une main, plein soleil. Déclarée
                    AVANT /centre/:section, qui l'avalerait comme une section. */}
                <Route path="/centre/embarquement" element={<ProtectedRoute roles={['admin_centre']}><EmbarquementPage /></ProtectedRoute>} />
                <Route path="/centre/:section" element={<ProtectedRoute roles={['admin_centre']}><ErrorBoundary><CentreDashboardPage /></ErrorBoundary></ProtectedRoute>} />
                {/* Sous-onglet (/centre/equipe/encadrement) ou fiche licencié
                    (/centre/licencies/<id>) : même page, l'URL est lue dedans. */}
                <Route path="/centre/:section/:sousOnglet" element={<ProtectedRoute roles={['admin_centre']}><ErrorBoundary><CentreDashboardPage /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/parapass/:username" element={<ProfilPublicPage />} />
                <Route path="/parapass/id/:id" element={<ProfilPublicPage />} />
                <Route path="/inscription-centre" element={<InscriptionCentrePage />} />
                <Route path="/demo" element={<DemoPage />} />
                <Route path="/demo/dashboard" element={<DemoDashboardPage />} />
                <Route path="/demo/centre" element={<DemoCentrePage />} />
                <Route path="/sac/:id" element={<SacPage />} />
                <Route path="/dz/:slug/tandem" element={<TandemPublicPage />} />
                <Route path="/tandem/preparer/:token" element={<TandemPreparerPage />} />
                <Route path="/tandem/certif/:certifToken" element={<TandemCertifPage />} />
                <Route path="/academie" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><AcademiePage /></ProtectedRoute>} />
                <Route path="/academie/quiz" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><AcademieQuizPage /></ProtectedRoute>} />
                <Route path="/admin/quiz" element={<ProtectedRoute roles={['admin']}><QuizAdminPage /></ProtectedRoute>} />
                <Route path="/admin/conformite" element={<ProtectedRoute roles={['admin']}><ConformiteAdminPage /></ProtectedRoute>} />
                <Route path="/reflexe" element={<ProtectedRoute roles={['parachutiste', 'moniteur', 'moniteur_delegue']}><ReflexeDuJourPage /></ProtectedRoute>} />
                <Route path="/admin/drill" element={<ProtectedRoute roles={['admin']}><DrillAdminPage /></ProtectedRoute>} />
                <Route path="/pliage/scan/:token" element={<ScanPliagePage />} />
                <Route path="/verify/:token" element={<VerifyPage />} />
                <Route path="/v" element={<VerifyOfflinePage />} />
                <Route path="/auth-redirect" element={<AuthRedirect />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
              </ErrorBoundary>
              </ProfileGate>
              </AlertesProvider>
              </ThemeProvider>
              </DemoToastProvider>
            </AuthProvider>
            </GlobalDemoProvider>
          } />
        </Routes>
        </Suspense>
      </MaintenanceGate>
    </BrowserRouter>
  );
}

export default App;
