import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import { defer, finalize, Observable, tap } from 'rxjs';
import { ajouter, p99 } from './percentile';

export type Origine = 'normale' | 'verification' | 'demo';

type Route =
  | 'GET /api/clients'
  | 'POST /api/clients'
  | 'GET /api/clients/{id}'
  | 'PUT /api/clients/{id}'
  | 'DELETE /api/clients/{id}';

interface Appel {
  route: Route;
  etat: string;
  total?: number;
  proxy?: number;
  spring?: number;
  age?: number;
  ageRefuse?: boolean;
  doublon?: boolean;
  annulationConfirmee?: boolean;
  db?: number;
  acces?: number;
  tentative?: number;
  sansBase?: boolean;
}

function millisecondes(valeur: string | null | undefined, facteur = 1) {
  if (!valeur || !/^\d+(\.\d+)?$/.test(valeur)) return undefined;
  const duree = Number(valeur) * facteur;
  return Number.isFinite(duree) ? duree : undefined;
}

// Liste fermée de mesures. Les URL réelles, corps et messages restent hors du volet.
function mesures(entetes: HttpHeaders) {
  const etapes = new Map<string, number | undefined>();
  let acces = 0;
  for (const entree of entetes.get('Server-Timing')?.split(',') ?? []) {
    const [nom, valeur] = entree.trim().split(';dur=');
    const duree = millisecondes(valeur);
    if (nom === 'db' && duree !== undefined) {
      // Une écriture peut être précédée d’une lecture de contrôle.
      acces++;
      etapes.set(nom, (etapes.get(nom) ?? 0) + duree);
    } else {
      etapes.set(nom, duree);
    }
  }
  return {
    proxy: millisecondes(entetes.get('X-Proxy-Seconds'), 1000),
    spring: etapes.get('spring'),
    age: etapes.get('age'),
    db: etapes.get('db'),
    acces,
    sansBase: etapes.has('no_db'),
    tentative: etapes.get('jdbc_error'),
  };
}

@Injectable({ providedIn: 'root' })
export class Suivi {
  private readonly durees = signal<number[]>([]);
  readonly nombre = computed(() => this.durees().length);
  readonly percentile = computed(() => p99(this.durees()));
  readonly ouvert = signal(false);
  readonly dernier = signal<Appel | undefined>(undefined);

  observer<T>(route: Route, requete: Observable<HttpResponse<T>>, origine: Origine = 'normale') {
    return defer(() => {
      const debut = performance.now();
      const enCours = { route, etat: 'En cours' };
      // Les lectures de démonstration alimentent la statistique sans masquer le dernier geste.
      if (origine !== 'demo') this.dernier.set(enCours);
      const terminer = (reponse?: HttpResponse<T> | HttpErrorResponse) => {
        const total = performance.now() - debut;
        if (reponse && reponse.status > 0 && origine !== 'verification') {
          this.durees.update((valeurs) => ajouter(valeurs, total));
        }
        // Un appel annulé ou plus ancien ne doit pas écraser une réponse récente.
        if (this.dernier() !== enCours) return;
        const etat = !reponse
          ? 'Annulé'
          : reponse.status === 0
            ? 'Réseau indisponible'
            : 'HTTP ' + reponse.status;
        this.dernier.set({
          route,
          etat,
          doublon: reponse?.status === 409,
          annulationConfirmee:
            reponse instanceof HttpErrorResponse &&
            reponse.status === 503 &&
            reponse.error?.annulationConfirmee === true,
          ageRefuse:
            reponse instanceof HttpErrorResponse &&
            reponse.status === 400 &&
            Number.isInteger(reponse.error?.ageMinimum),
          total,
          ...(reponse?.headers && mesures(reponse.headers)),
        });
      };
      return requete.pipe(
        tap<HttpResponse<T>>({ next: terminer, error: (e: HttpErrorResponse) => terminer(e) }),
        finalize(() => terminer()),
      );
    });
  }

  rejouer() {
    // Une nouvelle référence relance l’animation locale sans conserver la requête.
    const appel = this.dernier();
    if (appel?.total !== undefined) this.dernier.set({ ...appel });
  }
}
