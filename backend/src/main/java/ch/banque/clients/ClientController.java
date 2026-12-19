package ch.banque.clients;

import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/clients")
class ClientController {
    private final ClientService clients;

    ClientController(ClientService clients) {
        this.clients = clients;
    }

    @GetMapping
    List<Client> lister() {
        return clients.lister();
    }

    @GetMapping("/{id}")
    Client consulter(@PathVariable String id) {
        return clients.consulter(identifiant(id));
    }

    // UUID.fromString accepte aussi des formes abrégées comme 1-1-1-1-1.
    static UUID identifiant(String valeur) {
        UUID id;
        try {
            id = UUID.fromString(valeur);
        } catch (IllegalArgumentException e) {
            throw new IdentifiantInvalide();
        }
        if (!id.toString().equalsIgnoreCase(valeur)) {
            throw new IdentifiantInvalide();
        }
        return id;
    }

    static class IdentifiantInvalide extends RuntimeException {}
}
