package ch.banque.clients;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
class ClientService {
    private final ClientRepository clients;

    ClientService(ClientRepository clients) {
        this.clients = clients;
    }

    List<Client> lister() {
        return clients.lister();
    }

    Client consulter(UUID id) {
        return clients.trouver(id).orElseThrow(ClientIntrouvable::new);
    }

    static class ClientIntrouvable extends RuntimeException {}
}
