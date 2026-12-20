package ch.banque.clients;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ClientRepository {
    private static final String LECTURE = """
            SELECT id, nom, prenom, email, date_naissance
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
                RETURNING id, nom, prenom, email, date_naissance
                """)
                .param("nom", saisie.nom()).param("prenom", saisie.prenom())
                .param("email", saisie.email()).param("naissance", saisie.dateNaissance())
                .query(Client.class).optional();
    }

    List<Client> lister() {
        return jdbc.sql(LECTURE + "ORDER BY nom, prenom, id").query(Client.class).list();
    }

    Optional<Client> trouver(UUID id) {
        return jdbc.sql(LECTURE + "WHERE id = :id").param("id", id).query(Client.class).optional();
    }
}
