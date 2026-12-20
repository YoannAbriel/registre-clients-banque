package ch.banque.clients;

import java.net.URI;
import java.sql.SQLException;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.TransientDataAccessResourceException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = ClientController.class)
class ErreursClients {
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ProblemDetail formatRefuse() {
        return erreur(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Format non pris en charge",
                "Envoyez la fiche au format JSON avec le type application/json.");
    }

    @ExceptionHandler(LimiteFiche.FicheTropGrande.class)
    ProblemDetail tropGrande() {
        return erreur(HttpStatus.valueOf(413), "Fiche trop volumineuse",
                "Limitez la fiche à 16 Kio.");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail illisible() {
        return erreur(HttpStatus.BAD_REQUEST, "Fiche incorrecte", "Vérifiez le format JSON.");
    }

    @ExceptionHandler(SaisieInvalide.class)
    ProblemDetail saisie(SaisieInvalide refus) {
        ProblemDetail probleme = erreur(HttpStatus.BAD_REQUEST, "Fiche incorrecte", refus.getMessage());
        if (refus.champ != null) probleme.setProperty("champ", refus.champ);
        if (refus.ageMinimum != null) probleme.setProperty("ageMinimum", refus.ageMinimum);
        return probleme;
    }

    @ExceptionHandler(ClientService.VersionManquante.class)
    ProblemDetail versionManquante() {
        return erreur(HttpStatus.PRECONDITION_REQUIRED, "Version requise",
                "Ouvrez la fiche et renvoyez sa version dans If-Match.");
    }

    @ExceptionHandler(ClientService.VersionPerimee.class)
    ProblemDetail versionPerimee() {
        return erreur(HttpStatus.PRECONDITION_FAILED, "Version incorrecte",
                "Relisez la fiche avant de la modifier ou de la supprimer.");
    }

    @ExceptionHandler(ClientService.EmailDejaUtilise.class)
    ProblemDetail doublon() {
        ProblemDetail probleme = erreur(HttpStatus.CONFLICT, "Adresse déjà utilisée",
                "Cette adresse e-mail appartient déjà à une fiche.");
        probleme.setProperty("champ", "email");
        return probleme;
    }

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
        return erreur(HttpStatus.SERVICE_UNAVAILABLE, "Base indisponible", "Vérifiez les données avant tout nouvel envoi.");
    }

    @ExceptionHandler(DataAccessException.class)
    ProblemDetail erreurBase(DataAccessException erreur) {
        // Seul PostgreSQL peut confirmer l’annulation (SQLSTATE query_canceled).
        if (erreur.getMostSpecificCause() instanceof SQLException sql && "57014".equals(sql.getSQLState())) {
            ProblemDetail probleme = erreur(HttpStatus.SERVICE_UNAVAILABLE, "Demande annulée",
                    "Le délai est dépassé. La base a annulé la demande.");
            probleme.setProperty("annulationConfirmee", true);
            return probleme;
        }
        return inattendue();
    }

    @ExceptionHandler(RuntimeException.class)
    ProblemDetail inattendue() {
        return erreur(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur interne", "Impossible de traiter la demande.");
    }

    private ProblemDetail erreur(HttpStatus statut, String titre, String detail) {
        ProblemDetail probleme = ProblemDetail.forStatusAndDetail(statut, detail);
        probleme.setTitle(titre);
        probleme.setInstance(URI.create("/api/clients"));
        return probleme;
    }
}
