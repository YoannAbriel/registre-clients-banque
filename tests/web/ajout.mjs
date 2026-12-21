import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifierErreurs } from './champs.mjs';
import { verifierTrajet } from './trajet.mjs';

const [web, api] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
page.setDefaultTimeout(6500);
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
const btn = (name) => page.getByRole('button', { name, exact: true });
const champ = (nom) => page.getByLabel(nom, { exact: true });
const volet = page.locator('app-coulisses:visible');
const url = web + '/api/clients';
const appels = [];
page.on('request', (r) => {
  if (r.url().startsWith(url)) appels.push(r.method());
});
const remplir = async (email, date) => {
  await champ('Nom').fill('Aubert');
  await champ('Prénom').fill('Camille');
  await champ('Adresse e-mail').fill(email);
  await champ('Date de naissance').fill(date);
};
try {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Simuler un réseau lent pour la première lecture uniquement.
  await page.route(url, async (route) => {
    await page.waitForTimeout(1600);
    await route.continue();
  }, { times: 1 });
  await page.goto(web);
  await btn('Ajouter un client').click();
  await verifierErreurs(page);
  // Le volet réduit la hauteur disponible et les erreurs décalent le bouton.
  await page.setViewportSize({ width: 1280, height: 600 });
  await btn('Sous le capot').click();
  await btn('Enregistrer').dblclick({ delay: 70 });
  await page.locator('#nom:focus').waitFor();
  await verifierErreurs(page, 'nom', 'prenom', 'email', 'dateNaissance');
  await btn('Sous le capot').click();
  await page.setViewportSize({ width: 1280, height: 820 });
  await champ('Nom').fill('Aubert');
  await champ('Nom').dblclick({ position: { x: 30, y: 22 } });
  assert.equal(
    await champ('Nom').evaluate((c) => c.value.slice(c.selectionStart, c.selectionEnd)),
    'Aubert',
  );
  await champ('Prénom').fill('   ');
  await verifierErreurs(page, 'prenom', 'email', 'dateNaissance');
  await btn('Enregistrer').click();
  await page.locator('#prenom:focus').waitFor();
  assert.equal(await champ('Nom').inputValue(), 'Aubert');
  assert.ok(!appels.includes('POST'));
  await btn('Annuler').click();
  await btn('Abandonner').click();
  await btn('Ajouter un client').click();
  await verifierErreurs(page);
  // Chrome conserve un jour ou un mois isolé tout en renvoyant une valeur vide.
  const naissance = champ('Date de naissance');
  await naissance.focus();
  await page.keyboard.type('12');
  assert.ok(await naissance.evaluate((e) => e.validity.badInput && e.value === ''));
  await btn('Annuler').click();
  await btn('Continuer la saisie').click();
  await remplir('test.ajout@example.org', '2015-02-03');
  await btn('Sous le capot').click();
  // Les trois câbles s’allument successivement pour la lecture initiale.
  await volet.getByText('HTTP 200', { exact: true }).waitFor();
  await volet.locator('.nodes').waitFor();
  assert.ok((await verifierTrajet(volet, 3)) >= 1500);
  const avantRejeu = appels.length;
  const initial = await volet.locator('.nodes').elementHandle();
  await btn('Rejouer le trajet').click();
  await page.waitForFunction((element) => !element.isConnected, initial);
  const ralenti = await verifierTrajet(volet, 3, true);
  const premier = await volet.locator('.nodes').elementHandle();
  await btn('Rejouer le trajet').click();
  await page.waitForFunction((element) => !element.isConnected, premier);
  assert.equal(await verifierTrajet(volet, 3, true), ralenti);
  await btn('Sous le capot').click();
  await volet.locator('.nodes').waitFor({ state: 'hidden' });
  await btn('Sous le capot').click();
  await verifierTrajet(volet, 3);
  assert.equal(appels.length, avantRejeu);
  const refus = page.waitForResponse(url);
  await btn('Enregistrer').click();
  const r = await refus;
  assert.equal(r.status(), 400);
  assert.match(r.headers()['server-timing'], /^spring;dur=[\d.]+, age;dur=[\d.]+, no_db$/);
  assert.ok(Number(r.headers()['x-proxy-seconds']) >= 0);
  await page
    .getByText(/Âge minimum requis de 21 ans/)
    .first()
    .waitFor();
  await page.locator('input[type=date]:focus').waitFor();
  assert.equal(await champ('Nom').inputValue(), 'Aubert');
  assert.match(await volet.innerText(), /400/);
  assert.match(await volet.innerText(), /Non sollicitée/);
  await verifierTrajet(volet, 2);
  assert.equal(await volet.locator('[data-etape=db].atteinte').count(), 0);
  assert.doesNotMatch(await volet.innerText(), /Aubert|example.org|2015|Camille/);
  await btn('Sous le capot').click();
  await champ('Date de naissance').fill('1994-06-17');
  await btn('Sous le capot').click();
  const creation = page.waitForResponse(url);
  await btn('Enregistrer').dblclick();
  const reponse = await creation;
  assert.equal(reponse.status(), 201);
  assert.deepEqual(reponse.request().postDataJSON(), {
    nom: 'Aubert',
    prenom: 'Camille',
    email: 'test.ajout@example.org',
    dateNaissance: '1994-06-17',
  });
  assert.match(
    reponse.headers()['server-timing'],
    /^spring;dur=[\d.]+, age;dur=[\d.]+, db;dur=[\d.]+$/,
  );
  await page.getByText('Client ajouté', { exact: true }).waitFor();
  assert.match(await volet.innerText(), /201/);
  assert.equal(appels.filter((m) => m === 'POST').length, 2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await volet
      .locator('.wire')
      .first()
      .evaluate((fil) => getComputedStyle(fil, '::after').animationName),
    'none',
  );
  const avant = appels.length;
  const trace = await volet.locator('.nodes').elementHandle();
  await btn('Rejouer le trajet').click();
  await page.waitForFunction((element) => !element.isConnected, trace);
  await volet.locator('[data-etape="db"].atteinte').waitFor();
  assert.equal(appels.length, avant);
  await btn('Voir la liste').click();
  await page.locator('.row').waitFor();
  assert.equal(await page.locator('.row').count(), 1);
  // Liste initiale, refus d’âge et création. Le rejeu et la relecture automatique sont exclus.
  await volet.getByText('3 / 100 réponses', { exact: true }).waitFor();
  const client = await reponse.json();
  assert.ok((await page.locator('.row').innerText()).includes(client.email));
  await page.setViewportSize({ width: 360, height: 740 });
  await btn('Ajouter un client').click();
  await remplir(client.email.toUpperCase(), '1994-06-17');
  await btn('Enregistrer').click();
  await page
    .getByText('Cette adresse e-mail appartient déjà à une fiche.', { exact: true })
    .waitFor();
  await page.locator('input[type=email]:focus').waitFor();
  assert.match(await volet.innerText(), /Adresse déjà utilisée/);
  assert.ok(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('dialog[open],form,.dock')).every(
        (e) => e.scrollWidth <= e.clientWidth,
      ),
    ),
  );
  await page.keyboard.press('Escape');
  await btn('Continuer la saisie').click();
  assert.equal(await champ('Prénom').inputValue(), 'Camille');
  await btn('Annuler').click();
  await btn('Abandonner').click();
  await btn('Ajouter un client').click();
  await champ('Nom').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog.creation').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('dialog[open]').count(), 0);

  // Une annulation explicite de PostgreSQL autorise une correction immédiate.
  await page.setViewportSize({ width: 1280, height: 820 });
  await btn('Ajouter un client').click();
  await remplir('attente@example.org', '1994-06-17');
  await page.route(url, (route) => route.fulfill({
    status: 503, json: { annulationConfirmee: true },
  }), { times: 1 });
  await btn('Enregistrer').click();
  await page.getByText(/La base a annulé/).waitFor();
  assert.equal(await champ('Adresse e-mail').inputValue(), 'attente@example.org');

  // Un délai dépassé, suivi d’une liste sans cette adresse, ne prouve pas un échec.
  await page.route(url, (route) => route.fulfill({ status: 504 }), { times: 1 });
  await btn('Enregistrer').click();
  await btn('Vérifier la liste').click();
  await page.getByText(/encore en cours/).waitFor();
  assert.equal(await btn('Enregistrer').count(), 0);
  assert.equal(await champ('Adresse e-mail').inputValue(), 'attente@example.org');
  await btn('Annuler').click();
  await btn('Abandonner').click();

  // L’écriture aboutit, mais sa réponse ne parvient jamais au navigateur.
  await btn('Ajouter un client').click();
  await remplir('reponse.perdue@example.org', '1994-06-17');
  let perdu;
  await page.route(
    url,
    async (route) => {
      const transmission = await route.fetch();
      assert.equal(transmission.status(), 201);
      perdu = await transmission.json();
      await route.abort();
    },
    { times: 1 },
  );
  await btn('Enregistrer').click();
  await btn('Vérifier la liste').waitFor();
  assert.match(await volet.innerText(), /Réseau indisponible/);
  const envois = appels.filter((m) => m === 'POST').length;
  await btn('Vérifier la liste').click();
  await page.getByText(/Une fiche utilise déjà cette adresse/).waitFor();
  assert.equal(appels.filter((m) => m === 'POST').length, envois);
  assert.equal(await champ('Nom').inputValue(), 'Aubert');
  assert.equal((await (await page.request.get(url)).json()).length, 2);
  assert.deepEqual(erreurs, []);
  // Ne nettoyer que les deux fiches créées dans la recette jetable.
  for (const fiche of [client, perdu]) {
    const adresse = api + '/api/clients/' + fiche.id;
    const etag = (await page.request.get(adresse)).headers().etag;
    assert.equal(
      (await page.request.delete(adresse, { headers: { 'If-Match': etag } })).status(),
      204,
    );
  }
  console.log('OK — création, double clic, refus, trajet réel, rejeu local et abandon.');
} finally {
  await browser.close();
}
