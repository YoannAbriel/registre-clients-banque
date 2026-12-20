import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Client, ClientsApi, dateSuisse, FicheLue, Saisie } from './clients';
import { champs, Comparaison } from './comparaison';
import { Coulisses } from './coulisses';

export type Operation =
  { type: 'ajout' } | { type: 'modification' | 'suppression'; fiche: FicheLue };

export interface Retour {
  actualiser: boolean;
  ouvrir?: string;
}

type Etat =
  | { type: 'saisie' | 'envoi' | 'verification' | 'disparue' }
  | { type: 'relire'; raison: string }
  | { type: 'comparaison'; recente: FicheLue; saisie: Saisie }
  | { type: 'succes'; client: Client };

@Component({
  selector: 'app-edition',
  imports: [ReactiveFormsModule, Coulisses, Comparaison],
  templateUrl: './edition.html',
})
export class Edition {
  private readonly api = inject(ClientsApi);
  private readonly injecteur = inject(Injector);
  private readonly carte = viewChild.required<ElementRef<HTMLDialogElement>>('carte');
  private readonly confirmation = viewChild.required<ElementRef<HTMLDialogElement>>('confirmation');
  readonly operation = input.required<Operation>();
  readonly quitter = output<Retour>();
  readonly etat = signal<Etat>({ type: 'saisie' });
  readonly date = dateSuisse;
  readonly message = signal('');
  readonly erreurChamp = signal('');
  private readonly validationDemandee = signal(false);
  readonly champs = champs;
  readonly formulaire = inject(NonNullableFormBuilder).group({
    nom: '',
    prenom: '',
    email: '',
    dateNaissance: '',
  });
  fiche?: FicheLue;
  private actualiser = false;

  ngOnInit() {
    const action = this.operation();
    if (action.type !== 'ajout') {
      this.fiche = action.fiche;
      this.formulaire.reset(action.fiche);
    }
    afterNextRender(
      () => {
        this.carte().nativeElement.showModal();
        document.getElementById(action.type === 'suppression' ? 'annuler' : 'nom')?.focus();
      },
      { injector: this.injecteur },
    );
  }

  occupe() {
    return this.etat().type === 'envoi' || this.etat().type === 'verification';
  }

  erreurPour(cle: keyof Saisie) {
    if (this.validationDemandee() && !this.formulaire.controls[cle].value.trim()) {
      return 'Renseignez ce champ.';
    }
    return this.erreurChamp() === cle ? this.message() : '';
  }

  effacerErreur(cle?: keyof Saisie) {
    if (cle && this.erreurChamp() && this.erreurChamp() !== cle) return;
    this.message.set('');
    this.erreurChamp.set('');
  }

  // Quand la carte change de hauteur, le second appui peut tomber sur le fond ou sur Enregistrer.
  // Dans un champ, le double clic doit toujours sélectionner un mot.
  filtrerClic(event: MouseEvent) {
    if (event.detail > 1 && !(event.target instanceof HTMLInputElement)) event.preventDefault();
  }

  supprimer() {
    const fiche = this.fiche;
    if (!fiche || this.operation().type !== 'suppression' || this.etat().type !== 'saisie') return;
    this.effacerErreur();
    this.etat.set({ type: 'envoi' });
    this.api.supprimer(fiche).subscribe({
      next: () => this.succes(fiche),
      error: (e) => this.refus(e),
    });
  }

  // Comparer les mêmes valeurs qu’à l’envoi, même si la saisie contient des espaces.
  private valeursNettes() {
    const valeurs = this.formulaire.getRawValue();
    for (const { cle } of this.champs) valeurs[cle] = valeurs[cle].trim();
    return valeurs;
  }

  soumettre() {
    if (this.etat().type !== 'saisie' || this.operation().type === 'suppression') return;
    const valeurs = this.valeursNettes();
    this.validationDemandee.set(true);
    const premierVide = this.champs.find(({ cle }) => !valeurs[cle]);
    if (premierVide) {
      this.cibler(premierVide.cle);
      return;
    }
    const fiche = this.fiche;
    this.effacerErreur();
    this.etat.set({ type: 'envoi' });
    const requete = fiche ? this.api.modifier(fiche, valeurs) : this.api.creer(valeurs);
    requete.subscribe({
      next: (client) => this.succes(client),
      error: (e) => this.refus(e),
    });
  }

  private succes(client: Client) {
    this.actualiser = true;
    this.etat.set({ type: 'succes', client });
    this.cibler('retour');
  }

