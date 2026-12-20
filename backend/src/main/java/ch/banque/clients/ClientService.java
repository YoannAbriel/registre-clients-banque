package ch.banque.clients;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
class ClientService {
    private final ClientRepository clients;
    private final AgeMinimum age;
    private final Clock horloge;

    ClientService(ClientRepository clients, AgeMinimum age, Clock horloge) {
        this.age = age;
        this.horloge = horloge;
        this.clients = clients;
    }

    Client creer(SaisieClient saisie) {
        age.verifier(saisie.dateNaissance(), LocalDate.now(horloge));
        return clients.inserer(saisie).orElseThrow(EmailDejaUtilise::new);
    }

    List<Client> lister() {
        return clients.lister();
    }

    Client consulter(UUID id) {
        return clients.trouver(id).orElseThrow(ClientIntrouvable::new);
    }

    static class EmailDejaUtilise extends RuntimeException {}
    static class ClientIntrouvable extends RuntimeException {}
}
