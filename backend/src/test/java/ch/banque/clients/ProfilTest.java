package ch.banque.clients;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ProfilTest {
    @Test
    void exigeUnSeulEnvironnementConnu() {
        assertEquals("dev", Profil.unique("dev"));
        assertEquals("recette", Profil.unique("recette"));
        assertThrows(IllegalStateException.class, () -> Profil.unique());
        assertThrows(IllegalStateException.class, () -> Profil.unique("prod"));
        assertThrows(IllegalStateException.class, () -> Profil.unique("dev", "recette"));
    }

    @Test
    void refuseUneConnexionAuMauvaisEnvironnement() {
        Profil.verifierBase("dev", "clients_dev");
        Profil.verifierBase("recette", "clients_recette");
        assertThrows(IllegalStateException.class, () -> Profil.verifierBase("dev", "clients_recette"));
        assertThrows(IllegalStateException.class, () -> Profil.verifierBase("recette", "clients_dev"));
    }
}
