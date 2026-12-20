"""Création sur les deux profils jetables. N'utiliser que des fiches fictives."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import UUID
from zoneinfo import ZoneInfo

from lecture import get


def envoyer(port, corps, accept="*/*"):
    requete = Request(f"http://127.0.0.1:{port}/api/clients", data=corps,
                      headers={"Content-Type": "application/json", "Accept": accept})
    try:
        reponse = urlopen(requete, timeout=12)
    except HTTPError as erreur:
        reponse = erreur
    with reponse:
        return reponse.status, reponse.headers, json.load(reponse)


def creer(port, champs):
    return envoyer(port, json.dumps(champs).encode())


def verifier_erreur(reponse, statut, champ):
    code, entetes, erreur = reponse
    assert code == statut, (code, statut, champ)
    assert entetes.get_content_type() == "application/problem+json"
    assert erreur["status"] == code and erreur["detail"]
    assert erreur.get("champ") == champ
    assert not ({"trace", "exception", "stackTrace"} & erreur.keys())
    assert "example.org" not in str(erreur) and "D’Aubry" not in str(erreur)


def verifier_creation(dev, recette):
    fiche = dict(nom="D’Aubry", prenom="Éloïse-Anne", email="test.creation@example.org",
                 dateNaissance="1994-06-17")
    avant = get(dev)
    for champ, valeur in [("email", "sans-arobase"), ("email", "a b@example.org"),
                          ("nom", "a" * 101), ("email", "a..b@example.org"),
                          ("email", "a@-example.org"), ("email", "a@b..org"),
                          ("prenom", "  "), ("nom", None), ("prenom", 7), ("nom", "a\x00b"),
                          ("dateNaissance", "2023-02-29"), ("dateNaissance", "2999-01-01"),
                          ("dateNaissance", "19/12/2001"), ("id", avant[0]["id"])]:
        verifier_erreur(creer(dev, {**fiche, champ: valeur}), 400, champ)
    for champ in fiche:
        verifier_erreur(creer(dev, {k: v for k, v in fiche.items() if k != champ}), 400, champ)
    for corps in (b'{', b'null', b'[]'):
        verifier_erreur(envoyer(dev, corps), 400, None)
    # Une clé répétée ou une seconde fiche à la suite rendent la demande ambiguë.
    corps = json.dumps(fiche).encode()
    for invalide in (corps[:-1] + b', "nom":"Autre"}', corps + b'{}'):
        verifier_erreur(envoyer(dev, invalide), 400, None)
    verifier_erreur(creer(dev, dict(fiche, nom="a\ud800b")), 400, "nom")
    annee = datetime.now(ZoneInfo("Europe/Zurich")).year
    for port, seuil in ((dev, 18), (recette, 21)):
        jeune = dict(fiche, dateNaissance=f"{annee - seuil + 1}-12-31")
        refus = creer(port, jeune)
        verifier_erreur(refus, 400, "dateNaissance")
        assert refus[2]["ageMinimum"] == seuil
    assert get(dev) == avant and get(recette) == []

    # Négocier la réponse avant l’insertion. Le même e-mail doit ensuite être accepté.
    for format_refuse in ("text/plain", "application/xml", "application/json;charset=ISO-8859-1"):
        requete = Request(f"http://127.0.0.1:{dev}/api/clients", data=corps,
                          headers={"Content-Type": "application/json", "Accept": format_refuse})
        try:
            with urlopen(requete, timeout=12):
                raise AssertionError("Format incompatible accepté")
        except HTTPError as erreur:
            with erreur:
                assert erreur.code == 406 and "Location" not in erreur.headers
        assert get(dev) == avant

    saisie = dict(fiche, nom=" \u00a0D’Aubry\u202f ")
    code, entetes, client = envoyer(dev, json.dumps(saisie).encode(),
                                    "application/json;charset=ISO-8859-1, application/json")
    assert code == 201 and UUID(client["id"])
    assert entetes.get_content_type() == "application/json"
    assert entetes["Location"] == "/api/clients/" + client["id"]
    assert client == {**fiche, "id": client["id"]} == get(dev, "/" + client["id"])
    for email in (fiche["email"], "  TEST.CREATION@Example.ORG "):
        verifier_erreur(creer(dev, dict(fiche, nom="Autre", email=email)), 409, "email")
        assert get(dev, "/" + client["id"]) == client
    assert len(get(dev)) == len(avant) + 1 and get(recette) == []

    # Un seul gagnant même pour deux demandes simultanées.
    with ThreadPoolExecutor(max_workers=2) as pool:
        essais = [pool.submit(creer, dev, dict(fiche, email=email))
                  for email in ("course@example.org", "COURSE@example.org")]
    resultats = sorted((test.result() for test in essais), key=lambda r: r[0])
    assert resultats[0][0] == 201
    verifier_erreur(resultats[1], 409, "email")
    assert len(get(dev)) == len(avant) + 2
    limite = dict(fiche, email="anniversaire@example.org", dateNaissance=f"{annee - 19}-01-01")
    assert creer(dev, limite)[0] == 201
    verifier_erreur(creer(recette, limite), 400, "dateNaissance")
    # La même adresse reste utilisable dans une autre base.
    assert creer(recette, fiche)[0] == 201
    assert len(get(recette)) == 1
    print("OK — création, erreurs sans écriture, doublons, concurrence et seuils 18/21.")


if __name__ == "__main__":
    verifier_creation(*sys.argv[1:])
