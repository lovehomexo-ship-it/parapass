import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DemoSelectModal } from '../components/DemoSelectModal';
import { SectionSecurite } from '../components/landing/SectionSecurite';
import { HAUT, MILIEU, BAS } from './landing/contenuChute';
import { SectionDeuxExperiences, SectionApprendre, SectionModules, SectionTandem } from './landing/sectionsApp';
import { demarrerScene } from './landing/sceneChute';
import './landing/landingChute.css';

// ═══════════════════════════════════════════════════════════════════════════
// LA PAGE D'ACCUEIL « EN CHUTE LIBRE ».
//
// On fait défiler, le parachutiste sort de l'avion, enchaîne ses figures, se
// pose et tend son téléphone : chaque moment présente une fonction. Dessous,
// le site redevient classique (deux usages, sécurité, modules, tarifs).
//
// Le contenu est du HTML statique (contenuChute.ts), mis en scène par
// sceneChute.ts. Seule la section « Sécurité & conformité » reste le composant
// d'origine : c'est elle qu'un lecteur vient recouper, on ne la résume pas.
//
// L'ancienne page (Landing.tsx) est conservée telle quelle : pour y revenir,
// il suffit de rebrancher la route « / » dans App.tsx.
// ═══════════════════════════════════════════════════════════════════════════

export function LandingChutePage() {
  const [demo, setDemo] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.add('lpv-actif');
    const arreter = racine.current ? demarrerScene(racine.current) : undefined;
    return () => {
      arreter?.();
      document.documentElement.classList.remove('lpv-actif');
    };
  }, []);

  // Un seul écouteur pour tous les liens du contenu statique.
  const auClic = (e: React.MouseEvent) => {
    const lien = (e.target as HTMLElement).closest('a');
    if (!lien) return;
    if (lien.dataset.act === 'demo') { e.preventDefault(); setDemo(true); return; }
    if (lien.dataset.nav !== undefined && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      navigate(lien.getAttribute('href') ?? '/');
    }
  };

  return (
    <div ref={racine} onClick={auClic}>
      {demo && <DemoSelectModal onClose={() => setDemo(false)} />}
      <div className="lpv" dangerouslySetInnerHTML={{ __html: HAUT }} />
      <div className="lpv" style={{ minHeight: 0 }}><SectionDeuxExperiences /></div>
      <div className="lpv" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: MILIEU }} />
      <div className="lpv" style={{ minHeight: 0 }}><SectionSecurite /><SectionApprendre /><SectionModules /><SectionTandem /></div>
      <div className="lpv" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: BAS }} />
    </div>
  );
}
