package ch.banque.clients;

final class Profil {
    private Profil() {}

    static String unique(String... profils) {
        if (profils.length != 1 || !("dev".equals(profils[0]) || "recette".equals(profils[0]))) {
            throw new IllegalStateException("Choisir un seul profil Spring parmi dev et recette.");
        }
        return profils[0];
    }

    static void verifierBase(String profil, String base) {
        if (!("clients_" + profil).equals(base)) {
            throw new IllegalStateException("La base PostgreSQL ne correspond pas au profil actif.");
        }
    }
}
