package ch.banque.clients;

import java.time.LocalDate;
import java.time.Period;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class AgeMinimum {
    private final int seuil;

    AgeMinimum(@Value("${clients.age.minimum:18}") int seuil) {
        if (seuil < 0) throw new IllegalArgumentException("Âge minimum négatif.");
        this.seuil = seuil;
    }

    void verifier(LocalDate naissance, LocalDate aujourdHui) {
        if (naissance.isAfter(aujourdHui)) {
            throw new SaisieInvalide("dateNaissance", "La date de naissance est dans le futur.");
        }
        // Les années révolues passent au 1er mars pour un 29 février hors année bissextile.
        if (Period.between(naissance, aujourdHui).getYears() < seuil) {
            throw new SaisieInvalide("dateNaissance", "Âge minimum requis de " + seuil + " ans.", seuil);
        }
    }
}
