import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const web = process.argv[2];
const url = web + '/api/clients';
const navigateur = await chromium.launch({ channel: 'chrome' });
const page = await navigateur.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(5500);
const bouton = (name) => page.getByRole('button', { name, exact: true });
const volet = bouton('Sous le capot');
const lancer = bouton('Lancer 100 lectures');
const mesures = (n) => page.getByText(n + ' / 100 réponses', { exact: true }).waitFor();
const appels = [];
page.on('request', (r) => {
  if (r.url() === url) appels.push(r.method());
});
async function verifierArret() {
  await page.getByText('Série arrêtée').waitFor();
  const total = appels.length;
  // Laisser passer plusieurs intervalles de 60 ms avant de recharger la page.
  await page.waitForTimeout(400);
  assert.equal(appels.length, total);
}

try {
  await page.goto(web);
  await volet.click();
  await mesures(1);
  await bouton('Rejouer le trajet').click();
  await bouton('Vérifier maintenant').click();
  await page.route(url, (r) => r.abort(), { times: 1 });
  await bouton('Actualiser').click();
  await page.getByText('Réseau indisponible', { exact: true }).waitFor();
  await mesures(1);
  await page.route(url, (r) => r.fulfill({ status: 503, json: {} }), { times: 1 });
  await lancer.click();
  await page.getByText(/Série interrompue/).waitFor();
  await mesures(2);
  await bouton('Actualiser').click();
  await mesures(3);
  await lancer.click();
  await page.waitForFunction(() => document.querySelector('progress')?.value >= 1);
  await bouton('Arrêter').click();
  await verifierArret();
  await page.reload();
  await volet.click();
  await mesures(1);
  const avant = appels.length;
  // La santé des services évolue indépendamment du dernier trajet.
  const durees = page.locator('.nodes small');
  const trajet = await durees.allTextContents();
  assert.equal(trajet.length, 4);
  await lancer.dblclick();
  await page.getByText('100 lectures terminées', { exact: true }).waitFor({ timeout: 30000 });
  assert.deepEqual(appels.slice(avant), Array(100).fill('GET'));
  assert.match(await page.locator('.percentile').innerText(), /[0-9]+ ms/);
  assert.deepEqual(await durees.allTextContents(), trajet);
  await bouton('Ajouter un client').click();
  await page.fill('#nom', 'Clair');
  await lancer.click();
  await page.waitForFunction(() => document.querySelector('progress')?.value >= 1);
  await volet.click();
  await volet.click();
  await verifierArret();
  assert.equal(await page.inputValue('#nom'), 'Clair');
  await page.reload();
  await volet.click();
  await mesures(1);
  console.log('OK — compteur, exclusions, arrêt, 100 lectures et remise à zéro.');
} finally {
  await navigateur.close();
}
