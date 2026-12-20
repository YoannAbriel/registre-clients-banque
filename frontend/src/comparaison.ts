import { Component, input, output } from '@angular/core';
import { dateSuisse, Saisie } from './clients';

export const champs = [
  { cle: 'nom', label: 'Nom', type: 'text' },
  { cle: 'prenom', label: 'Prénom', type: 'text' },
  { cle: 'email', label: 'Adresse e-mail', type: 'email' },
  { cle: 'dateNaissance', label: 'Date de naissance', type: 'date' },
] as const;

@Component({
  selector: 'app-comparaison',
  template: `
    <section class="saved comparaison">
      @if (differences.length) {
        <p>Choisissez les valeurs à conserver. Vous pourrez les vérifier avant d’enregistrer.</p>
        @for (champ of differences; track champ.cle) {
          <fieldset>
            <legend>{{ champ.label }}</legend>
            @for (source of sources; track source.cle) {
              @let valeur = source.cle === 'saisie' ? saisie()[champ.cle] : recente()[champ.cle];
              <label>
                <input
                  type="radio"
                  [name]="champ.cle"
                  [checked]="choix[champ.cle] === valeur"
                  (change)="choix[champ.cle] = valeur"
                />
                <span>
                  {{ source.label }}
                  <strong>{{ champ.type === 'date' ? date(valeur) : valeur }}</strong>
                </span>
              </label>
            }
          </fieldset>
        }
      } @else {
        <p>Votre saisie correspond déjà à la fiche enregistrée.</p>
      }
      <div class="buttons">
        <button class="btn" (click)="annuler.emit()">Annuler</button>
        <button class="btn primary" id="reprendre" (click)="reprendre.emit(choix)">
          Reprendre la correction
        </button>
      </div>
    </section>
  `,
})
export class Comparaison {
  readonly initiale = input.required<Saisie>();
  readonly recente = input.required<Saisie>();
  readonly saisie = input.required<Saisie>();
  readonly reprendre = output<Saisie>();
  readonly annuler = output<void>();
  readonly date = dateSuisse;
  readonly sources = [
    { cle: 'saisie', label: 'Votre saisie' },
    { cle: 'serveur', label: 'Version enregistrée' },
  ];
  differences: (typeof champs)[number][] = [];
  choix!: Saisie;

  ngOnInit() {
    const saisie = this.saisie();
    this.choix = { ...saisie };
    this.differences = champs.filter(({ cle }) => saisie[cle] !== this.recente()[cle]);
    // Garder les corrections distantes pour les champs que cet onglet n’a pas touchés.
    for (const { cle } of this.differences) {
      if (saisie[cle] === this.initiale()[cle]) this.choix[cle] = this.recente()[cle];
    }
  }
}
