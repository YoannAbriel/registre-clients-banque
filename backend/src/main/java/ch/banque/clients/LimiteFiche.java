package ch.banque.clients;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Type;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.RequestBodyAdviceAdapter;

// Même limite que Nginx pour les créations et modifications envoyées directement à Java.
@ControllerAdvice(assignableTypes = ClientController.class)
class LimiteFiche extends RequestBodyAdviceAdapter {
    private static final int MAX_OCTETS = 16 * 1024;

    @Override
    public boolean supports(MethodParameter parametre, Type type,
            Class<? extends HttpMessageConverter<?>> convertisseur) {
        return true;
    }

    @Override
    public HttpInputMessage beforeBodyRead(HttpInputMessage message, MethodParameter parametre,
            Type type, Class<? extends HttpMessageConverter<?>> convertisseur) throws IOException {
        if (message.getHeaders().getContentLength() > MAX_OCTETS) throw new FicheTropGrande();
        // Lire un octet de plus pour détecter un dépassement sans Content-Length.
        byte[] contenu = message.getBody().readNBytes(MAX_OCTETS + 1);
        if (contenu.length > MAX_OCTETS) throw new FicheTropGrande();
        return new Corps(message.getHeaders(), new ByteArrayInputStream(contenu));
    }

    private record Corps(HttpHeaders getHeaders, InputStream getBody) implements HttpInputMessage {}

    static class FicheTropGrande extends RuntimeException {}
}
