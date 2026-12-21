import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { catchError, exhaustMap, map, merge, of, Subject, timer } from 'rxjs';
import { Suivi } from './suivi';

type EtatBase = 'Disponible' | 'Indisponible' | 'Inconnu';

// Une réponse du groupe PostgreSQL confirme que Spring Boot a répondu,
// même si la connexion à la base a échoué.
@Injectable({ providedIn: 'root' })
export class Sante {
  private readonly http = inject(HttpClient);
  private readonly suivi = inject(Suivi);
  private readonly demandes = new Subject<void>();
  readonly enCours = signal(false);
  readonly bilan = signal<{ serveur: string; base: EtatBase; heure: string } | null>(null);

  constructor() {
    effect((nettoyer) => {
      if (!this.suivi.ouvert()) return;
      const controles = merge(timer(0, 10_000), this.demandes)
        .pipe(exhaustMap(() => this.controler()))
        .subscribe((base) => {
          this.bilan.set({
            serveur: base === 'Inconnu' ? 'Injoignable' : 'Disponible',
            base,
            heure: new Date().toLocaleTimeString('fr-CH'),
          });
          this.enCours.set(false);
        });
      nettoyer(() => {
        controles.unsubscribe();
        this.bilan.set(null);
        this.enCours.set(false);
      });
    });
  }

  verifier() {
    this.demandes.next();
  }

  private controler() {
    this.enCours.set(true);
    return this.http.get<{ status: string }>('/api/sante', { timeout: 9500 }).pipe(
      map((reponse): EtatBase => (reponse?.status === 'UP' ? 'Disponible' : 'Inconnu')),
      catchError((e: HttpErrorResponse) =>
        of<EtatBase>(e.status === 503 && e.error?.status === 'DOWN' ? 'Indisponible' : 'Inconnu'),
      ),
    );
  }
}
