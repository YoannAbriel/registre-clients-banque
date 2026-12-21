CREATE COLLATION registre.fr_ch (provider = icu, locale = 'fr-CH');

CREATE TABLE registre.client (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nom text COLLATE registre.fr_ch NOT NULL,
    prenom text COLLATE registre.fr_ch NOT NULL,
    email text NOT NULL,
    date_naissance date NOT NULL
);
