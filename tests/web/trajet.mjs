import assert from 'node:assert/strict';

// Examiner le déroulé image par image, même si la réponse tient en une seule image.
export async function verifierTrajet(volet, nombre, ralenti = false) {
  const etat = await volet.locator('.nodes').evaluate((noeuds) => {
    const animations = noeuds.getAnimations({ subtree: true });
    const fils = [...noeuds.querySelectorAll('.wire.live')];
    const etapes = fils.map((fil) => fil.nextElementSibling);
    const couleurs = () => etapes.map((etape) => getComputedStyle(etape).color);
    const temps = fils.map((fil) => {
      const style = getComputedStyle(fil, '::after');
      return [parseFloat(style.animationDelay) * 1000, parseFloat(style.animationDuration) * 1000];
    });
    const images = temps.map(([debut, duree]) => {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = debut + duree / 2;
      }
      return couleurs();
    });
    for (const animation of animations) animation.finish();
    return {
      total: Number(noeuds.querySelector('small').textContent.replace(/[^0-9,]/g, '').replace(',', '.')),
      temps,
      images,
      fin: couleurs(),
      allume: getComputedStyle(noeuds.querySelector('.stop')).color,
    };
  });
  assert.equal(etat.temps.length, nombre);
  let fin = 0;
  for (const [debut, duree] of etat.temps) {
    assert.ok(Math.abs(debut - fin) < 0.05, 'Un seul signal continu entre les étapes');
    fin += duree;
  }
  const attendu = ralenti ? Math.max(etat.total, 480 * nombre) : etat.total;
  assert.ok(Math.abs(fin - attendu) < 0.05, 'Trajet de ' + fin + ' ms au lieu de ' + attendu + ' ms');
  for (const [i, image] of etat.images.entries()) {
    if (fin > 0) assert.deepEqual(image.map((c) => c === etat.allume), image.map((_, j) => j < i));
  }
  assert.ok(etat.fin.every((c) => c === etat.allume));
}
