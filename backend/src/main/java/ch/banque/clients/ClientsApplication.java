package ch.banque.clients;

import java.time.Clock;
import java.time.ZoneId;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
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

    @Bean
    AgeMinimum ageMinimum(Environment configuration) {
        String valeur = configuration.getProperty("clients.age.minimum", "18");
        if (!valeur.matches("[0-9]+")) {
            throw new IllegalArgumentException("Âge minimum invalide. Utilisez un entier positif ou nul.");
        }
        return new AgeMinimum(Integer.parseInt(valeur));
    }

    @Bean
    Clock horloge() {
        return Clock.system(ZoneId.of("Europe/Zurich"));
    }

    // Avant l’ouverture du serveur, interroger la base réellement connectée.
    @Bean
    SmartInitializingSingleton preparerBase(Environment environment, JdbcClient jdbc, DataSource source) {
        return () -> {
            String profil = Profil.unique(environment.getActiveProfiles());
            String base = jdbc.sql("SELECT current_database()").query(String.class).single();
            Profil.verifierBase(profil, base);
            log.info("Connexion vérifiée pour {} sur {}", profil, base);

            // Vérifier la cible avant la première écriture, y compris avec un volume existant.
            String[] scripts = "dev".equals(profil)
                    ? new String[]{"classpath:db/migration", "classpath:db/dev"}
                    : new String[]{"classpath:db/migration"};
            Flyway.configure().dataSource(source).defaultSchema("registre")
                    .createSchemas(false).locations(scripts).load().migrate();
        };
    }
}
