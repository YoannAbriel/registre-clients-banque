import { Component, inject } from '@angular/core';
import { Sante } from './sante';
import { Suivi } from './suivi';

@Component({
  selector: 'app-coulisses',
  templateUrl: './coulisses.html',
})
export class Coulisses {
  readonly sante = inject(Sante);
  readonly suivi = inject(Suivi);
  readonly format = new Intl.NumberFormat('fr-CH', { maximumFractionDigits: 3 });

  duree(ms?: number) {
    return ms === undefined ? 'Non mesuré' : this.format.format(ms) + ' ms';
  }
}
