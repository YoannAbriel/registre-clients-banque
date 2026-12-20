-- Garder la correction en attente jusqu’à ce que la suppression vise la même ligne.
BEGIN;
UPDATE registre.client SET nom = 'Corrigé' WHERE email = 'zoe@example.org';
DO $$
BEGIN
    FOR essai IN 1..160 LOOP
        IF EXISTS (SELECT FROM pg_locks WHERE NOT granted
                   AND pg_backend_pid() = ANY(pg_blocking_pids(pid))) THEN
            RETURN;
        END IF;
        PERFORM pg_sleep(0.05);
    END LOOP;
    RAISE EXCEPTION 'Aucune suppression bloquée par la correction';
END;
$$;
COMMIT;
