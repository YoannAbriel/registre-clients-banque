package ch.banque.clients;

import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

@RestControllerAdvice(assignableTypes = {ClientController.class, ErreursClients.class})
class Chronometrage implements ResponseBodyAdvice<Object> {
    private final Mesures mesures;

    Chronometrage(Mesures mesures) {
        this.mesures = mesures;
    }

    // Avant la lecture des paramètres du contrôleur, y compris pour une saisie refusée.
    @ModelAttribute
    void demarrer() {
        mesures.demarrer();
    }

    @Override
    public boolean supports(MethodParameter retour, Class<? extends HttpMessageConverter<?>> convertisseur) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object corps, MethodParameter retour, MediaType type,
            Class<? extends HttpMessageConverter<?>> convertisseur,
            ServerHttpRequest requete, ServerHttpResponse reponse) {
        reponse.getHeaders().set("Server-Timing", mesures.entete());
        return corps;
    }
}
