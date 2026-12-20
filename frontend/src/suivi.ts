import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { defer, finalize, map, Observable, tap } from 'rxjs';

type Route = 'GET /api/clients' | 'GET /api/clients/{id}' | 'POST /api/clients';

interface Appel {
  route: Route;
  etat: string;
  total?: number;
  proxy?: number;
  spring?: number;
  age?: number;
  db?: number;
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
  for (const entree of entetes.get('Server-Timing')?.split(',') ?? []) {
    const [nom, valeur] = entree.trim().split(';dur=');
    etapes.set(nom, millisecondes(valeur));
  }
  return {
    proxy: millisecondes(entetes.get('X-Proxy-Seconds'), 1000),
    spring: etapes.get('spring'),
    age: etapes.get('age'),
    db: etapes.get('db'),
    sansBase: etapes.has('no_db'),
    tentative: etapes.get('jdbc_error'),
  };
}

@Injectable({ providedIn: 'root' })
export class Suivi {
  readonly ouvert = signal(false);
  readonly dernier = signal<Appel | undefined>(undefined);

  observer<T>(route: Route, requete: Observable<HttpResponse<T>>) {
    return defer(() => {
      const debut = performance.now();
      const enCours = { route, etat: 'En cours' };
      this.dernier.set(enCours);
      const terminer = (reponse?: HttpResponse<T> | HttpErrorResponse) => {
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
          total: performance.now() - debut,
          ...(reponse?.headers && mesures(reponse.headers)),
        });
      };
      return requete.pipe(
        tap<HttpResponse<T>>({ next: terminer, error: (e: HttpErrorResponse) => terminer(e) }),
        finalize(() => terminer()),
        map((reponse) => {
          if (reponse.body === null) throw new Error('Réponse vide');
          return reponse.body;
        }),
      );
    });
  }

  rejouer() {
    // Une nouvelle référence relance l’animation locale sans conserver la requête.
    const appel = this.dernier();
    if (appel?.total !== undefined) this.dernier.set({ ...appel });
  }
}
