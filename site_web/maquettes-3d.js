// Scene 3D commune aux kits Technologie Services (dec. 2026, demande de l'utilisateur : les deux variantes au choix).
// Quand le programme utilise la pergola ET le portail, la section « Maquettes » de Peripheriques remplace leurs deux vues :
//   - decor « Table »  : les deux kits poses cote a cote sur un plan de travail, chacun a sa taille (variante A) ;
//   - decor « Jardin » : le portail agrandi a l'entree de la terrasse, sur une pelouse (variante B).
// Les legendes et le curseur « Pluie » restent dans les sections Pergola et Portail (seule leur vue 3D est masquee).
// Les maquettes viennent de pergola-3d.js et portail-3d.js (window.EB_kits) ; leur etat suit window.pergola3D / portail3D.
// API : window.maquettes3D.reevaluer()  (apres un changement de la classe .replie de la section, un.js)
(function () {
    'use strict';
    const CLE_DECOR = 'maquettes3dDecor';
    let api = null, echec = false;
    let decor = 'table';
    try { if (localStorage.getItem(CLE_DECOR) === 'jardin') decor = 'jardin'; } catch (e) { /* stockage indisponible */ }

    // Hauteur du dessous de la pergola (socle) : le plan de travail et la pelouse sont a ce niveau.
    const Y_SOL = -0.53;
    const DECORS = {
        // Variante A : kits a leur taille relative (le portail est plus petit que la pergola)
        table: { pergola: { x: -2.6, z: 0, r: 0, e: 1 }, portail: { x: 4.6, z: 0.4, r: 0, e: 0.62 },
                 cam: [3.2, 9.6, 15.0], cible: [1.0, 0.4, 0] },
        // Variante B : portail « reel » (portail-3d.js, options.reel), agrandi et tourne d'un demi-tour : ferme, le vantail
        // barre l'allee dans l'alignement de la haie ; son boitier sert de pilier cote exterieur ; il s'ouvre vers le jardin.
        jardin: { pergola: { x: -3.6, z: 0, r: 0, e: 1 }, portail: { x: 4.6, z: -1.6, r: Math.PI, e: 1.1 },
                  cam: [1.0, 11.0, 13.5], cible: [-0.4, 0.2, -1.6] },
    };

    function construire(box) {
        const v = window.EB_vue3D.creerVue(box, { cam: DECORS[decor].cam, cible: DECORS[decor].cible, dmin: 6, dmax: 28, hemi: 0.62,
            soleil: [7, 13, 6, 1.05], ombre: 10, cibleSoleil: [1, 0, 0] });
        const THREE = v.THREE;
        // Un portail par decor : mouvement du kit sur la table, « vrai portail » dans le jardin
        const pergola = window.EB_kits.pergola(THREE);
        const portails = { table: window.EB_kits.portail(THREE), jardin: window.EB_kits.portail(THREE, { reel: true }) };
        v.scene.add(pergola.groupe, portails.table.groupe, portails.jardin.groupe);
        v.surImage(pergola.etape); v.surImage(portails.table.etape); v.surImage(portails.jardin.etape);
        pergola.appliquerLeds();

        const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));
        const add = (g, m, x, y, z, par) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
        function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
        let graine = 5;
        const alea = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };

        // ---- Decor « Table » : plan de travail en bois clair sur pieds ----
        const table = new THREE.Group(); v.scene.add(table);
        const plateau = tex(512, 256, (g, w, h) => { g.fillStyle = '#c99a62'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,75,35,.3)';
            for (let i = 0; i < 40; i++) { g.beginPath(); const y = alea() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 6, w * .6, y - 6, w, y + 2); g.stroke(); } });
        add(new THREE.BoxGeometry(17, 0.35, 9.5), std({ map: plateau, roughness: 0.7 }), 0.9, Y_SOL - 0.175, 0.2, table);
        [[-7.2, -4.2], [-7.2, 4.6], [9, -4.2], [9, 4.6]].forEach(([x, z]) => add(new THREE.BoxGeometry(0.4, 3, 0.4), std({ color: 0x6b4a33 }), x, Y_SOL - 1.85, z, table));

        // ---- Decor « Jardin » : pelouse, allee de gravier du portail a la terrasse, haies et massifs ----
        const jardin = new THREE.Group(); v.scene.add(jardin);
        const herbe = tex(512, 512, (g, w, h) => { g.fillStyle = '#4f7d3a'; g.fillRect(0, 0, w, h);
            for (let i = 0; i < 2500; i++) { g.fillStyle = alea() < 0.5 ? 'rgba(90,140,60,.6)' : 'rgba(60,100,40,.6)'; g.fillRect(alea() * w, alea() * h, 2, 5); } });
        herbe.wrapS = herbe.wrapT = THREE.RepeatWrapping; herbe.repeat.set(6, 6);
        const pelouse = add(new THREE.CircleGeometry(15, 64), std({ map: herbe, roughness: 1 }), 1, Y_SOL - 0.01, 0, jardin);
        pelouse.rotation.x = -Math.PI / 2; pelouse.castShadow = false;
        const gravier = tex(256, 256, (g, w, h) => { g.fillStyle = '#cbbfa8'; g.fillRect(0, 0, w, h);
            for (let i = 0; i < 1800; i++) { g.fillStyle = alea() < 0.5 ? '#b3a68e' : '#e0d7c4'; g.fillRect(alea() * w, alea() * h, 3, 3); } });
        gravier.wrapS = gravier.wrapT = THREE.RepeatWrapping; gravier.repeat.set(5, 1);
        // Allee : passe par l'entree (vantail ferme entre z = -3,75 et -5,7) et continue hors du jardin
        const allee = add(new THREE.PlaneGeometry(10.5, 1.7), std({ map: gravier, roughness: 1 }), 2.6, Y_SOL, -4.75, jardin);
        allee.rotation.x = -Math.PI / 2; allee.castShadow = false;
        const haie = std({ color: 0x2f5e2c, roughness: 0.95 });
        // Haie le long de x = 1,6 : entree fermee par le vantail (z = -3,75 a -5,7), boitier du portail en pilier (z = -3,3 a 0,3)
        add(new THREE.BoxGeometry(0.6, 0.7, 3.4), haie, 1.55, Y_SOL + 0.35, -7.6, jardin);
        add(new THREE.BoxGeometry(0.6, 0.7, 5.4), haie, 1.55, Y_SOL + 0.35, 3.3, jardin);
        [[-7.4, 4.0], [-7.6, -4.2], [-0.8, 4.2], [-2.6, -6.6], [0.4, 5.6]].forEach(([x, z]) => {
            const b = add(new THREE.SphereGeometry(0.55 + alea() * 0.3, 14, 10), haie, x, Y_SOL + 0.35, z, jardin); b.scale.y = 0.75; });
        [[0.6, 3.4, 0xe0607e], [-0.8, 5.0, 0xf2c14e], [-6.6, 3.4, 0xe0607e]].forEach(([x, z, c]) => {
            for (let i = 0; i < 6; i++) add(new THREE.SphereGeometry(0.09, 8, 6), std({ color: c, roughness: 0.6 }), x + (alea() - 0.5) * 0.7, Y_SOL + 0.62, z + (alea() - 0.5) * 0.5, jardin); });

        function placer(k, p, yBas) { k.groupe.position.set(p.x, yBas, p.z); k.groupe.rotation.y = p.r; k.groupe.scale.setScalar(p.e); }
        function choisir(d, recadrer) {
            decor = d;
            const D = DECORS[d];
            table.visible = d === 'table'; jardin.visible = d === 'jardin';
            v.scene.background.setHex(d === 'jardin' ? 0x9fc3df : 0x1b1e24);
            placer(pergola, D.pergola, 0);
            portails.table.groupe.visible = d === 'table'; portails.jardin.groupe.visible = d === 'jardin';
            // Le dessous des plaques du portail (y = 0,05 dans son groupe) pose sur le plan de travail ou la pelouse
            placer(portails[d], D.portail, Y_SOL - 0.05 * D.portail.e);
            if (recadrer) { v.cam.position.set(D.cam[0], D.cam[1], D.cam[2]); v.ctl.target.set(D.cible[0], D.cible[1], D.cible[2]); v.ctl.update(); }
        }
        choisir(decor, false);
        return { demarrer: v.demarrer, choisir, anglePortail: () => portails[decor].angle(),
                 boitierOpaque: o => { portails.table.boitierOpaque(o); portails.jardin.boitierOpaque(o); } };
    }

    // Choix du decor : deux boutons groupes en haut a gauche de la vue (aria-pressed sur le decor actif)
    function boutonsDecor(box) {
        const tr = t => (window.tr ? window.tr(t) : t);
        const groupe = document.createElement('div');
        groupe.className = 'vue3d-decor'; groupe.setAttribute('role', 'group'); groupe.setAttribute('aria-label', tr('Décor de la scène'));
        const boutons = [['table', 'Table'], ['jardin', 'Jardin']].map(([id, nom]) => {
            const b = document.createElement('button');
            b.type = 'button'; b.textContent = tr(nom); b.dataset.decor = id;
            b.title = tr(id === 'table' ? 'Les deux kits sur une table' : 'Le portail à l\'entrée du jardin');
            b.addEventListener('click', () => {
                if (api) api.choisir(id, true);
                try { localStorage.setItem(CLE_DECOR, id); } catch (e) { /* stockage indisponible */ }
                majBoutons();
            });
            groupe.appendChild(b); return b;
        });
        const majBoutons = () => boutons.forEach(b => b.setAttribute('aria-pressed', b.dataset.decor === decor ? 'true' : 'false'));
        majBoutons();
        box.appendChild(groupe);
    }

    let evaluer = () => {};
    function preparer() {
        const box = document.getElementById('grove-maquettes-3d');
        if (!box) return;
        const section = box.closest('.grove-bloc');
        if (!window.THREE || !window.THREE.OrbitControls || !window.EB_vue3D || !window.EB_vue3D.webglDisponible()
            || !window.EB_kits || !window.EB_kits.pergola || !window.EB_kits.portail || !window.IntersectionObserver) { echec = true; return; }
        let visible = false;
        evaluer = () => {
            const montree = section && !section.classList.contains('replie');
            if (montree && visible && !api && !echec) {
                try {
                    api = construire(box);
                    box.hidden = false;
                    const aide = document.getElementById('grove-maquettes-3d-aide'); if (aide) aide.hidden = false;
                    boutonsDecor(box);
                    window.EB_kits.boutonBoitier(box, o => api.boitierOpaque(o));
                    window.maquettes3D.agrandir = window.EB_vue3D.preparerAgrandissement(box, {
                        poignee: document.getElementById('grove-maquettes-3d-poignee'), cle: 'maquettes3dHauteur' });
                } catch (e) { echec = true; console.warn('Scène 3D commune indisponible :', e); box.hidden = true; return; }
            }
            if (api) api.demarrer(montree && visible);
        };
        const obs = new IntersectionObserver(entrees => { visible = entrees.some(e => e.isIntersecting); evaluer(); });
        obs.observe(section || box);
        document.addEventListener('visibilitychange', () => evaluer());
    }

    window.maquettes3D = {
        // La scene commune n'existe que si WebGL et les deux maquettes sont disponibles (sinon : vues separees)
        disponible: () => !echec && !!(window.THREE && window.EB_kits && window.EB_kits.pergola && window.EB_kits.portail
            && window.EB_vue3D && window.EB_vue3D.webglDisponible()),
        reevaluer: () => evaluer(),
        actif: () => !!api,
        decor: () => decor,
        anglePortail: () => (api ? api.anglePortail() : 0),
        choisir(d) { if (DECORS[d]) { if (api) api.choisir(d, true); else decor = d; } },
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preparer); else preparer();
})();
