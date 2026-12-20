package ch.banque.clients;

import java.net.URI;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.TransientDataAccessResourceException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = ClientController.class)
class ErreursClients {
    @ExceptionHandler(ClientController.IdentifiantInvalide.class)
    ProblemDetail identifiant() {
        return erreur(HttpStatus.BAD_REQUEST, "Identifiant incorrect", "Un UUID complet est attendu.");
    }

    @ExceptionHandler(ClientService.ClientIntrouvable.class)
    ProblemDetail absent() {
        return erreur(HttpStatus.NOT_FOUND, "Client introuvable", "Actualisez la liste des clients.");
    }

    @ExceptionHandler({DataAccessResourceFailureException.class, TransientDataAccessResourceException.class})
    ProblemDetail indisponible() {
        return erreur(HttpStatus.SERVICE_UNAVAILABLE, "Base indisponible", "Réessayez dans quelques instants.");
    }

    @ExceptionHandler(RuntimeException.class)
    ProblemDetail inattendue() {
        return erreur(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur interne", "Impossible de lire les clients.");
    }

    private ProblemDetail erreur(HttpStatus statut, String titre, String detail) {
        ProblemDetail probleme = ProblemDetail.forStatusAndDetail(statut, detail);
        probleme.setTitle(titre);
        probleme.setInstance(URI.create("/api/clients"));
        return probleme;
    }
}
