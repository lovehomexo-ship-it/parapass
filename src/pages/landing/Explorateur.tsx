import { useEffect, useRef, useState } from 'react';

// ═══════════════════════════════════════════════════════════════════════════
// L'EXPLORATEUR — « montrer plutôt que décrire ».
//
// Une liste courte de fonctions à gauche, un iPhone ou un iPad à droite : on
// clique sur une fonction, l'écran correspondant de l'application s'affiche.
// Tant que le visiteur n'a touché à rien, les écrans défilent tout seuls ; dès
// son premier clic, c'est lui qui conduit.
//
// Les écrans sont des captures de la démo (données fictives), rangées dans
// public/landing/app. Si l'application change d'apparence, il faut les refaire.
// ═══════════════════════════════════════════════════════════════════════════

export interface EcranApp {
  titre: string;
  texte: string;
  /** Nom du fichier dans /landing/app, sans extension. */
  img: string;
  alt: string;
  /** Prix affiché à côté du titre (modules). */
  tarif?: string;
}

export interface GroupeApp {
  onglet: string;
  /** Petite précision sous l'onglet : « Gratuit », « dès 49 € HT par mois ». */
  sous?: string;
  appareil: 'iphone' | 'ipad';
  ecrans: EcranApp[];
  pied?: React.ReactNode;
}

const PAUSE_MS = 4500;

export function Explorateur({ sur, titre, chapo, groupes, clair = false, apres }: {
  sur: string;
  titre: string;
  chapo?: string;
  groupes: GroupeApp[];
  clair?: boolean;
  /** Contenu libre sous l'explorateur (ce qui n'a pas d'écran à montrer). */
  apres?: React.ReactNode;
}) {
  const [g, setG] = useState(0);
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const racine = useRef<HTMLElement>(null);
  const groupe = groupes[g];
  const nb = groupe.ecrans.length;

  // Le défilement automatique n'a lieu que si la section est à l'écran, et
  // jamais pour qui a demandé moins d'animations.
  useEffect(() => {
    const el = racine.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!auto || !visible) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setI(x => (x + 1) % nb), PAUSE_MS);
    return () => window.clearInterval(t);
  }, [auto, visible, nb]);

  const choisirGroupe = (n: number) => { setG(n); setI(0); setAuto(false); };
  const choisirEcran = (n: number) => { setI(n); setAuto(false); };
  const actif = groupe.ecrans[i];

  return (
    <section ref={racine} className={`suite${clair ? ' clair' : ''}`}>
      <div className="dans">
        <div className="sur">{sur}</div>
        <h2>{titre}</h2>
        {chapo && <p className="chapo">{chapo}</p>}

        {groupes.length > 1 && (
          <div className="expl-onglets" role="group" aria-label="Choisir le public">
            {groupes.map((gr, n) => (
              <button key={gr.onglet} type="button" aria-pressed={n === g} onClick={() => choisirGroupe(n)}>
                <b>{gr.onglet}</b>{gr.sous && <span>{gr.sous}</span>}
              </button>
            ))}
          </div>
        )}

        <div className={`expl expl-${groupe.appareil}`}>
          <div className="expl-liste">
            {groupe.ecrans.map((e, n) => (
              <button key={e.img} type="button" aria-pressed={n === i} onClick={() => choisirEcran(n)}>
                <span className="expl-titre"><b>{e.titre}</b>{e.tarif && <i>{e.tarif}</i>}</span>
                <span className="expl-texte">{e.texte}</span>
                {/* La jauge du défilement automatique : on voit que ça va changer, et quand. */}
                {auto && visible && n === i && <span className="expl-jauge" style={{ animationDuration: `${PAUSE_MS}ms` }} aria-hidden />}
              </button>
            ))}
          </div>

          <div className="expl-scene">
            <div className={`appareil ${groupe.appareil}`}>
              {groupe.ecrans.map((e, n) => (
                <img key={e.img} src={`/landing/app/${e.img}.webp`} alt={n === i ? e.alt : ''} aria-hidden={n !== i}
                  className={n === i ? 'vu' : ''} loading="lazy" decoding="async" />
              ))}
            </div>
            {/* Sur écran étroit la liste devient une rangée de pastilles : le texte de la fonction choisie se lit ici. */}
            <p className="expl-legende" aria-live="polite"><b>{actif.titre}{actif.tarif ? ` · ${actif.tarif}` : ''}.</b> {actif.texte}</p>
          </div>
        </div>

        {apres}
        {groupe.pied && <div className="expl-pied">{groupe.pied}</div>}
      </div>
    </section>
  );
}
