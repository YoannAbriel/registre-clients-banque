import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifierErreurs } from './champs.mjs';

const web = process.argv[2];
const liste = web + '/api/clients';
const browser = await chromium.launch({ channel: 'chrome' });
const contexte = await browser.newContext({ viewport: { width: 1280, height: 800 } });
contexte.setDefaultTimeout(6000);
const api = contexte.request;
const erreurs = [];
const initial = {
  nom: 'Morel',
  prenom: 'Lina',
  email: 'lina.test@example.org',
  dateNaissance: '1994-03-02',
};
const autre = 'homonyme@example.org';
const nouvelle = 'correction@example.org';
const ids = [];
const bouton = (page, name) => page.getByRole('button', { name, exact: true });
const champ = (page, name) => page.getByLabel(name, { exact: true });
const carte = (page) => page.getByRole('dialog');
const volet = (page) => page.locator('app-coulisses');
const requetes = [];

async function ouvrir(id) {
  const page = await contexte.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('request', (req) => {
    if (req.url().startsWith(liste)) requetes.push(req.method());
  });
  await page.goto(web);
  await page.locator('#client-' + id).click();
  await page.locator('aside dd').first().waitFor();
  return page;
}

async function creer(email) {
  const reponse = await api.post(liste, { data: { ...initial, email } });
  assert.equal(reponse.status(), 201);
  const { id } = await reponse.json();
  ids.push(id);
  return id;
}

async function rouvrirAuClavier(page) {
  await bouton(page, 'Modifier').press('Enter');
  for (let i = 0; i < 5; i++) {
    await page.locator('#nom:focus').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await carte(page).getByLabel('Nom', { exact: true }).waitFor();
  }
  await bouton(page, 'Annuler').click();
}

async function choisirAutreValeur(id) {
  const page = await ouvrir(id);
  const url = liste + '/' + id;
  await bouton(page, 'Modifier').click();
  await champ(page, 'Nom').fill('Le Roy');
  const lecture = await api.get(url);
  const data = { ...initial, email: autre, nom: 'Le  Roy' };
  const headers = { 'If-Match': lecture.headers().etag };
  assert.equal((await api.put(url, { data, headers })).status(), 200);
  await bouton(page, 'Enregistrer').click();
  await bouton(page, 'Comparer les versions').click();
  const ligne = carte(page).getByRole('group', { name: 'Nom' });
  await ligne.waitFor();
  assert.deepEqual(await ligne.locator('strong').allInnerTexts(), ['Le Roy', 'Le  Roy']);
  await ligne.getByRole('radio').first().press('ArrowRight');
  await bouton(page, 'Reprendre la correction').click();
  assert.equal(await champ(page, 'Nom').inputValue(), 'Le  Roy');
  await champ(page, 'Prénom').fill('Lise');
  await bouton(page, 'Enregistrer').press('Enter');
  await bouton(page, 'Voir la fiche').waitFor();
  assert.deepEqual(await (await api.get(url)).json(), { ...data, id, prenom: 'Lise' });
}

