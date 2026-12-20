ALTER TABLE registre.client ADD COLUMN version bigint NOT NULL DEFAULT 1;

-- Une correction SQL directe doit aussi rendre les anciens onglets périmés.
CREATE FUNCTION registre.avancer_version() RETURNS trigger AS $$
BEGIN
    NEW.version := OLD.version + 1;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER version_client BEFORE UPDATE ON registre.client
    FOR EACH ROW EXECUTE FUNCTION registre.avancer_version();
