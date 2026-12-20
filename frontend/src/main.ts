import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { afterNextRender, Component, inject, Injector, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { Client, ClientsApi } from './clients';
import { Fiche } from './fiche';
import { Liste } from './liste';

type Lecture<T> = { etat: 'attente' | 'panne' } | { etat: 'succes'; valeur: T };

@Component({
  selector: 'app-registre',
  imports: [Liste, Fiche],
  templateUrl: './registre.html',
  host: { '(document:keydown.escape)': 'fermer()' },
})
class Registre {
  private readonly injector = inject(Injector);
  private readonly api = inject(ClientsApi);
  private lectureListe?: Subscription;
  private lectureFiche?: Subscription;
  readonly profil = signal('Environnement inconnu');
  readonly liste = signal<Lecture<Client[]>>({ etat: 'attente' });
  readonly fiche = signal<Lecture<Client>>({ etat: 'attente' });
  readonly selection = signal<string | undefined>(undefined);
  readonly avis = signal('');
  readonly vagues = Array.from(
    { length: 45 },
    (_, i) =>
      `M-15 ${98 + i * 1.9} Q85 ${7 + i * 1.9} 196 ${62 + i * 1.9} T400 ${-8 + i * 2.8}`,
  );

  constructor() {
    inject(HttpClient)
      .get('/profil', { responseType: 'text' })
      .subscribe({
        next: (profil) => {
          if (profil.trim() === 'dev') this.profil.set('Développement');
          if (profil.trim() === 'recette') this.profil.set('Recette');
        },
        error: () => this.profil.set('Environnement inconnu'),
      });
    this.actualiser();
  }

  actualiser(disparue = false) {
    this.lectureListe?.unsubscribe();
    this.lectureFiche?.unsubscribe();
    this.selection.set(undefined);
    this.avis.set('');
    this.liste.set({ etat: 'attente' });
    this.lectureListe = this.api.lister().subscribe({
      next: (clients) => {
        this.liste.set({ etat: 'succes', valeur: clients });
        if (disparue)
          this.avis.set('Cette fiche n’est plus disponible. La liste a été actualisée.');
      },
      error: () => this.liste.set({ etat: 'panne' }),
    });
  }

  ouvrir(id: string) {
    // Un clic rapide sur une autre ligne annule la première demande.
    this.lectureFiche?.unsubscribe();
    this.avis.set('');
    this.selection.set(id);
    this.fiche.set({ etat: 'attente' });
    if (matchMedia('(max-width: 767px)').matches) this.cibler('fermer');
    this.lectureFiche = this.api.consulter(id).subscribe({
      next: (client) => this.fiche.set({ etat: 'succes', valeur: client }),
      error: (erreur: HttpErrorResponse) => {
        if (erreur.status === 404) {
          this.actualiser(true);
          this.cibler('actualiser');
        } else {
          this.fiche.set({ etat: 'panne' });
        }
      },
    });
  }

  fermer() {
    const id = this.selection();
    if (!id) return;
    this.lectureFiche?.unsubscribe();
    this.selection.set(undefined);
    this.cibler('client-' + id);
  }

  private cibler(id: string) {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injector });
  }
}

bootstrapApplication(Registre, { providers: [provideHttpClient()] });
