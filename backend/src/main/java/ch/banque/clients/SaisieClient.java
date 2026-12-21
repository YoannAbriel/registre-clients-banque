package ch.banque.clients;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

record SaisieClient(String nom, String prenom, String email, LocalDate dateNaissance) {
    private static final Pattern PARTIE_LOCALE = Pattern.compile("[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+");
    private static final String LABEL = "[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?";
    private static final Pattern DOMAINE = Pattern.compile(LABEL + "(?:\\." + LABEL + ")+");

    static SaisieClient lire(JsonNode corps) {
        if (!corps.isObject()) throw new SaisieInvalide(null, "Une fiche est attendue.");
        if (corps.has("id")) throw new SaisieInvalide("id", "Le serveur attribue l’identifiant.");
        String nom = texte(corps, "nom", 100);
        String prenom = texte(corps, "prenom", 100);
        String email = texte(corps, "email", 254);
        verifierEmail(email);
        String date = texte(corps, "dateNaissance", 10);
        if (corps.size() != 4) throw new SaisieInvalide(null, "Champ inconnu dans la fiche.");
        try {
            LocalDate naissance = LocalDate.parse(date);
            if (naissance.getYear() > 0) return new SaisieClient(nom, prenom, email, naissance);
        } catch (DateTimeParseException ignore) {
            // La réponse ne doit pas inclure la valeur saisie.
        }
        throw new SaisieInvalide("dateNaissance", "Utilisez une date réelle au format AAAA-MM-JJ.");
    }

    private static String texte(JsonNode corps, String champ, int maximum) {
        JsonNode valeur = corps.get(champ);
        if (valeur == null || !valeur.isString()) {
            throw new SaisieInvalide(champ, "Une valeur texte est obligatoire.");
        }
        String brut = valeur.asString();
        int debut = 0;
        int fin = brut.length();
        while (debut < fin && espace(brut.charAt(debut))) debut++;
        while (fin > debut && espace(brut.charAt(fin - 1))) fin--;
        String texte = brut.substring(debut, fin);
        if (texte.isEmpty()
                || texte.codePoints().anyMatch(c -> Character.isISOControl(c)
                        || Character.getType(c) == Character.SURROGATE)) {
            throw new SaisieInvalide(champ, "Saisissez un texte non vide sans caractère de contrôle.");
        }
        if (texte.codePointCount(0, texte.length()) > maximum) {
            throw new SaisieInvalide(champ, "Limite de " + maximum + " caractères.");
        }
        return texte;
    }

    private static boolean espace(char c) {
        return Character.isWhitespace(c) || Character.isSpaceChar(c);
    }

    private static void verifierEmail(String email) {
        int arobase = email.indexOf('@');
        if (arobase < 1 || arobase > 64 || email.startsWith(".") || email.contains("..")
                || email.charAt(arobase - 1) == '.'
                || !PARTIE_LOCALE.matcher(email.substring(0, arobase)).matches()
                || !DOMAINE.matcher(email.substring(arobase + 1)).matches()) {
            throw new SaisieInvalide("email", "Vérifiez le format de l’adresse e-mail.");
        }
    }
}
