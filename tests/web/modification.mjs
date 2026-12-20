import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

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
  await champ(page, 'Nom').fill('Aubert');
  await champ(page, 'Date de naissance').fill('2015-01-01');
  await bouton(page, 'Enregistrer').click();
  await page.locator('input[type=date]:focus[aria-invalid=true]').waitFor();
  assert.equal(await champ(page, 'Nom').inputValue(), 'Aubert');
  await champ(page, 'Date de naissance').fill(initial.dateNaissance);
  await couperApresEcriture();
  const debut = requetes.length;
  await bouton(page, 'Enregistrer').click();
  await bouton(page, 'Comparer les versions').click();
  await carte(page)
    .getByText(/correspond déjà/)
    .waitFor();
  assert.deepEqual(requetes.slice(debut), ['PUT', 'GET']);
  assert.equal((await (await api.get(url)).json()).nom, 'Aubert');
  await bouton(page, 'Reprendre la correction').click();
  await bouton(page, 'Annuler').click();

  await page
    .locator('#client-' + id)
    .getByText(/Aubert/)
    .waitFor();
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
  await bouton(a, 'Modifier').click();
  assert.equal(await champ(a, 'Date de naissance').inputValue(), '1994-03-02');
  await bouton(a, 'Annuler').click();
  await bouton(a, 'Supprimer').click();
  await carte(a).getByText('Lina Morel', { exact: true }).waitFor();
  await carte(a).getByText(initial.email, { exact: true }).waitFor();
  await bouton(a, 'Annuler').click();
  assert.equal(requetes.length, avant);

  await bouton(b, 'Modifier').click();
  await champ(b, 'Prénom').fill('Lise');
  await b.keyboard.press('Escape');
  await bouton(b, 'Continuer la saisie').click();
  await bouton(a, 'Modifier').click();
  await bouton(a, 'Sous le capot').click();
  await champ(a, 'Adresse e-mail').fill(autre);
  await bouton(a, 'Enregistrer').click();
  await a.locator('input[type=email]:focus[aria-invalid=true]').waitFor();
  assert.match(await volet(a).innerText(), /HTTP 409/);
  await champ(a, 'Adresse e-mail').fill(nouvelle);
  const envoi = a.waitForResponse(url);
  await bouton(a, 'Enregistrer').dblclick();
  const reponse = await envoi;
  assert.equal(reponse.request().headers()['if-match'], origine);
  assert.equal(reponse.status(), 200);
  await bouton(a, 'Voir la fiche').waitFor();
  assert.deepEqual(requetes.slice(avant), ['PUT', 'PUT']);
  assert.match(await volet(a).innerText(), /PUT \/api\/clients\/\{id\}/);
  assert.match(await volet(a).innerText(), /2 accès/);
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
  assert.equal(await comparaison.count(), 2);
  for (const valeur of [initial.email, nouvelle, 'Lise', 'Lina']) {
    await comparaison.getByText(valeur, { exact: true }).waitFor();
  }
  const options = comparaison.first().getByRole('radio');
  await options.first().press('ArrowRight');
  assert.ok(await options.last().isChecked());
  await options.last().press('ArrowLeft');
  assert.ok(await options.first().isChecked());
  await bouton(b, 'Reprendre la correction').click();
  assert.equal(await champ(b, 'Prénom').inputValue(), 'Lise');
  assert.equal(await champ(b, 'Adresse e-mail').inputValue(), nouvelle);
  await bouton(b, 'Enregistrer').click();
  await bouton(b, 'Voir la fiche').click();
  await b.locator('aside').getByText('Lise Morel').waitFor();
  assert.deepEqual(await (await api.get(url)).json(), {
    ...initial,
    id,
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
  await carte(a).getByText('Lise Morel', { exact: true }).waitFor();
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
