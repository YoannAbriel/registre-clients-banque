import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const [dev, recette] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
page.setDefaultTimeout(5000);
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
const bouton = (name) => page.getByRole('button', { name });
const voir = (text) => page.getByText(text, { exact: true }).first().waitFor();
const fiche = page.getByRole('complementary');
const bleu = bouton(/lina\.bleu@example\.org/);
const vert = bouton(/lina\.vert@example\.org/);

try {
  await page.goto(dev);
  await voir('5 fiches');
  await voir('Développement');
  const liste = await page.request.get(dev + '/api/clients');
  assert.equal(liste.headers()['cache-control'], 'no-store');
  assert.equal((await page.request.post(dev + '/api/clients')).status(), 403);
  assert.equal((await page.request.get(dev + '/actuator/health')).status(), 404);
  const clients = await liste.json();
  for (const client of clients) {
    const ligne = await page.locator('#client-' + client.id).innerText();
    for (const valeur of [
      client.nom,
      client.prenom,
      client.email,
      client.dateNaissance.split('-').reverse().join('.'),
    ]) {
      assert.ok(ligne.includes(valeur));
    }
  }
  const lina = clients.find((c) => c.email === 'lina.bleu@example.org');
  const cible = dev + '/api/clients/' + lina.id;
  assert.equal((await page.request.post(cible, { data: {} })).status(), 403);
  // Les écritures ciblent une seule fiche et doivent fournir la version lue.
  assert.equal((await page.request.delete(cible)).status(), 428);
  const data = {
    nom: lina.nom,
    prenom: lina.prenom,
    email: lina.email,
    dateNaissance: lina.dateNaissance,
  };
  assert.equal((await page.request.put(cible, { data })).status(), 428);
  assert.equal((await page.request.delete(dev + '/api/clients')).status(), 403);
  assert.equal((await page.request.put(dev + '/api/clients', { data: {} })).status(), 403);
  assert.equal((await page.request.put(cible, { data: 'texte' })).status(), 403);
  const externe = { headers: { 'Sec-Fetch-Site': 'cross-site' } };
  assert.equal((await page.request.delete(cible, externe)).status(), 403);
  assert.equal((await page.request.put(cible, { ...externe, data: {} })).status(), 403);
  assert.equal(
    (
      await page.request.post(dev + '/api/clients', {
        data: {},
        headers: { 'Sec-Fetch-Site': 'cross-site' },
      })
    ).status(),
    403,
  );
  const reponse = page.waitForResponse(dev + '/api/clients/' + lina.id);
  await bleu.press('Enter');
  assert.equal((await reponse).status(), 200);
  await fiche.getByText('12.04.1998').waitFor();
  assert.match(await fiche.innerText(), /lina\.bleu@example\.org/);
  await bouton('Sous le capot').click();
  const suivi = page.locator('app-coulisses');
  await suivi.getByText('GET /api/clients/{id}', { exact: true }).waitFor();
  assert.ok(!(await suivi.innerText()).includes(lina.id));
  await bouton('Sous le capot').click();
  await vert.click();
  await fiche.getByText('05.11.1989').waitFor();
  assert.ok(await bleu.isVisible());
  await page.keyboard.press('Escape');
  await fiche.waitFor({ state: 'hidden' });
  assert.ok(await vert.evaluate((e) => document.activeElement === e));

  // La seconde sélection doit annuler la lecture encore en attente.
  const adresse = dev + '/api/clients/' + lina.id;
  const annulation = page.waitForEvent('requestfailed', (req) => req.url() === adresse);
  await page.route(adresse, () => {}, { times: 1 });
  const premiere = page.waitForRequest(adresse);
  await bleu.click();
  await premiere;
  await voir('Chargement de la fiche…');
  await vert.click();
  await annulation;
  await fiche.getByText('05.11.1989').waitFor();
  await page.keyboard.press('Escape');

  for (const width of [320, 360, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await bleu.click();
    await fiche.getByText('12.04.1998').waitFor();
    assert.equal(await vert.isVisible(), width >= 768);
    if (width < 768) await page.locator('#fermer:focus').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await bouton(/Fermer la fiche/).click();
    await bleu.waitFor();
  }

  await page.goto(recette);
  await voir('Recette');
  await voir('Aucun client enregistré');
  assert.equal(await bleu.count(), 0);
  console.log('OK — ouverture des homonymes, clavier, mobile et recette vide.');

  // Suspendre le premier appel pour vérifier l’attente sans dépendre du débit.
  let debloquer;
  const pause = new Promise((resolve) => {
    debloquer = resolve;
  });
  await page.route(
    '**/api/clients',
    async (route) => {
      await pause;
      await route.fulfill({ status: 503 });
    },
    { times: 1 },
  );
  await page.goto(dev, { waitUntil: 'domcontentloaded' });
  await voir('Chargement des clients…');
  debloquer();
  await voir('Impossible de charger les clients');
  assert.equal(await page.getByText('Aucun client enregistré').count(), 0);
  await bouton('Réessayer').click();
  await bleu.waitFor();

  await page.route('**/api/clients/*', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await bleu.click();
  await voir('Impossible de charger la fiche');
  await bouton('Réessayer').click();
  await fiche.getByText('12.04.1998').waitFor();

  // Une suppression par un autre utilisateur impose de relire la liste.
  await page.route('**/api/clients/*', (route) => route.fulfill({ status: 404 }), { times: 1 });
  await page.route(
    '**/api/clients',
    (route) =>
      route.fulfill({
        json: clients.filter((c) => c.email !== 'lina.vert@example.org'),
      }),
    { times: 1 },
  );
  await vert.click();
  await voir('4 fiches');
  await voir('Cette fiche n’est plus disponible. La liste a été actualisée.');
  assert.equal(await vert.count(), 0);
  assert.equal(await fiche.count(), 0);
  // Les données saisies restent du texte, y compris sur un écran étroit.
  const nom = '<b>Exemple</b>' + 'a'.repeat(80);
  const longue = { ...lina, nom, email: 'a'.repeat(60) + '@example.org' };
  await page.route('**/api/clients', (route) => route.fulfill({ json: [longue] }));
  await page.route(adresse, (route) => route.fulfill({ json: longue }));
  await page.setViewportSize({ width: 320, height: 640 });
  await bouton('Actualiser').click();
  await bouton(/Exemple/).click();
  await fiche.getByText(nom, { exact: true }).waitFor();
  assert.equal(await fiche.locator('b').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(erreurs, []);
  console.log('OK — chargement, panne, nouvel essai et fiche disparue.');
} finally {
  await browser.close();
}
