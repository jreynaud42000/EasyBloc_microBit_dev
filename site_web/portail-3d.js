// Vue 3D du kit portail a bras articule Technologie Services (dec. 2026, variante B validee : boitier semi-transparent),
// panneau Peripheriques > Portail. Three.js r128 local (lib/three) ; agrandissement commun (pergola-3d.js : EB_vue3D).
// Chaine de transmission : servomoteur -> pignon (16 dents) -> secteur dente -> bras -> biellette -> vantail.
// API : window.portail3D.maj(angle)  (angle du servomoteur, 0 = ferme, 175 = ouvert)
// La scene n'est construite qu'a la premiere apparition de la section ; l'animation tourne seulement quand elle est visible.
(function () {
    'use strict';
    let angleCible = 0;
    let api = null, echec = false;
    const R_PIGNON = 0.3, R_SECTEUR = 1.0;            // rayons primitifs (rapport 0,3 : le secteur tourne ~3 fois moins)
    const OUVERTURE_VANTAIL = 90;                       // degres du vantail quand le servomoteur est a 175 deg (estimation)

    function construire(box) {
        const THREE = window.THREE;
        const W = () => Math.max(1, box.clientWidth), H = () => Math.max(1, box.clientHeight);
        const R = new THREE.WebGLRenderer({ antialias: true });
        R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(W(), H()); R.shadowMap.enabled = true;
        R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping;
        R.domElement.setAttribute('aria-hidden', 'true');
        box.appendChild(R.domElement);
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1e24);
        const cam = new THREE.PerspectiveCamera(38, W() / H(), 0.1, 100); cam.position.set(1.2, 7.6, 7.4);
        const ctl = new THREE.OrbitControls(cam, R.domElement); ctl.target.set(0.4, 0.8, 0.3); ctl.enableDamping = true;
        ctl.maxPolarAngle = 1.5; ctl.minDistance = 4; ctl.maxDistance = 16; ctl.enablePan = false; ctl.update();
        scene.add(new THREE.HemisphereLight(0xe6eeff, 0x4a3c2c, 0.65));
        const sun = new THREE.DirectionalLight(0xfff1d6, 1.0); sun.position.set(5, 9, 4); sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.add(sun);

        let graine = 11;
        const alea = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
        function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
        const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8 }, o));
        const add = (g, m, x, y, z, par) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (par || scene).add(o); return o; };
        const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
        const boisTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#e2bf8c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,110,60,.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); const y = alea() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 8, w * .6, y - 8, w, y + 3); g.stroke(); } });
        const bois = std({ map: boisTex, roughness: 0.75 });
        const boisFonce = std({ map: boisTex, color: 0xc8a070, roughness: 0.75 });
        // Pieces mobiles plus foncees que les plaques, pour bien les distinguer vues de dessus
        const boisMobile = std({ map: boisTex, color: 0xb0743a, roughness: 0.7 });
        const laiton = std({ color: 0xc9a227, metalness: 0.7, roughness: 0.35 });
        const acier = std({ color: 0xc8ccd2, metalness: 0.8, roughness: 0.3 });
        const blanc = std({ color: 0xf2f2f2, roughness: 0.5 });

        // Sol
        const sol = new THREE.Mesh(new THREE.CircleGeometry(6, 48), std({ color: 0x101216, roughness: 1 }));
        sol.rotation.x = -Math.PI / 2; sol.position.y = -0.02; sol.receiveShadow = true; scene.add(sol);

        // Deux plaques en bois avec leur languette (cote vantail), entretoises en laiton
        const Y_BAS = 0.05, Y_HAUT = 0.6, EP = 0.06;
        function plaque(y) {
            const f = new THREE.Shape();
            f.moveTo(-2, -1.8); f.lineTo(2, -1.8); f.lineTo(2, 1.1); f.lineTo(2.7, 1.1); f.lineTo(2.7, 1.8); f.lineTo(-2, 1.8); f.closePath();
            const g = new THREE.ExtrudeGeometry(f, { depth: EP, bevelEnabled: false }); g.rotateX(Math.PI / 2);
            const m = add(g, bois, 0, y + EP, 0); return m;
        }
        plaque(Y_BAS); plaque(Y_HAUT);
        [[-1.8, -1.6], [-1.8, 1.6], [1.8, -1.6]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.07, 0.07, Y_HAUT - Y_BAS, 6), laiton, x, (Y_BAS + Y_HAUT) / 2 + EP / 2, z));
        const yDessus = Y_HAUT + EP;

        // Engrenages : profil a dents, extrude puis couche dans le plan horizontal
        function profilDents(r, n, h, a0, a1) {
            const pts = [], pas = (a1 - a0) / n;
            for (let i = 0; i < n; i++) {
                const a = a0 + i * pas;
                pts.push([a, r], [a + pas * 0.15, r + h], [a + pas * 0.5, r + h], [a + pas * 0.65, r]);
            }
            pts.push([a1, r]);
            return pts.map(([a, rr]) => new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
        }
        function engrenage(pts, mat, epaisseur) {
            const f = new THREE.Shape(pts);
            const g = new THREE.ExtrudeGeometry(f, { depth: epaisseur, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
            const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
        }
        // Servomoteur bleu (sous le pignon) et pignon de 16 dents sur son axe
        const PIGNON = new THREE.Vector3(-0.95, yDessus, -0.7), PIVOT = new THREE.Vector3(0, yDessus, 0.2);
        add(B(0.62, 0.3, 0.3), std({ color: 0x1f3fbf, roughness: 0.5 }), PIGNON.x + 0.18, yDessus + 0.15, PIGNON.z);
        add(B(0.82, 0.04, 0.3), std({ color: 0x1f3fbf, roughness: 0.5 }), PIGNON.x + 0.18, yDessus + 0.22, PIGNON.z);
        add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 16), std({ color: 0x1f3fbf, roughness: 0.5 }), PIGNON.x, yDessus + 0.35, PIGNON.z);
        const pignon = new THREE.Group(); pignon.position.set(PIGNON.x, yDessus + 0.42, PIGNON.z); scene.add(pignon);
        pignon.add(engrenage(profilDents(R_PIGNON - 0.05, 16, 0.08, 0, Math.PI * 2), boisMobile, 0.06));
        const croix = add(B(0.5, 0.02, 0.06), blanc, 0, 0.07, 0, pignon); add(B(0.06, 0.02, 0.5), blanc, 0, 0.07, 0, pignon);
        // Secteur dente (dents tournees vers le pignon) avec son bras vers le vantail, sur la vis du pivot
        const secteur = new THREE.Group(); secteur.position.set(PIVOT.x, yDessus + 0.42, PIVOT.z); scene.add(secteur);
        const versPignon = Math.atan2(-(PIGNON.z - PIVOT.z), PIGNON.x - PIVOT.x);   // angle du pignon vu du pivot (repere de la forme)
        // Arc dente : le point de contact avec le pignon glisse de versPignon a versPignon + course (le secteur tourne
        // de 175 deg x rapport) ; marge de 0,45 rad de chaque cote, pour rester engrene sur toute la course.
        const course = (175 * Math.PI / 180) * R_PIGNON / R_SECTEUR;
        const pts = profilDents(R_SECTEUR - 0.05, 30, 0.08, versPignon - 0.45, versPignon + course + 0.45);
        pts.unshift(new THREE.Vector2(0, 0));   // la forme se referme seule sur le pivot
        secteur.add(engrenage(pts, boisMobile, 0.06));
        const LONG_BRAS = 1.75, dirBras = versPignon + Math.PI;
        const bras = add(B(LONG_BRAS, 0.06, 0.16), boisMobile, Math.cos(dirBras) * LONG_BRAS / 2, 0.03, -Math.sin(dirBras) * LONG_BRAS / 2, secteur);
        bras.rotation.y = dirBras;
        add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), acier, 0, -0.2, 0, secteur);           // vis du pivot
        add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 6), acier, 0, 0.1, 0, secteur);            // ecrou
        add(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 24), bois, PIVOT.x, yDessus + 0.2, PIVOT.z); // rondelles empilees
        // Vantail (porte a barreaux et dessus arrondi), charniere verticale dans la languette
        const CHARNIERE = new THREE.Vector3(2.4, 0, 1.45);
        const vantail = new THREE.Group(); vantail.position.set(CHARNIERE.x, Y_BAS, CHARNIERE.z); scene.add(vantail);
        const fv = new THREE.Shape();
        fv.moveTo(0, 0); fv.lineTo(1.8, 0); fv.lineTo(1.8, 1.25); fv.quadraticCurveTo(0.9, 1.75, 0, 1.25); fv.closePath();
        for (let i = 0; i < 6; i++) { const t = new THREE.Path(), x = 0.2 + i * 0.25; t.moveTo(x, 0.75); t.lineTo(x + 0.14, 0.75); t.lineTo(x + 0.14, 1.28 + 0.12 * Math.sin((i + 0.5) / 6 * Math.PI)); t.lineTo(x, 1.28 + 0.12 * Math.sin((i + 0.5) / 6 * Math.PI)); t.closePath(); fv.holes.push(t); }
        const gv = new THREE.ExtrudeGeometry(fv, { depth: 0.06, bevelEnabled: false }); gv.translate(0, 0, -0.03);
        add(gv, boisFonce, 0, 0, 0, vantail);
        add(new THREE.CylinderGeometry(0.06, 0.06, Y_HAUT - Y_BAS + 0.2, 10), boisFonce, 0, (Y_HAUT - Y_BAS) / 2 + 0.05, 0, vantail);
        const LEVIER = 0.55;   // point d'attache de la biellette sur le vantail
        const biellette = add(B(1, 0.05, 0.12), boisMobile, 0, 0, 0);
        // Boitier rouge semi-transparent (variante B) avec la carte Grove et la micro:bit sur le dessus
        const rougeMat = std({ color: 0xa31f1f, roughness: 0.6, transparent: true, opacity: 0.28, depthWrite: false });
        const boitier = new THREE.Group(); scene.add(boitier);
        add(B(3.2, 1.0, 3.2), rougeMat, -0.3, yDessus + 2.0, -0.1, boitier);
        add(B(0.08, 1.5, 3.2), rougeMat, -1.86, yDessus + 0.75, -0.1, boitier);
        add(B(3.2, 1.5, 0.08), rougeMat, -0.3, yDessus + 0.75, -1.66, boitier);
        boitier.children.forEach(m => { m.castShadow = false; });
        const carte = add(B(1.7, 0.05, 1.5), std({ color: 0x23265e, roughness: 0.5 }), -0.3, yDessus + 2.53, -0.1);
        for (let i = 0; i < 4; i++) add(B(0.18, 0.14, 0.2), std({ color: 0xeeeeee }), -1.0, yDessus + 2.6, -0.65 + i * 0.36);
        add(B(1.0, 0.04, 0.8), std({ color: 0x1b1b1b, roughness: 0.5 }), 0.05, yDessus + 2.57, -0.1);
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(B(0.05, 0.02, 0.08), std({ color: 0xaa2222, emissive: 0x330000 }), -0.15 + i * 0.1, yDessus + 2.6, -0.3 + j * 0.1);
        void carte;

        const reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let angle = angleCible;
        const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
        function poser() {
            const r = angle * Math.PI / 180;
            pignon.rotation.y = r;
            secteur.rotation.y = -r * R_PIGNON / R_SECTEUR;
            // Ferme (0 deg) : vantail replie le long du bord des plaques (cote -z), comme sur la notice du kit ;
            // ouvert (175 deg) : il pivote de 90 deg vers l'exterieur (cote +x). Remarque de l'utilisateur, dec. 2026.
            const g = (1 - angle / 175) * OUVERTURE_VANTAIL * Math.PI / 180;
            vantail.rotation.y = g;
            // Biellette : du bout du bras au levier du vantail
            const a = dirBras + secteur.rotation.y;
            tmpA.set(PIVOT.x + Math.cos(a) * (LONG_BRAS - 0.08), yDessus + 0.45, PIVOT.z - Math.sin(a) * (LONG_BRAS - 0.08));
            tmpB.set(CHARNIERE.x + Math.cos(g) * LEVIER, yDessus + 0.45, CHARNIERE.z - Math.sin(g) * LEVIER);
            const lg = tmpA.distanceTo(tmpB);
            biellette.scale.set(lg, 1, 1);
            biellette.position.set((tmpA.x + tmpB.x) / 2, tmpA.y, (tmpA.z + tmpB.z) / 2);
            biellette.rotation.y = Math.atan2(-(tmpB.z - tmpA.z), tmpB.x - tmpA.x);
        }
        poser();

        let actif = false, idAnim = 0;
        function image() {
            idAnim = 0;
            if (!actif) return;
            // Vitesse d'un SG90 : environ 60 deg en 0,1 s ; ralentie ici pour que le mouvement se voie (~1 s pour 175 deg)
            const pas = reduit ? 999 : 3;
            angle += Math.max(-pas, Math.min(pas, angleCible - angle));
            poser();
            ctl.update(); R.render(scene, cam);
            idAnim = requestAnimationFrame(image);
        }
        function demarrer(oui) {
            actif = !!oui && !document.hidden;
            if (actif && !idAnim) idAnim = requestAnimationFrame(image);
        }
        function boitierOpaque(oui) {
            rougeMat.opacity = oui ? 1 : 0.28; rougeMat.transparent = !oui; rougeMat.depthWrite = !!oui; rougeMat.needsUpdate = true;
        }
        // Vue etroite et haute (panneau reduit) : on elargit l'angle vertical pour garder toute la maquette en largeur.
        const cadrer = () => { cam.aspect = W() / H(); const A0 = 1.4;
            cam.fov = cam.aspect < A0 ? 2 * Math.atan(Math.tan(19 * Math.PI / 180) * A0 / cam.aspect) * 180 / Math.PI : 38;
            cam.updateProjectionMatrix(); };
        cadrer();
        new ResizeObserver(() => { if (!box.clientWidth) return; R.setSize(W(), H()); cadrer(); }).observe(box);
        return { demarrer, boitierOpaque, angle: () => angle };
    }

    function boutonBoitier(box) {
        const tr = t => (window.tr ? window.tr(t) : t);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'vue3d-bouton vue3d-second';
        let opaque = false;
        const etiqueter = () => {
            const t = tr(opaque ? 'Boîtier : voir à travers' : 'Boîtier : opaque');
            b.textContent = tr(opaque ? 'Voir le mécanisme' : 'Boîtier opaque');
            b.title = t; b.setAttribute('aria-pressed', opaque ? 'true' : 'false');
        };
        b.addEventListener('click', () => { opaque = !opaque; if (api) api.boitierOpaque(opaque); etiqueter(); });
        etiqueter();
        box.appendChild(b);
    }

    function preparer() {
        const box = document.getElementById('grove-portail-3d');
        if (!box) return;
        if (!window.THREE || !window.THREE.OrbitControls || !window.EB_vue3D || !window.EB_vue3D.webglDisponible() || !window.IntersectionObserver) { echec = true; return; }
        let visible = false;
        const obs = new IntersectionObserver(entrees => {
            visible = entrees.some(e => e.isIntersecting);
            if (visible && !api && !echec) {
                try {
                    api = construire(box);
                    box.hidden = false;
                    const aide = document.getElementById('grove-portail-3d-aide'); if (aide) aide.hidden = false;
                    boutonBoitier(box);
                    window.portail3D.agrandir = window.EB_vue3D.preparerAgrandissement(box, {
                        poignee: document.getElementById('grove-portail-3d-poignee'), cle: 'portail3dHauteur' });
                } catch (e) { echec = true; console.warn('Vue 3D du portail indisponible :', e); box.hidden = true; return; }
            }
            if (api) api.demarrer(visible);
        });
        obs.observe(box.closest('.grove-bloc') || box);
        document.addEventListener('visibilitychange', () => { if (api) api.demarrer(visible); });
    }

    window.portail3D = {
        maj(angle) { angleCible = Math.max(0, Math.min(180, Number(angle) || 0)); },
        actif: () => !!api,
        angleAffiche: () => (api ? api.angle() : 0),
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preparer); else preparer();
})();
