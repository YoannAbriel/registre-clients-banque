package ch.banque.clients;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;

@SpringBootApplication
public class ClientsApplication {
    private static final Logger log = LoggerFactory.getLogger(ClientsApplication.class);

    public static void main(String[] args) {
        SpringApplication application = new SpringApplication(ClientsApplication.class);
        application.addInitializers(context -> Profil.unique(context.getEnvironment().getActiveProfiles()));
        application.run(args);
    }

    // Avant l’ouverture du serveur, interroger la base réellement connectée.
    @Bean
    SmartInitializingSingleton verifierConnexion(Environment environment, JdbcClient jdbc) {
        return () -> {
            String profil = Profil.unique(environment.getActiveProfiles());
            String base = jdbc.sql("SELECT current_database()").query(String.class).single();
            Profil.verifierBase(profil, base);
            log.info("Connexion vérifiée pour {} sur {}", profil, base);
        };
    }
}
