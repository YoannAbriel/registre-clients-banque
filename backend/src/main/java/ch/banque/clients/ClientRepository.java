package ch.banque.clients;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ClientRepository {
    private static final String LECTURE = """
            SELECT id, nom, prenom, email, date_naissance, version
            FROM registre.client
            """;

    private final JdbcClient jdbc;

    ClientRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Client> inserer(SaisieClient saisie) {
        return jdbc.sql("""
                INSERT INTO registre.client (nom, prenom, email, date_naissance)
                VALUES (:nom, :prenom, :email, :naissance)
                ON CONFLICT (lower(email)) DO NOTHING
                RETURNING id, nom, prenom, email, date_naissance, version
                """)
                .param("nom", saisie.nom()).param("prenom", saisie.prenom())
                .param("email", saisie.email()).param("naissance", saisie.dateNaissance())
                .query(Client.class).optional();
    }

    // La condition de version protège aussi l’intervalle entre la lecture et l’écriture.
    Optional<Client> modifier(Client lu, SaisieClient saisie) {
        return jdbc.sql("""
                UPDATE registre.client
                SET nom = :nom, prenom = :prenom, email = :email, date_naissance = :naissance
                WHERE id = :id AND version = :version
                RETURNING id, nom, prenom, email, date_naissance, version
                """)
                .param("id", lu.id()).param("version", lu.version())
                .param("nom", saisie.nom()).param("prenom", saisie.prenom())
                .param("email", saisie.email()).param("naissance", saisie.dateNaissance())
                .query(Client.class).optional();
    }

    boolean supprimer(Client lu) {
        return jdbc.sql("DELETE FROM registre.client WHERE id = :id AND version = :version")
                .param("id", lu.id()).param("version", lu.version()).update() == 1;
    }

    List<Client> lister() {
        return jdbc.sql(LECTURE + "ORDER BY nom, prenom, id").query(Client.class).list();
    }

    Optional<Client> trouver(UUID id) {
        return jdbc.sql(LECTURE + "WHERE id = :id").param("id", id).query(Client.class).optional();
    }
}
