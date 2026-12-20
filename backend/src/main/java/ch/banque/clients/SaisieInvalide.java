package ch.banque.clients;

class SaisieInvalide extends RuntimeException {
    final String champ;
    final Integer ageMinimum;

    SaisieInvalide(String champ, String message) {
        this(champ, message, null);
    }

    SaisieInvalide(String champ, String message, Integer ageMinimum) {
        super(message);
        this.champ = champ;
        this.ageMinimum = ageMinimum;
    }
}
