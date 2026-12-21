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
    const images = temps.map(([debut, duree], i) => {
      const fil = fils[i];
      const positions = [0.25, 0.75].map((fraction) => {
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = debut + duree * fraction;
        }
        const boule = getComputedStyle(fil, '::after');
        return {
          visible: boule.display !== 'none' && Number(boule.opacity) > 0,
          position: parseFloat(boule.left) / fil.getBoundingClientRect().width,
        };
      });
      const avant = couleurs();
      for (const animation of animations) animation.currentTime = debut + duree + 0.05;
      return { positions, avant, arrivee: couleurs()[i] };
    });
    return {
      total: Number(noeuds.querySelector('small').textContent
        .replace(/[^0-9,]/g, '').replace(',', '.')),
      temps,
      images,
      allume: getComputedStyle(noeuds.querySelector('.stop')).color,
    };
  });
  assert.equal(etat.temps.length, nombre);
  let fin = 0;
  for (const [debut, duree] of etat.temps) {
    assert.ok(Math.abs(debut - fin) < 0.05, 'Un seul signal continu entre les étapes');
    fin += duree;
  }
  if (ralenti) {
    assert.ok(fin >= etat.total * 1.5, 'Le rejeu doit ralentir même une réponse longue');
    assert.ok(fin >= 480 * nombre, 'Chaque étape du rejeu reste lisible');
  } else {
    assert.ok(Math.abs(fin - etat.total) < 0.05, 'La boule doit suivre la durée du navigateur');
  }
  if (fin > 0) {
    for (const [i, { positions, avant, arrivee }] of etat.images.entries()) {
      assert.ok(positions.every((p) => p.visible));
      assert.ok(positions[0].position < 0.5 && positions[1].position > 0.5);
      assert.deepEqual(avant.map((c) => c === etat.allume), avant.map((_, j) => j < i));
      assert.equal(arrivee, etat.allume);
    }
  }
  return fin;
}
