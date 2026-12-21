package ch.banque.clients;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
class ClientService {
    private final ClientRepository clients;
    private final AgeMinimum age;
    private final Clock horloge;
    private final Mesures mesures;

    ClientService(ClientRepository clients, AgeMinimum age, Clock horloge, Mesures mesures) {
        this.mesures = mesures;
        this.age = age;
        this.horloge = horloge;
        this.clients = clients;
    }

    Client creer(SaisieClient saisie) {
        mesures.age(() -> age.verifier(saisie.dateNaissance(), LocalDate.now(horloge)));
        return mesures.base(() -> clients.inserer(saisie)).orElseThrow(EmailDejaUtilise::new);
    }

    Client modifier(UUID id, String version, SaisieClient saisie) {
        Client lu = verifierVersion(id, version);
        if (!lu.dateNaissance().equals(saisie.dateNaissance())) {
            mesures.age(() -> age.verifier(saisie.dateNaissance(), LocalDate.now(horloge)));
        }
        try {
            return mesures.base(() -> clients.modifier(lu, saisie)).orElseThrow(VersionPerimee::new);
        } catch (DuplicateKeyException conflit) {
            // L’e-mail est la seule clé unique modifiable.
            throw new EmailDejaUtilise();
        }
    }

    void supprimer(UUID id, String version) {
        Client lu = verifierVersion(id, version);
        if (!mesures.base(() -> clients.supprimer(lu))) throw new VersionPerimee();
    }

    private Client verifierVersion(UUID id, String version) {
        if (version == null || version.isBlank()) throw new VersionManquante();
        Client lu = consulter(id);
        if (!lu.etiquette().equals(version)) throw new VersionPerimee();
        return lu;
    }

    List<Client> lister() {
        return mesures.base(() -> clients.lister());
    }

    Client consulter(UUID id) {
        return mesures.base(() -> clients.trouver(id)).orElseThrow(ClientIntrouvable::new);
    }

    static class VersionManquante extends RuntimeException {}
    static class VersionPerimee extends RuntimeException {}
    static class EmailDejaUtilise extends RuntimeException {}
    static class ClientIntrouvable extends RuntimeException {}
}
