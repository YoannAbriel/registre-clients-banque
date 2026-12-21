package ch.banque.clients;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class MesuresTest {
    @Test
    void distingueUnAppelConfirmeEtUnEchecSansExposerLeMessage() {
        Mesures ok = new Mesures();
        assertEquals("retour", ok.base(() -> "retour"));
        assertTrue(ok.entete().matches("spring;dur=[0-9.]+, db;dur=[0-9.]+"));
        Mesures echec = new Mesures();
        var panne = new IllegalStateException("détail privé");
        assertSame(panne, assertThrows(IllegalStateException.class,
                () -> echec.base(() -> { throw panne; })));
        assertTrue(echec.entete().matches("spring;dur=[0-9.]+, jdbc_error;dur=[0-9.]+"));
    }

    @Test
    void mesureLeControleMemeEnCasDeRefusSansAccesALaBase() {
        Mesures mesures = new Mesures();
        assertThrows(IllegalArgumentException.class, () -> mesures.age(() -> {
            throw new IllegalArgumentException();
        }));
        assertTrue(mesures.entete().matches("spring;dur=[0-9.]+, age;dur=[0-9.]+, no_db"));
        assertTrue(new Mesures().entete().matches("spring;dur=[0-9.]+, no_db"));
    }
}
