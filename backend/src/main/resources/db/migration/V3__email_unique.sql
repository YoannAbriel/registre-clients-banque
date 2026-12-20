-- Conserver l’écriture saisie tout en interdisant deux variantes de casse.
CREATE UNIQUE INDEX client_email_unique ON registre.client (lower(email));
