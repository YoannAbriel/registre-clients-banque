import { Component, input, output } from '@angular/core';
import { Client, dateSuisse } from './clients';

@Component({
  selector: 'app-liste',
  template: `
    <div class="col" aria-hidden="true">
      <span>Nom et prénom</span><span>Adresse e-mail</span><span>Date de naissance</span>
    </div>
    @for (client of clients(); track client.id) {
      <button
        class="row"
        [attr.aria-pressed]="selection() === client.id"
        [id]="'client-' + client.id"
        (click)="ouvrir.emit(client.id)"
      >
        <span class="ident">
          <span aria-hidden="true" class="avatar">{{ client.prenom[0] }}{{ client.nom[0] }}</span>
          <span>{{ client.nom }} {{ client.prenom }}</span>
        </span>
        <span class="mail">{{ client.email }}</span>
        <time [attr.datetime]="client.dateNaissance">{{ date(client.dateNaissance) }}</time>
        <svg aria-hidden="true"><use href="#arrow" /></svg>
      </button>
    }
  `,
})
export class Liste {
  readonly clients = input.required<Client[]>();
  readonly selection = input<string>();
  readonly ouvrir = output<string>();
  readonly date = dateSuisse;
}
