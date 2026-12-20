package ch.banque.clients;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDate;
import java.util.UUID;

public record Client(UUID id, String nom, String prenom, String email, LocalDate dateNaissance,
                     @JsonIgnore long version) {
    // L’identifiant empêche de réutiliser la version d’un homonyme.
    String etiquette() {
        return "\"" + id + ":" + version + "\"";
    }
}
