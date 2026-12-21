import { inject, Injectable, signal } from '@angular/core';
import { repeat, Subscription } from 'rxjs';
import { ClientsApi } from './clients';
import { taille } from './percentile';

// Partagée entre la liste et la carte pour ne jamais lancer deux séries en parallèle.
@Injectable({ providedIn: 'root' })
export class Serie {
  private readonly api = inject(ClientsApi);
  private abonnement?: Subscription;
  readonly active = signal(false);
  readonly progression = signal(0);
  readonly message = signal('');

  lancer() {
    if (this.active()) return;
    this.progression.set(0);
    this.message.set('');
    this.active.set(true);
    // Attendre la fin de chaque lecture. La pause ne compte pas dans la mesure.
    this.abonnement = this.api
      .lister('demo')
      .pipe(repeat({ count: taille, delay: 60 }))
      .subscribe({
        next: () => this.progression.update((n) => n + 1),
        error: () => this.terminer('Série interrompue · Vérifiez les services'),
        complete: () => this.terminer('100 lectures terminées'),
      });
  }

  arreter() {
    if (!this.active()) return;
    this.abonnement?.unsubscribe();
    this.terminer('Série arrêtée');
  }

  private terminer(message: string) {
    this.active.set(false);
    this.message.set(message);
  }
}
