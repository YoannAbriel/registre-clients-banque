-- Exécuté par PostgreSQL uniquement à la création du volume.
SELECT replace(current_database(), 'clients_', 'app_') AS app_user,
       rtrim(pg_read_file('/run/secrets/app_password'), E'\r\n') AS app_password
\gset
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password';
