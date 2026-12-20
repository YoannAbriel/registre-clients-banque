import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Client {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  dateNaissance: string;
}

// Une date civile ne doit pas changer de jour selon le fuseau du navigateur.
export function dateSuisse(iso: string): string {
  return iso.split('-').reverse().join('.');
}

@Injectable({ providedIn: 'root' })
export class ClientsApi {
  private readonly http = inject(HttpClient);

  lister() {
    return this.http.get<Client[]>('/api/clients');
  }

  consulter(id: string) {
    return this.http.get<Client>('/api/clients/' + encodeURIComponent(id));
  }
}
