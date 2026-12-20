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

    List<Client> lister() {
        return jdbc.sql(LECTURE + "ORDER BY nom, prenom, id").query(Client.class).list();
    }

    Optional<Client> trouver(UUID id) {
        return jdbc.sql(LECTURE + "WHERE id = :id").param("id", id).query(Client.class).optional();
    }
}
