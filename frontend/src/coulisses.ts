import { Component, inject, linkedSignal } from '@angular/core';
import { Sante } from './sante';
import { Serie } from './serie';
import { Suivi } from './suivi';

@Component({
  selector: 'app-coulisses',
  templateUrl: './coulisses.html',
})
export class Coulisses {
  readonly serie = inject(Serie);
  readonly sante = inject(Sante);
  readonly suivi = inject(Suivi);
  readonly format = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 3 });

  readonly parcours = linkedSignal(() => {
    if (!this.suivi.ouvert()) return;
    const appel = this.suivi.dernier();
    if (!appel) return;
    const versNginx = appel.proxy !== undefined;
    const versSpring = versNginx && appel.spring !== undefined;
    const versBase = appel.spring !== undefined && appel.db !== undefined;

    // Les durées internes se recouvrent. Répartir l’aller-retour sur les seuls fils confirmés.
    const fils = [versNginx, versSpring, versBase].filter(Boolean).length;
    const msParFil = fils ? (appel.total ?? 0) / fils : 0;
    const msAuRalenti = Math.max(480, 2 * msParFil);
    return { appel, versNginx, versSpring, versBase, msParFil, msAuRalenti };
  });

  rejouer() {
    // Le ralenti reste local au volet. Le prochain appel repart à sa vitesse mesurée.
    this.parcours.update((trajet) =>
      trajet && { ...trajet, msParFil: trajet.msAuRalenti }
    );
  }

  basculer() {
    if (this.suivi.ouvert()) this.serie.arreter();
    this.suivi.ouvert.update((ouvert) => !ouvert);
  }

  duree(ms?: number) {
    return ms === undefined ? 'Non mesuré' : this.format.format(ms) + ' ms';
  }
}
