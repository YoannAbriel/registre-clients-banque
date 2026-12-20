package ch.banque.clients;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

// Une instance par requête. Aucune fiche, requête SQL ou exception n’est conservée.
@Component
@RequestScope
class Mesures {
    private final List<String> etapes = new ArrayList<>();
    private boolean baseSollicitee;
    private long debut = System.nanoTime();

    void demarrer() {
        debut = System.nanoTime();
    }

    void age(Runnable verification) {
        long depart = System.nanoTime();
        try {
            verification.run();
        } finally {
            etapes.add(duree("age", depart));
        }
    }

    <T> T base(Supplier<T> operation) {
        baseSollicitee = true;
        long depart = System.nanoTime();
        try {
            T resultat = operation.get();
            etapes.add(duree("db", depart));
            return resultat;
        } catch (DuplicateKeyException conflit) {
            // PostgreSQL a répondu et refusé le doublon. La connexion fonctionne.
            etapes.add(duree("db", depart));
            throw conflit;
        } catch (RuntimeException erreur) {
            // Une tentative JDBC en échec ne prouve pas que PostgreSQL a exécuté la requête.
            etapes.add(duree("jdbc_error", depart));
            throw erreur;
        }
    }

    String entete() {
        String temps = etapes.isEmpty() ? "" : ", " + String.join(", ", etapes);
        return duree("spring", debut) + temps + (baseSollicitee ? "" : ", no_db");
    }

    private static String duree(String nom, long depart) {
        long micros = (System.nanoTime() - depart) / 1000;
        return nom + ";dur=" + micros / 1000.0;
    }
}
