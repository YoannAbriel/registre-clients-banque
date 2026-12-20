import assert from 'node:assert/strict';

// Un texte visible et distinctement relié à chaque champ, même sans la couleur.
export async function verifierErreurs(page, ...attendus) {
  await page.waitForFunction(
    (nombre) => document.querySelectorAll('.fields input[aria-invalid=true]').length === nombre,
    attendus.length,
  );
  const invalides = page.locator('.fields input[aria-invalid=true]');
  assert.deepEqual(await invalides.evaluateAll((champs) => champs.map((c) => c.id)), attendus);
  assert.equal(await page.locator('.fields small:visible').count(), attendus.length);
  for (const id of attendus) {
    const champ = page.locator('#' + id);
    const message = page.locator('#' + (await champ.getAttribute('aria-describedby')));
    assert.equal(await message.count(), 1);
    assert.equal(
      await champ.evaluate((c) => c.nextElementSibling?.id),
      await message.getAttribute('id'),
    );
    assert.ok(await message.evaluate((e) => e.checkVisibility({ opacityProperty: true })));
    assert.doesNotMatch(
      await message.evaluate((e) => getComputedStyle(e).color),
      /^rgba\(.*, 0\)$/,
    );
    assert.match(await message.innerText(), /\S/);
  }
}
