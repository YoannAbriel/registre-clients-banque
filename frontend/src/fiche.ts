import { Component, input } from '@angular/core';
import { Client, dateSuisse } from './clients';

@Component({
  selector: 'app-fiche',
  template: `
    <dl>
      @for (champ of champs; track champ.cle) {
        <div class="field">
          <svg aria-hidden="true"><use [attr.href]="'#' + champ.icone" /></svg>
          <div>
            <dt>{{ champ.nom }}</dt>
            <dd>
              {{
                champ.cle === 'dateNaissance' ? date(client().dateNaissance) : client()[champ.cle]
              }}
            </dd>
          </div>
        </div>
      }
    </dl>
    <div class="endbar">
      <svg aria-hidden="true"><use href="#key" /></svg>
      Réf. {{ client().id.slice(0, 8).toUpperCase() }}
    </div>
  `,
})
export class Fiche {
  readonly client = input.required<Client>();
  readonly date = dateSuisse;
  readonly champs = [
    { cle: 'nom', nom: 'Nom', icone: 'user' },
    { cle: 'prenom', nom: 'Prénom', icone: 'user' },
    { cle: 'email', nom: 'Adresse e-mail', icone: 'mail' },
    { cle: 'dateNaissance', nom: 'Date de naissance', icone: 'calendar' },
  ] as const;
}