  private refus(e: HttpErrorResponse) {
    if (this.fiche && e.status === 404) {
      this.disparue();
    } else if (this.fiche && (e.status === 412 || e.status === 428)) {
      this.demanderLecture(
        'La fiche a changé ou sa version est absente. Votre demande a été bloquée.',
      );
    } else if (e.status === 503 && e.error?.annulationConfirmee === true) {
      this.etat.set({ type: 'saisie' });
      this.signaler('La base a annulé la demande. Vous pouvez réessayer.');
    } else if (e.status >= 400 && e.status < 500) {
      this.etat.set({ type: 'saisie' });
      if (e.status === 400 || e.status === 409) {
        this.signaler(e.error?.detail ?? 'Vérifiez les champs de la fiche.', e.error?.champ);
      } else {
        this.signaler('Envoi refusé. Vérifiez le format et la taille de la fiche.');
      }
    } else {
      // Une réponse perdue peut cacher une écriture réussie.
      const raison =
        this.operation().type === 'suppression'
          ? 'Suppression non confirmée.'
          : 'Enregistrement non confirmé.';
      this.demanderLecture(raison + ' Vérifiez les données sans renvoyer la demande.');
    }
  }

  private demanderLecture(raison: string) {
    this.actualiser = true;
    this.etat.set({ type: 'relire', raison });
    this.cibler('verifier');
  }

  private disparue() {
    this.actualiser = true;
    this.etat.set({ type: 'disparue' });
    this.cibler('absente');
  }

  verifier() {
    if (this.etat().type !== 'relire') return;
    this.etat.set({ type: 'verification' });
    const saisie = this.valeursNettes();
    const fiche = this.fiche;
    if (!fiche) {
      this.api.lister('verification').subscribe({
        next: (clients) => {
          const existe = clients.some((c) => c.email.toLowerCase() === saisie.email.toLowerCase());
          if (existe) {
            this.etat.set({ type: 'saisie' });
            this.signaler(
              'Une fiche utilise déjà cette adresse. Consultez la liste avant de continuer.',
              'email',
            );
          } else {
            this.demanderLecture(
              'Adresse absente pour le moment. La création peut être encore en cours. Vérifiez à nouveau dans quelques instants.',
            );
          }
        },
        error: () => this.demanderLecture('Liste inaccessible. Réessayez la vérification.'),
      });
      return;
    }
    this.api.consulter(fiche.id, 'verification').subscribe({
      next: (recente) => {
        // Tant que la version reste identique, une écriture tardive reste possible.
        if (recente.version === fiche.version) {
          this.demanderLecture(
            'Version inchangée. La demande peut être encore en cours. Vérifiez à nouveau dans quelques instants.',
          );
        } else if (this.operation().type === 'suppression') {
          this.fiche = recente;
          this.etat.set({ type: 'saisie' });
          this.cibler('annuler');
        } else {
          this.etat.set({ type: 'comparaison', recente, saisie });
          this.cibler('reprendre');
        }
      },
      error: (e: HttpErrorResponse) =>
        e.status === 404
          ? this.disparue()
          : this.demanderLecture('Fiche inaccessible. Réessayez la lecture.'),
    });
  }

  reprendre(saisie: Saisie) {
    const etat = this.etat();
    if (etat.type !== 'comparaison') return;
    this.fiche = etat.recente;
    this.formulaire.reset(saisie);
    this.etat.set({ type: 'saisie' });
    this.cibler('nom');
  }

  fermer() {
    if (this.occupe()) return;
    const date = this.carte().nativeElement.querySelector<HTMLInputElement>('input[type=date]');
    const valeurs = this.formulaire.getRawValue();
    const modifie =
      date?.validity.badInput ||
      champs.some(({ cle }) => valeurs[cle] !== (this.fiche?.[cle] ?? ''));
    if (this.operation().type !== 'suppression' && this.etat().type !== 'succes' && modifie) {
      this.confirmation().nativeElement.showModal();
    } else this.sortir();
  }

  sortir() {
    this.confirmation().nativeElement.close();
    this.carte().nativeElement.close();
    const ouvrir =
      this.operation().type === 'modification' && this.etat().type === 'succes'
        ? this.fiche?.id
        : undefined;
    this.quitter.emit({ actualiser: this.actualiser, ouvrir });
  }

  recommencer() {
    this.validationDemandee.set(false);
    this.formulaire.reset();
    this.etat.set({ type: 'saisie' });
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
