// La scène de la page d'accueil : trois films (sortie d'avion, figures, posé)
// découpés en images, que le défilement fait avancer une à une sur un canevas.
// Pas de balise <video> : un film qu'on fait reculer et avancer à la molette
// saccade sur téléphone ; des images fixes, non.
//
// `demarrerScene` branche tout sur le HTML de contenuChute.ts et renvoie de
// quoi tout débrancher quand on quitte la page.

export function demarrerScene(racine: HTMLElement): () => void {
  const $ = (id: string) => racine.querySelector('#' + id) as HTMLElement;
  const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const lisse = (t: number) => t * t * (3 - 2 * t);
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const etroit = matchMedia('(max-width:900px), (max-aspect-ratio: 3/2)');

  // ── Un QR code décoratif (il ne mène nulle part) : motif fixe, trois repères d'angle.
  (() => {
    let g = 20261208; const alea = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const N = 25, coin = (x: number, y: number) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
    let d = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!coin(x, y) && alea() > 0.52) d += `M${x} ${y}h1v1h-1z`;
    const repere = (x: number, y: number) => `<path d="M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}v5h5v-5z M${x + 2} ${y + 2}h3v3h-3z" fill-rule="evenodd"/>`;
    $('qr').innerHTML = `<g fill="#0B1D3A"><path d="${d}"/>${repere(0, 0)}${repere(N - 7, 0)}${repere(0, N - 7)}</g>`;
  })();

  // ── Deux films, que le défilement fait avancer image par image.
  //    A : la sortie d'avion. C : les figures, dans la continuité. B : le posé, téléphone tendu.
  //    Les images ne partent pas toutes en même temps : la sortie d'avion d'abord (c'est
  //    elle qu'on voit en arrivant), puis les figures, puis le posé, six à la fois.
  //    SUR TÉLÉPHONE, UN FILM PLUS LÉGER. 169 images de 1280 × 720 pèsent plus de
  //    600 Mo une fois décodées : un iPhone vide alors l'onglet ou laisse le canevas
  //    noir. Là, une image sur deux en 768 × 432 (2 Mo à télécharger au lieu de 7).
  const leger = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  interface Film { im: HTMLImageElement[]; src: string[]; de: number; a: number }
  const film3 = (dossier: string, nb: number, de: number, a: number): Film => ({
    im: Array.from({ length: nb }, () => new Image()),
    src: Array.from({ length: nb }, (_, i) => `/landing/${leger ? 'm/' : ''}${dossier}/${String(i).padStart(3, '0')}.webp`),
    de, a,
  });
  const A = film3('f', leger ? 31 : 60, 0.00, 0.20);
  const C = film3('c', leger ? 25 : 48, 0.20, 0.595);   // les figures : loop avant puis vrille
  const B = film3('p', leger ? 31 : 61, 0.645, 0.86);
  const file: [HTMLImageElement, string][] = [A, C, B].flatMap(f => f.im.map((im, i) => [im, f.src[i]] as [HTMLImageElement, string]));
  let arrete = false;
  const suivante = () => {
    const x = file.shift();
    if (!x || arrete) return;
    x[0].onload = x[0].onerror = suivante;
    x[0].src = x[1];
  };
  const BASCULE = 0.625;                       // passage du ciel au sol, dans un voile de nuage
  const ecran = $('ecran') as unknown as HTMLCanvasElement, ctx = ecran.getContext('2d');
  if (leger) { ecran.width = 768; ecran.height = 432; }
  let affichee = '', posA = 0, posB = 0, posC = 0;
  // FONDU ENTRE DEUX IMAGES. Le film n'a que quelques dizaines d'images pour
  // plusieurs écrans de défilement : affichées une à une, le mouvement saute.
  // On peint donc l'image d'avant, puis celle d'après par-dessus, d'autant plus
  // opaque qu'on s'en approche — le passage de l'une à l'autre devient continu.
  const prete = (im?: HTMLImageElement) => !!im && im.complete && im.naturalWidth > 0;
  function peindre(film: Film, pos: number) {
    if (!ctx) return;
    let k = Math.floor(pos); const suiv = film.im[k + 1];
    let part = calme ? 0 : Math.round((pos - k) * 16) / 16;
    while (k > 0 && !prete(film.im[k])) { k--; part = 0; }
    if (!prete(film.im[k])) return;
    if (part > 0 && !prete(suiv)) part = 0;
    const cle = `${film.src[k]}|${part}`;
    if (cle === affichee) return;
    ctx.globalAlpha = 1; ctx.drawImage(film.im[k], 0, 0, ecran.width, ecran.height);
    if (part > 0) { ctx.globalAlpha = part; ctx.drawImage(suiv, 0, 0, ecran.width, ecran.height); ctx.globalAlpha = 1; }
    affichee = cle;
  }
  A.im[0].addEventListener('load', () => peindre(A, 0));
  for (let i = 0; i < 6; i++) suivante();

  const cartes = [...racine.querySelectorAll<HTMLElement>('.carte')].map(e => ({ e, de: Number(e.dataset.de), a: Number(e.dataset.a), g: e.classList.contains('g') }));
  const chute = $('chute'), film = $('film'), cadre = $('cadre'), scene = $('scene');
  let progres = 0;
  function lire() {
    const r = chute.getBoundingClientRect();
    // La hauteur de la SCÈNE, pas celle de la fenêtre : sur téléphone, la barre
    // d'adresse qui se replie change `innerHeight` et faisait sauter l'image.
    progres = borne(-r.top / Math.max(1, r.height - scene.clientHeight), 0, 1);
  }

  let rafId = 0, dernier = 0;
  function image(temps: number) {
    const large = !etroit.matches;
    // L'amorti se compte en TEMPS, pas en images : à 0,18 par image, un
    // téléphone qui n'affiche que 10 images par seconde mettait plusieurs
    // secondes à rattraper le doigt. Là, le film rejoint sa cible en un quart
    // de seconde environ, quelle que soit la cadence de l'appareil.
    const dt = Math.min(250, dernier ? temps - dernier : 16); dernier = temps;
    const amorti = calme ? 1 : 1 - Math.exp(-dt / 85);
    posA += (borne((progres - A.de) / (A.a - A.de), 0, 1) * (A.im.length - 1) - posA) * amorti;
    posC += (borne((progres - C.de) / (C.a - C.de), 0, 1) * (C.im.length - 1) - posC) * amorti;
    posB += (borne((progres - B.de) / (B.a - B.de), 0, 1) * (B.im.length - 1) - posB) * amorti;
    const sol = progres >= BASCULE;
    if (sol) peindre(B, posB); else if (progres >= C.de && posA > A.im.length - 1.6) peindre(C, posC); else peindre(A, posA);

    // Le cadre couvre toute la zone en gardant les proportions du film (16:9).
    const W = film.clientWidth, H = film.clientHeight;
    const cw = Math.max(W, H * 16 / 9), ch = cw * 9 / 16;
    // Sur écran étroit, on ne voit qu'une tranche de l'image : on la cale sur le
    // parachutiste (repéré dans le film), puis, au sol, entre son visage et le
    // téléphone qu'il tend.
    const leve = lisse(borne((posB / (B.im.length - 1) - 0.55) / 0.3, 0, 1));
    const visee = large ? 0.5 : sol ? 0.5 + leve * 0.04 : progres < C.de ? 0.47 + 0.03 * (posA / (A.im.length - 1)) : 0.48;
    const gauche = borne(W / 2 - cw * visee, W - cw, 0);
    cadre.style.width = cw + 'px'; cadre.style.height = ch + 'px';
    $('tel').style.setProperty('--u', (cw * 0.1343 / 100).toFixed(3) + 'px');
    cadre.style.left = gauche + 'px'; cadre.style.top = ((H - ch) / 2) + 'px';

    const souffle = calme ? 0 : Math.sin(temps / 1900) * 0.35;
    if (!sol) {
      // Le film fini, la vue large glisse : le parachutiste part à droite, les fonctions arrivent à gauche.
      const vue = lisse(borne((progres - A.a * 0.8) / 0.09, 0, 1));
      const lent = borne((progres - A.a) / (C.a - A.a), 0, 1);
      cadre.style.transformOrigin = '50% 50%';
      cadre.style.transform = `translate3d(${(large ? vue * 13 : 0).toFixed(2)}%, ${(souffle - lent * 2).toFixed(2)}%, 0) scale(${(large ? 1.04 + vue * 0.2 + lent * 0.22 : 1.02 + lent * 0.06).toFixed(4)})`;
    } else {
      // Au sol : une fois le téléphone tendu, on s'en approche.
      const pres = lisse(borne((progres - B.a) / (1 - B.a), 0, 1));
      cadre.style.transformOrigin = '67% 46%';
      cadre.style.transform = `translate3d(${(large ? pres * 4 : 0).toFixed(2)}%, 0, 0) scale(${(1.02 + pres * (large ? 0.5 : 0.08)).toFixed(4)})`;
    }
    // Le passeport ne s'affiche que sur la dernière image, là où l'écran a été repéré.
    $('tel').style.opacity = sol ? lisse(borne((posB - (B.im.length - 2.2)) / 1.2, 0, 1)).toFixed(3) : '0';
    $('brume').style.opacity = (Math.max(0, 1 - Math.abs(progres - BASCULE) / 0.03) * 0.95).toFixed(3);

    let og = 0, od = 0;
    cartes.forEach(c => {
      const entree = lisse(borne((progres - c.de) / 0.022, 0, 1));
      const sortie = lisse(borne((c.a - progres) / 0.022, 0, 1));
      const vis = Math.min(entree, sortie);
      c.e.style.opacity = vis.toFixed(3);
      c.e.style.pointerEvents = vis > 0.6 ? 'auto' : 'none';
      const dy = (1 - entree) * 26 - (1 - sortie) * 26;
      c.e.style.transform = large ? `translateY(calc(-50% + ${dy.toFixed(1)}px))` : `translateY(${dy.toFixed(1)}px)`;
      if (c.g) og = Math.max(og, vis); else od = Math.max(od, vis);
    });
    $('ombreG').style.opacity = og.toFixed(3);
    $('ombreD').style.opacity = od.toFixed(3);

    // L'altimètre. Près de l'avion on ne perd presque rien : 50 m le temps de la sortie.
    //   Puis la chute libre jusqu'à 1 500 m, l'ouverture, et la descente sous voile.
    const entre = (p: number, p0: number, p1: number, a0: number, a1: number) => a0 + (a1 - a0) * borne((p - p0) / (p1 - p0), 0, 1);
    const alt = progres < A.a ? 4000 - 50 * Math.pow(progres / A.a, 2)
              : progres < 0.585 ? entre(progres, A.a, 0.585, 3950, 1500)
              : !sol ? entre(progres, 0.585, BASCULE, 1500, 250)
              : entre(progres, BASCULE, B.de + 0.03, 250, 0);
    $('metres').textContent = (Math.round(alt / 10) * 10).toLocaleString('fr-FR') + ' m';
    $('phase').textContent = progres < 0.10 ? "Sortie d'avion" : progres < 0.585 ? 'Chute libre' : alt > 0 ? 'Sous voile' : 'Posé';
    // Sur écran étroit, l'altimètre s'efface quand le téléphone se lève : il passerait dessus.
    (racine.querySelector('.alti') as HTMLElement).style.opacity = large ? '' : (1 - leve).toFixed(2);
    $('jauge').style.height = ((1 - alt / 4000) * 100).toFixed(1) + '%';
    rafId = requestAnimationFrame(image);
  }

  addEventListener('scroll', lire, { passive: true });
  addEventListener('resize', lire);
  lire();
  rafId = requestAnimationFrame(image);
  return () => {
    arrete = true;
    cancelAnimationFrame(rafId);
    removeEventListener('scroll', lire);
    removeEventListener('resize', lire);
  };
}
