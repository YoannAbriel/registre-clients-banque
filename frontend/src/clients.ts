import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { Origine, Suivi } from './suivi';

export interface Client {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  dateNaissance: string;
}

export interface FicheLue extends Client {
  version: string | null;
}

function contenu<T>(reponse: HttpResponse<T>): T {
  if (reponse.body === null) throw new Error('Réponse vide');
  return reponse.body;
}

export type Saisie = Omit<Client, 'id'>;

// Une date civile ne doit pas changer de jour selon le fuseau du navigateur.
export function dateSuisse(iso: string): string {
  return iso.split('-').reverse().join('.');
}

@Injectable({ providedIn: 'root' })
export class ClientsApi {
  private readonly http = inject(HttpClient);
  private readonly suivi = inject(Suivi);

  // Laisser à Nginx le temps de renvoyer sa propre erreur avant de libérer le formulaire.
  private readonly options = { observe: 'response', timeout: 15_000 } as const;

  lister(origine: Origine = 'normale') {
    return this.suivi
      .observer('GET /api/clients', this.http.get<Client[]>('/api/clients', this.options), origine)
      .pipe(map(contenu));
  }

  consulter(id: string, origine: Origine = 'normale') {
    return this.suivi
      .observer(
        'GET /api/clients/{id}',
        this.http.get<Client>('/api/clients/' + encodeURIComponent(id), this.options),
        origine,
      )
      .pipe(
        map((reponse): FicheLue => ({
          ...contenu(reponse),
          version: reponse.headers.get('ETag'),
        })),
      );
  }

  creer(saisie: Saisie) {
    return this.suivi
      .observer('POST /api/clients', this.http.post<Client>('/api/clients', saisie, this.options))
      .pipe(map(contenu));
  }

  modifier(fiche: FicheLue, saisie: Saisie) {
    return this.suivi
      .observer(
        'PUT /api/clients/{id}',
        this.http.put<Client>(
          '/api/clients/' + encodeURIComponent(fiche.id),
          saisie,
          this.avecVersion(fiche),
        ),
      )
      .pipe(map(contenu));
  }

  supprimer(fiche: FicheLue) {
    return this.suivi
      .observer(
        'DELETE /api/clients/{id}',
        this.http.delete<void>(
          '/api/clients/' + encodeURIComponent(fiche.id),
          this.avecVersion(fiche),
        ),
      )
      .pipe(
        map((reponse) => {
          if (reponse.status !== 204) throw new Error('Suppression non confirmée');
        }),
      );
  }

  private avecVersion(fiche: FicheLue) {
    return { ...this.options, headers: { 'If-Match': fiche.version ?? '' } };
  }
}
