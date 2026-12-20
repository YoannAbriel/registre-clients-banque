import { Component, inject } from '@angular/core';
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

  basculer() {
    if (this.suivi.ouvert()) this.serie.arreter();
    this.suivi.ouvert.update((ouvert) => !ouvert);
  }

  duree(ms?: number) {
    return ms === undefined ? 'Non mesuré' : this.format.format(ms) + ' ms';
  }
}
