package ch.banque.clients;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AgeMinimumTest {
    private final LocalDate aujourdHui = LocalDate.of(2026, 12, 19);

    @Test
    void accepteLeJourDeLAnniversaireMaisPasLaVeille() {
        for (int seuil : new int[]{18, 21}) {
            AgeMinimum age = new AgeMinimum(seuil);
            LocalDate naissance = LocalDate.of(2026 - seuil, 12, 19);
            var refus = assertThrows(SaisieInvalide.class,
                    () -> age.verifier(naissance, aujourdHui.minusDays(1)));
            assertEquals("dateNaissance", refus.champ);
            assertEquals(seuil, refus.ageMinimum);
            age.verifier(naissance, aujourdHui);
            age.verifier(naissance, aujourdHui.plusDays(1));
        }
    }

    @Test
    void anniversaireDu29Fevrier() {
        LocalDate naissance = LocalDate.of(2008, 2, 29);
        AgeMinimum age = new AgeMinimum(18);
        assertThrows(SaisieInvalide.class, () -> age.verifier(naissance, LocalDate.of(2026, 2, 28)));
        age.verifier(naissance, LocalDate.of(2026, 3, 1));
        new AgeMinimum(20).verifier(naissance, LocalDate.of(2028, 2, 29));
    }

    @Test
    void refuseLeFuturMemeSansMinimum() {
        AgeMinimum age = new AgeMinimum(0);
        age.verifier(aujourdHui, aujourdHui);
        assertThrows(SaisieInvalide.class, () -> age.verifier(aujourdHui.plusDays(1), aujourdHui));
    }

    @Test
    void refuseUnSeuilNegatif() {
        assertThrows(IllegalArgumentException.class, () -> new AgeMinimum(-1));
    }
}
