import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const web = process.argv[2];
const url = web + '/api/sante';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(6000);
const bouton = (name) => page.getByRole('button', { name, exact: true });
const verifier = bouton('Vérifier maintenant');
const sonde = () => page.waitForResponse(url, { timeout: 13000 });
const etats = async (serveur, base) => {
  await page
    .locator('[data-etape="spring"] .etat')
    .filter({ hasText: new RegExp('^' + serveur + '$') })
    .waitFor();
  await page
    .locator('[data-etape="db"] .etat')
    .filter({ hasText: new RegExp('^' + base + '$') })
    .waitFor();
};
let controles = 0;
let envois = 0;
page.on('request', (r) => {
  if (r.url() === url) controles++;
  if (r.method() !== 'GET') envois++;
});
try {
  const bilan = await page.request.get(url);
  assert.equal(bilan.status(), 200);
  assert.deepEqual(await bilan.json(), { status: 'UP' });
  assert.equal((await page.request.post(url)).status(), 403);
  await page.clock.install();
  await page.goto(web);
  await bouton('Ajouter un client').click();
  assert.equal(controles, 0);
  await bouton('Sous le capot').click();
  await etats('Disponible', 'Disponible');
  await page.fill('#nom', 'Martin');
  await page.fill('#prenom', 'Zoé');
  await page.fill('#email', 'mineur@example.org');
  await page.fill('#dateNaissance', '2015-01-01');
  await bouton('Enregistrer').click();
  await page.getByText('HTTP 400', { exact: true }).waitFor();
  await etats('Disponible', 'Disponible');
  const trajet = page.locator('.bottom');
  const avant = await trajet.innerText();
  assert.match(avant, /Âge refusé/);
  await page.route(url, (r) => r.fulfill({ status: 503, json: { status: 'DOWN' } }), { times: 1 });
  await verifier.click();
  await etats('Disponible', 'Indisponible');
  await page.route(url, (r) => r.abort(), { times: 1 });
  await verifier.click();
  await etats('Injoignable', 'Inconnu');
  const prochain = sonde();
  await page.clock.fastForward(10000);
  await prochain;
  await etats('Disponible', 'Disponible');
  assert.equal(await trajet.innerText(), avant);
  assert.equal(await page.inputValue('#nom'), 'Martin');
  assert.equal(envois, 1);
  await bouton('Sous le capot').click();
  await verifier.waitFor({ state: 'hidden' });
  const total = controles;
  await page.clock.fastForward(12000);
  assert.equal(controles, total);
  console.log('OK — santé, refus, coupure, reprise et saisie conservée.');
} finally {
  await browser.close();
}
