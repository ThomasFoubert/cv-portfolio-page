/* CV portfolio par cible — page publique.
 * Lit le CV envoyé par le tableur (Apps Script) ou, avec #demo, la démo fictive.
 * Garde une copie locale pour s'ouvrir tout de suite, puis se met à jour.
 */
(function () {
  "use strict";

  var MEMOIRE = "cv_portfolio";
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var S = { data: null, cible: "tous", demo: /(^|[#&])demo\b/.test(location.hash) };

  // ── Outils ────────────────────────────────────────────────────────────────
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function lienSur(u) {
    u = String(u || "").trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : "";
  }
  function tags(o) {
    return String(o.tags_cibles || "").toLowerCase().split(/[,;\s]+/).filter(Boolean);
  }
  function pourCible(o) {
    if (S.cible === "tous") return true;
    var t = tags(o);
    return t.indexOf("tous") >= 0 || t.indexOf(S.cible) >= 0;
  }
  function trier(liste) {
    return liste
      .map(function (o, i) { return { o: o, i: i, r: parseFloat(o.ordre) }; })
      .sort(function (a, b) {
        var ra = isNaN(a.r) ? 1e9 : a.r, rb = isNaN(b.r) ? 1e9 : b.r;
        return ra - rb || a.i - b.i;
      })
      .map(function (x) { return x.o; });
  }
  function choisir(liste) { return trier((liste || []).filter(pourCible)); }
  function date(t) {
    var m = /^(\d{1,2})\/(\d{4})$/.exec(String(t || "").trim());
    if (m && +m[1] >= 1 && +m[1] <= 12) return MOIS[+m[1] - 1] + " " + m[2];
    return String(t || "").trim();
  }
  function periode(o) {
    var d = date(o.debut), f = date(o.fin);
    if (d && !f) return d + " – aujourd’hui";
    if (d && f && d === f) return d;
    return [d, f].filter(Boolean).join(" – ");
  }

  // ── Données ───────────────────────────────────────────────────────────────
  function urlApi() {
    var brut = String((window.CV_CONFIG || {}).api || "").trim();
    var m = /\/macros\/(?:a\/[^/]+\/)?s\/([A-Za-z0-9_-]{20,})\/exec\b/.exec(brut) || /^([A-Za-z0-9_-]{20,})$/.exec(brut);
    if (m) return "https://script.google.com/macros/s/" + m[1] + "/exec";
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(brut)) return brut; // essais locaux
    return "";
  }

  function lireMemoire() {
    try { var d = JSON.parse(localStorage.getItem(MEMOIRE)); return d && d.ok ? d : null; } catch (e) { return null; }
  }
  function garder(d) {
    try { localStorage.setItem(MEMOIRE, JSON.stringify(d)); } catch (e) {}
  }

  function charger() {
    lireCible();
    if (S.demo) {
      bandeau("DÉMO · données fictives");
      return fetch("demo.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(installer, erreur);
    }
    var api = urlApi();
    if (!api) { vide("Ce CV arrive bientôt."); return; }
    var memo = lireMemoire();
    if (memo) installer(memo);
    return fetch(api, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error("réponse");
        garder(d);
        installer(d);
      })
      .catch(function () { if (!memo) erreur(); });
  }

  function installer(d) {
    S.data = d || {};
    var codes = (S.data.cibles || []).map(function (c) { return c.code; });
    if (S.cible !== "tous" && codes.indexOf(S.cible) < 0) S.cible = "tous";
    afficher();
  }

  // ── Cible (?cible=crise) ──────────────────────────────────────────────────
  function lireCible() {
    var m = /[?&]cible=([a-z0-9_-]+)/i.exec(location.search);
    S.cible = m ? m[1].toLowerCase() : "tous";
  }
  function changerCible(code) {
    if (code === S.cible) return;
    S.cible = code;
    var q = code === "tous" ? "" : "?cible=" + encodeURIComponent(code);
    try { history.replaceState(null, "", location.pathname + q + location.hash); } catch (e) {}
    afficher();
    window.scrollTo(0, 0);
  }

  // ── Affichage ─────────────────────────────────────────────────────────────
  function bandeau(t) {
    var b = document.getElementById("bandeau");
    b.textContent = t;
    b.hidden = false;
  }
  function vide(t) {
    document.getElementById("barre").hidden = true;
    document.getElementById("cv").innerHTML = '<p class="vide">' + esc(t) + "</p>";
  }
  function erreur() { vide("Le CV ne peut pas s’afficher pour le moment. Réessaie dans un instant."); }

  function afficher() {
    var d = S.data, id = d.identite || {};
    var cibles = d.cibles || [];
    var cible = cibles.filter(function (c) { return c.code === S.cible; })[0] || cibles.filter(function (c) { return c.code === "tous"; })[0] || {};
    var general = cibles.filter(function (c) { return c.code === "tous"; })[0] || {};
    var titre = cible.titre_affiche || general.titre_affiche || "";
    var accroche = cible.accroche || general.accroche || "";
    var nom = [id.prenom, id.nom].filter(Boolean).join(" ");

    // Barre des cibles
    var barre = document.getElementById("barre");
    var liste = cibles.slice();
    if (!liste.some(function (c) { return c.code === "tous"; })) liste.unshift({ code: "tous", libelle: "Général" });
    document.getElementById("cibles").innerHTML = liste.map(function (c) {
      var lib = c.code === "tous" ? "Général" : (c.libelle || c.code);
      return '<button type="button" role="tab" data-cible="' + esc(c.code) + '" aria-selected="' + (c.code === S.cible) + '">' + esc(lib) + "</button>";
    }).join("");
    barre.hidden = liste.length < 2 && !S.demo;

    var h = [];
    h.push('<span class="trait t1"></span><span class="trait t2"></span><span class="trait t3"></span><span class="trait t4"></span>');
    h.push('<header class="tete"><h1>' + esc(nom || "CV") + "</h1>");
    if (titre) h.push('<p class="titre">' + esc(titre) + "</p>");
    if (accroche) h.push('<p class="accroche">' + esc(accroche) + "</p>");
    var coord = [];
    if (id.ville) coord.push("<span>📍 " + esc(id.ville) + "</span>");
    var li = lienSur(id.linkedin);
    if (li) coord.push('<a href="' + esc(li) + '" rel="noopener" target="_blank">LinkedIn</a>');
    var pf = lienSur(id.portfolio);
    if (pf) coord.push('<a href="' + esc(pf) + '" rel="noopener" target="_blank">' + esc(pf.replace(/^https:\/\//, "").replace(/\/$/, "")) + "</a>");
    if (coord.length) h.push('<div class="coord">' + coord.join("") + "</div>");
    h.push("</header>");

    var exps = choisir(d.experiences);
    var reals = choisir(d.realisations);
    var pro = exps.filter(function (e) { return !/associ|b[ée]n[ée]vol/i.test(e.type || ""); });
    var asso = exps.filter(function (e) { return /associ|b[ée]n[ée]vol/i.test(e.type || ""); });
    var rattachees = {};
    exps.forEach(function (e) { rattachees[e.id] = true; });

    var droite = [], gauche = [];
    if (pro.length) droite.push("<h2>Expériences professionnelles</h2>" + pro.map(function (e) { return exp(e, reals); }).join(""));
    if (asso.length) droite.push("<h2>Engagements associatifs</h2>" + asso.map(function (e) { return exp(e, reals); }).join(""));

    var libres = reals.filter(function (r) { return !rattachees[r.exp_id]; });
    if (libres.length) droite.push("<h2>Réalisations</h2><ul class=\"faits\">" + libres.map(fait).join("") + "</ul>");

    var forms = choisir(d.formations);
    if (forms.length) gauche.push("<h2>Formation</h2>" + forms.map(function (f) {
      return '<div class="item"><h3>' + esc(f.diplome) + "</h3>" +
        ((f.niveau || f.etablissement) ? '<div class="niv">' + esc([f.niveau, f.etablissement].filter(Boolean).join(" | ")) + "</div>" : "") +
        (f.description ? "<p>" + esc(f.description) + "</p>" : "") +
        '<span class="quand">' + esc(periode(f)) + "</span></div>";
    }).join(""));

    var comps = choisir(d.competences);
    if (comps.length) {
      var groupes = [], parCat = {};
      comps.forEach(function (c) {
        var k = c.categorie || "Compétences";
        if (!parCat[k]) { parCat[k] = []; groupes.push(k); }
        parCat[k].push(c);
      });
      gauche.push('<h2>Compétences clés</h2><ul class="nuage">' + groupes.map(function (k) {
        return (groupes.length > 1 ? '<li class="cat">' + esc(k) + "</li>" : "") + parCat[k].map(function (c, i) {
          return '<li class="g' + (i < 2 ? 1 : i < 5 ? 2 : 3) + '">' + esc(c.competence) + (c.niveau ? " · " + esc(c.niveau) : "") + "</li>";
        }).join("");
      }).join("") + "</ul>");
    }

    if (droite.length || gauche.length) h.push('<div class="grille"><div class="colg">' + gauche.join("") + '</div><div class="cold">' + droite.join("") + "</div></div>");
    if (!exps.length && !forms.length && !comps.length) h.push('<p class="vide">Rien à afficher pour cette version.</p>');
    h.push('<p class="pied">Version ' + esc(cible.libelle || "générale") + "</p>");

    document.getElementById("cv").innerHTML = h.join("");
    document.title = (nom ? nom + " · " : "") + "CV" + (S.cible !== "tous" && cible.libelle ? " " + cible.libelle : "");
  }

  function exp(e, reals) {
    var siens = reals.filter(function (r) { return r.exp_id === e.id; });
    var asso = /associ|b[ée]n[ée]vol/i.test(e.type || "");
    return '<div class="item' + (asso ? " asso" : "") + '"><h3>' + esc(e.intitule) + "</h3>" +
      '<div class="ou">' + esc([e.structure, e.lieu].filter(Boolean).join(" | ")) + "</div>" +
      (e.description ? "<p>" + esc(e.description) + "</p>" : "") +
      (e.resultat_chiffre ? '<span class="chiffre">' + esc(e.resultat_chiffre) + "</span>" : "") +
      (siens.length ? '<ul class="faits">' + siens.map(fait).join("") + "</ul>" : "") +
      '<span class="quand">' + esc(periode(e)) + "</span></div>";
  }

  function fait(r) {
    var preuve = lienSur(r.preuve_lien);
    return "<li><strong>" + esc(r.titre) + "</strong>" +
      (r.resultat_chiffre ? '<span class="chiffre">' + esc(r.resultat_chiffre) + "</span>" : "") +
      (r.description ? " — " + esc(r.description) : "") +
      (preuve ? ' <a href="' + esc(preuve) + '" rel="noopener" target="_blank">voir</a>' : "") + "</li>";
  }

  // ── Événements ────────────────────────────────────────────────────────────
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-cible]");
    if (b) changerCible(b.getAttribute("data-cible"));
    if (ev.target.closest("#pdf")) window.print();
  });
  window.addEventListener("hashchange", function () { location.reload(); });

  charger();
})();
