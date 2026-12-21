package ch.banque.clients;

import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;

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

    @PostMapping(produces = "application/json;charset=UTF-8")
    ResponseEntity<Client> creer(@RequestBody JsonNode corps) {
        Client client = clients.creer(SaisieClient.lire(corps));
        // Même si le navigateur propose plusieurs encodages, écrire le JSON en UTF-8.
        return ResponseEntity.created(URI.create("/api/clients/" + client.id()))
                .contentType(MediaType.APPLICATION_JSON)
                .body(client);
    }

    @GetMapping("/{id}")
    ResponseEntity<Client> consulter(@PathVariable String id) {
        Client client = clients.consulter(identifiant(id));
        return ResponseEntity.ok().eTag(client.etiquette()).body(client);
    }

    @PutMapping(value = "/{id}", produces = "application/json;charset=UTF-8")
    ResponseEntity<Client> modifier(@PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String version,
            @RequestBody JsonNode corps) {
        Client client = clients.modifier(identifiant(id), version, SaisieClient.lire(corps));
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(client);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> supprimer(@PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String version) {
        clients.supprimer(identifiant(id), version);
        return ResponseEntity.noContent().build();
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