// Une liste lente après « Voir la fiche » ne doit pas rouvrir une fiche pendant un ajout.
async function lectureTardive(id) {
  const page = await ouvrir(id);
  await bouton(page, 'Modifier').click();
  await bouton(page, 'Sous le capot').click();
  await champ(page, 'Nom').fill('Martin');
  await bouton(page, 'Enregistrer').click();
  let liberer;
  const attente = new Promise((resolve) => {
    liberer = resolve;
  });
  await page.route(
    liste,
    async (route) => {
      const response = await route.fetch();
      await attente;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const lecture = page.waitForRequest(liste);
  await bouton(page, 'Voir la fiche').click();
  await lecture;
  try {
    await bouton(page, 'Ajouter un client').click();
    await champ(page, 'Nom').fill('Roux');
    await champ(page, 'Prénom').fill('Léa');
    await champ(page, 'Adresse e-mail').fill('ajout.tardif@example.org');
    await champ(page, 'Date de naissance').fill(initial.dateNaissance);
    const creation = page.waitForResponse(liste);
    await bouton(page, 'Enregistrer').click();
    ids.push((await (await creation).json()).id);
    await bouton(page, 'Voir la liste').waitFor();
  } finally {
    liberer();
  }
  await page
    .locator('#client-' + id)
    .getByText(/Martin/)
    .waitFor();
  assert.equal(await volet(page).locator('code').innerText(), 'POST /api/clients');
}

async function reponsesPerdues(id) {
  const page = await ouvrir(id);
  const url = liste + '/' + id;
  const couperApresEcriture = () =>
    page.route(
      url,
      async (route) => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );

  await bouton(page, 'Modifier').click();
  await champ(page, 'Nom').fill(' Aubert ');
  await champ(page, 'Date de naissance').fill('2015-01-01');
  await bouton(page, 'Enregistrer').click();
  await page.locator('input[type=date]:focus[aria-invalid=true]').waitFor();
  assert.equal(await champ(page, 'Nom').inputValue(), ' Aubert ');
  await champ(page, 'Date de naissance').fill(initial.dateNaissance);
  const ancienne = await api.get(url);
  await couperApresEcriture();
  const debut = requetes.length;
  await bouton(page, 'Enregistrer').click();
  await bouton(page, 'Comparer les versions').waitFor();
  // La première relecture ne voit pas encore la modification.
  await page.route(url, (route) => route.fulfill({ response: ancienne }), { times: 1 });
  await bouton(page, 'Comparer les versions').click();
  await carte(page).getByText(/encore en cours/).waitFor();
  assert.equal(await bouton(page, 'Enregistrer').count(), 0);
  assert.equal(await champ(page, 'Nom').inputValue(), ' Aubert ');
  await bouton(page, 'Comparer les versions').click();
  await carte(page)
    .getByText(/correspond déjà/)
    .waitFor();
  assert.deepEqual(requetes.slice(debut), ['PUT', 'GET', 'GET']);
  assert.equal((await (await api.get(url)).json()).nom, 'Aubert');
  await bouton(page, 'Reprendre la correction').click();
  await bouton(page, 'Annuler').click();

  await page
    .locator('#client-' + id)
    .getByText(/Aubert/)
    .waitFor();
  await page.locator('#client-' + id).click();
  await bouton(page, 'Supprimer').click();
  await page.route(url, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await bouton(page, 'Supprimer définitivement').click();
  await carte(page)
    .getByText(/Suppression non confirmée/)
    .waitFor();
  await bouton(page, 'Relire la fiche').click();
  await carte(page).getByText(/encore en cours/).waitFor();
  assert.equal(await bouton(page, 'Supprimer définitivement').count(), 0);
  await bouton(page, 'Annuler').click();
  await page.locator('#client-' + id).click();
  await bouton(page, 'Supprimer').click();
  await couperApresEcriture();
  const suppression = requetes.length;
  await bouton(page, 'Supprimer définitivement').click();
  await bouton(page, 'Relire la fiche').click();
  await carte(page).getByText('Cette fiche n’existe plus.').waitFor();
  assert.deepEqual(requetes.slice(suppression), ['DELETE', 'GET']);
  assert.equal((await api.get(url)).status(), 404);
  await bouton(page, 'Voir la liste').click();
  await page.locator('#client-' + id).waitFor({ state: 'detached' });
}

try {
  const id = await creer(initial.email);
  const homonyme = await creer(autre);
  const url = liste + '/' + id;
  const origine = (await api.get(url)).headers().etag;
  const a = await ouvrir(id);
  const b = await ouvrir(id);
  const avant = requetes.length;
  await rouvrirAuClavier(a);
  await bouton(a, 'Modifier').click();
  assert.equal(await champ(a, 'Date de naissance').inputValue(), '1994-03-02');
  await champ(a, 'Prénom').fill('');
  await champ(a, 'Date de naissance').fill('');
  await verifierErreurs(a);
  await bouton(a, 'Enregistrer').click();
  await a.locator('#prenom:focus').waitFor();
  await verifierErreurs(a, 'prenom', 'dateNaissance');
  await champ(a, 'Prénom').fill(initial.prenom);
  await verifierErreurs(a, 'dateNaissance');
  await bouton(a, 'Enregistrer').dblclick({ delay: 70 });
  await a.locator('#dateNaissance:focus').waitFor();
  assert.equal(await champ(a, 'Adresse e-mail').inputValue(), initial.email);
  await champ(a, 'Date de naissance').fill(initial.dateNaissance);
  await verifierErreurs(a);
  await bouton(a, 'Annuler').click();
  await a.setViewportSize({ width: 850, height: 1080 });
  await bouton(a, 'Supprimer').dblclick({ delay: 70 });
  await carte(a).getByText('Lina Morel', { exact: true }).waitFor();
  await carte(a).getByText(initial.email, { exact: true }).waitFor();
  await bouton(a, 'Annuler').click();
  assert.equal(requetes.length, avant);
  await a.setViewportSize({ width: 1280, height: 800 });

  await bouton(b, 'Modifier').click();
  await champ(b, 'Prénom').fill('Lise');
  await champ(b, 'Nom').fill('Morel ');
  await b.keyboard.press('Escape');
  const confirmation = b.getByRole('dialog', { name: 'Abandonner la saisie ?', exact: true });
  await confirmation.waitFor();
  const { haut, bas, gauche, droite, vide } = await confirmation.evaluate((dialogue) => {
    const cadre = dialogue.getBoundingClientRect();
    const actions = dialogue.querySelector('.buttons').getBoundingClientRect();
    return {
      haut: cadre.top,
      bas: innerHeight - cadre.bottom,
      gauche: cadre.left,
      droite: innerWidth - cadre.right,
      vide: cadre.bottom - actions.bottom - parseFloat(getComputedStyle(dialogue).paddingBottom),
    };
  });
  assert.ok(haut > 0 && Math.abs(haut - bas) <= 1, 'Confirmation centrée verticalement');
  assert.ok(gauche > 0 && Math.abs(gauche - droite) <= 1, 'Confirmation centrée horizontalement');
  assert.ok(Math.abs(vide) <= 1, 'Aucun espace superflu sous les boutons');
  await bouton(b, 'Continuer la saisie').click();
  assert.equal(await champ(b, 'Prénom').inputValue(), 'Lise');
  // À cette hauteur, Abandonner apparaît sous le pointeur posé sur Annuler.
  await b.setViewportSize({ width: 1000, height: 360 });
  await bouton(b, 'Annuler').dblclick({ delay: 70 });
  assert.ok(await confirmation.isVisible(), 'Le second clic ne doit pas jeter le brouillon');
  await bouton(b, 'Continuer la saisie').click();
  assert.equal(await champ(b, 'Prénom').inputValue(), 'Lise');
  await b.setViewportSize({ width: 1280, height: 800 });
  await bouton(a, 'Modifier').click();
  await bouton(a, 'Sous le capot').click();
  await champ(a, 'Adresse e-mail').fill(autre);
  await bouton(a, 'Enregistrer').click();
  await a.locator('input[type=email]:focus[aria-invalid=true]').waitFor();
  assert.match(await volet(a).innerText(), /HTTP 409/);
  assert.match(await volet(a).innerText(), /Adresse déjà utilisée/);
  assert.match(await volet(a).innerText(), /2 accès/);
  assert.doesNotMatch(await volet(a).innerText(), /en échec|Réessayez plus tard/);
  await champ(a, 'Nom').fill('Durand');
  await verifierErreurs(a, 'email');
  await champ(a, 'Adresse e-mail').fill(nouvelle);
  const envoi = a.waitForResponse(url);
  await bouton(a, 'Enregistrer').dblclick();
  const reponse = await envoi;
  assert.equal(reponse.request().headers()['if-match'], origine);
  assert.equal(reponse.status(), 200);
  await bouton(a, 'Voir la fiche').waitFor();
  assert.deepEqual(requetes.slice(avant), ['PUT', 'PUT']);
  assert.match(await volet(a).innerText(), /PUT \/api\/clients\/\{id\}/);
  const mesures = [...reponse.headers()['server-timing'].matchAll(/db;dur=([\d.]+)/g)];
  assert.equal(mesures.length, 2);
  const cumul = Number(mesures[0][1]) + Number(mesures[1][1]);
  const attendu = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 3 }).format(cumul);
  assert.equal(
    await volet(a).locator('[data-etape="db"] small').innerText(),
    '2 accès · ' + attendu + ' ms',
  );
  assert.ok(!(await volet(a).innerText()).includes(id));
  await bouton(a, 'Voir la fiche').click();
  await a.locator('aside').getByText(nouvelle).waitFor();
  await a
    .locator('#client-' + id)
    .getByText(nouvelle)
    .waitFor();

  // Le second onglet ne doit pas rétablir l’ancienne adresse en changeant le prénom.
  await bouton(b, 'Sous le capot').click();
  await bouton(b, 'Enregistrer').click();
  await bouton(b, 'Comparer les versions').waitFor();
  assert.match(await volet(b).innerText(), /HTTP 412/);
  await bouton(b, 'Comparer les versions').click();
  const comparaison = carte(b).getByRole('group');
  await comparaison.first().waitFor();
  assert.equal(await comparaison.count(), 3);
  for (const valeur of [initial.email, nouvelle, 'Lise', 'Lina']) {
    await comparaison.getByText(valeur, { exact: true }).waitFor();
  }
  const options = carte(b).getByRole('group', { name: 'Prénom' }).getByRole('radio');
  await options.first().press('ArrowRight');
  assert.ok(await options.last().isChecked());
  await options.last().press('ArrowLeft');
  assert.ok(await options.first().isChecked());
  const appelsAvantReprise = requetes.length;
  await bouton(b, 'Reprendre la correction').dblclick({ delay: 70 });
  assert.equal(await champ(b, 'Nom').inputValue(), 'Durand');
  assert.equal(requetes.length, appelsAvantReprise);
  assert.equal(await champ(b, 'Prénom').inputValue(), 'Lise');
  assert.equal(await champ(b, 'Adresse e-mail').inputValue(), nouvelle);
  await bouton(b, 'Enregistrer').click();
  await bouton(b, 'Voir la fiche').click();
  await b.locator('aside').getByText('Lise Durand').waitFor();
  assert.deepEqual(await (await api.get(url)).json(), {
    ...initial,
    id,
    nom: 'Durand',
    prenom: 'Lise',
    email: nouvelle,
  });

  // Une suppression périmée impose une nouvelle confirmation explicite.
  await bouton(a, 'Supprimer').click();
  await bouton(a, 'Supprimer définitivement').click();
  await bouton(a, 'Relire la fiche').waitFor();
  assert.match(await volet(a).innerText(), /HTTP 412/);
  const relire = bouton(a, 'Relire la fiche');
  const zone = await relire.boundingBox();
  await relire.click();
  await carte(a).getByText('Lise Durand', { exact: true }).waitFor();
  // Une réponse rapide entre les deux clics ne doit pas transformer le second en confirmation.
  await a.mouse.click(zone.x + zone.width / 2, zone.y + zone.height / 2, { clickCount: 2 });
  await bouton(a, 'Supprimer définitivement').waitFor();
  assert.equal(requetes.filter((m) => m === 'DELETE').length, 1);
  await bouton(a, 'Supprimer définitivement').dblclick();
  await bouton(a, 'Voir la liste').waitFor();
  assert.match(await volet(a).innerText(), /HTTP 204/);
  assert.match(await volet(a).innerText(), /DELETE \/api\/clients\/\{id\}/);
  await bouton(a, 'Rejouer le trajet').click();
  assert.equal(requetes.filter((m) => m === 'DELETE').length, 2);
  await bouton(a, 'Voir la liste').click();
  await a.locator('#client-' + id).waitFor({ state: 'detached' });
  await a.locator('#client-' + homonyme).waitFor();
  assert.equal((await api.get(url)).status(), 404);
  assert.equal((await (await api.get(liste + '/' + homonyme)).json()).email, autre);
  // Le serveur a supprimé la fiche pendant que l’autre onglet préparait un changement.
  await bouton(b, 'Modifier').click();
  await champ(b, 'Nom').fill('Dumont');
  await bouton(b, 'Enregistrer').click();
  await carte(b).getByText('Cette fiche n’existe plus.').waitFor();
  assert.equal(await champ(b, 'Nom').inputValue(), 'Dumont');
  await bouton(b, 'Voir la liste').click();
  await bouton(b, 'Abandonner').click();
  await b.locator('#client-' + id).waitFor({ state: 'detached' });
  await choisirAutreValeur(homonyme);
  await lectureTardive(homonyme);
  await reponsesPerdues(homonyme);
  assert.deepEqual(erreurs, []);
  console.log('OK — annulation, correction, conflit entre onglets, confirmation et homonyme.');
} finally {
  try {
    for (const id of ids) {
      const url = liste + '/' + id;
      const lecture = await api.get(url);
      if (lecture.status() === 404) continue;
      const headers = { 'If-Match': lecture.headers().etag };
      assert.equal((await api.delete(url, { headers })).status(), 204);
    }
  } finally {
    await browser.close();
  }
}
