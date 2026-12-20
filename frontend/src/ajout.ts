import {
  afterNextRender,
  Component,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Client, dateSuisse, Saisie } from './clients';
import { Coulisses } from './coulisses';

export type EtatAjout =
  | { type: 'saisie' }
  | { type: 'envoi' | 'verification' }
  | { type: 'incertain'; email: string }
  | { type: 'refus'; champ?: string; message: string }
  | { type: 'cree'; client: Client };

@Component({
  selector: 'app-ajout',
  imports: [ReactiveFormsModule, Coulisses],
  templateUrl: './ajout.html',
})
export class Ajout {
  private readonly injecteur = inject(Injector);
  private readonly carte = viewChild.required<ElementRef<HTMLDialogElement>>('carte');
  private readonly confirmation = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  readonly etat = input.required<EtatAjout>();
  readonly envoyer = output<Saisie>();
  readonly verifier = output<string>();
  readonly quitter = output<void>();
  readonly autre = output<void>();
  readonly date = dateSuisse;
  readonly message = signal('');
  readonly erreurChamp = signal('');
  readonly formulaire = inject(NonNullableFormBuilder).group({
    nom: '',
    prenom: '',
    email: '',
    dateNaissance: '',
  });
  readonly champs = [
    { cle: 'nom', label: 'Nom', type: 'text' },
    { cle: 'prenom', label: 'Prénom', type: 'text' },
    { cle: 'email', label: 'Adresse e-mail', type: 'email' },
    { cle: 'dateNaissance', label: 'Date de naissance', type: 'date' },
  ] as const;

  constructor() {
    afterNextRender(() => {
      this.carte().nativeElement.showModal();
      document.getElementById('nom')?.focus();
    });
    effect(() => {
      const etat = this.etat();
      this.effacerErreur();
      if (etat.type === 'refus') this.signaler(etat.message, etat.champ);
      if (etat.type === 'cree') this.cibler('retour-liste');
      if (etat.type === 'incertain') this.cibler('verifier');
    });
  }

  occupe() {
    return this.etat().type === 'envoi' || this.etat().type === 'verification';
  }

  effacerErreur() {
    this.message.set('');
    this.erreurChamp.set('');
  }

  soumettre() {
    if (this.occupe()) return;
    const etat = this.etat();
    if (etat.type === 'incertain') {
      this.verifier.emit(etat.email);
      return;
    }
    const valeurs = this.formulaire.getRawValue();
    for (const { cle } of this.champs) {
      valeurs[cle] = valeurs[cle].trim();
      if (!valeurs[cle]) {
        this.signaler('Renseignez ce champ.', cle);
        return;
      }
    }
    this.envoyer.emit(valeurs);
  }

  fermer() {
    if (this.occupe()) return;
    // Une date incomplète peut rester visible alors que sa valeur Angular est vide.
    const date = this.carte().nativeElement.querySelector<HTMLInputElement>('input[type=date]');
    const modifie =
      date?.validity.badInput || Object.values(this.formulaire.getRawValue()).some((v) => v !== '');
    if (this.etat().type !== 'cree' && modifie) this.confirmation().nativeElement.showModal();
    else this.sortir();
  }

  sortir() {
    this.confirmation().nativeElement.close();
    this.carte().nativeElement.close();
    this.quitter.emit();
  }

  recommencer() {
    this.formulaire.reset();
    this.autre.emit();
    this.cibler('nom');
  }

  private signaler(message: string, champ?: string) {
    const cible = this.champs.find((c) => c.cle === champ)?.cle;
    this.erreurChamp.set(cible ?? '');
    this.message.set(message);
    this.cibler(cible ?? 'erreur-generale');
  }

  private cibler(id: string) {
    afterNextRender(() => document.getElementById(id)?.focus(), { injector: this.injecteur });
  }
}
