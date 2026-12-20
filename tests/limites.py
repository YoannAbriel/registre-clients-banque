"""Taille et attente des écritures, uniquement sur le profil dev jetable."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from time import monotonic

from creation import creer
from lecture import get
from modification import appel, champs, ouvrir


fiche = dict(nom="Dumas", prenom="Noé", email="limite@example.org", dateNaissance="1994-05-01")


def envoyer(port, methode, taille, morceaux, cible="", version=None, invalide=False):
    corps = b"!" if invalide else json.dumps(fiche, ensure_ascii=False).encode()
    corps = corps.ljust(taille)
    entetes = {"Content-Type": "application/json"}
    if version:
        entetes["If-Match"] = version
    connexion = HTTPConnection("127.0.0.1", int(port), timeout=12)
    try:
        contenu = [corps[:100], corps[100:]] if morceaux else corps
        connexion.request(methode, "/api/clients" + cible, contenu, entetes, encode_chunked=morceaux)
        reponse = connexion.getresponse()
        via_spring = "spring;" in reponse.getheader("Server-Timing", "")
        return reponse.status, reponse.read(), via_spring
    finally:
        connexion.close()


def tailles(api, web):
    assert api != web
    initial = get(api)
    for port in (api, web):
        for morceaux in (False, True):
            # Même un JSON illisible doit être refusé pour sa taille avant désérialisation.
            for taille, attendu in ((16384, 400), (16385, 413)):
                code, _, _ = envoyer(port, "POST", taille, morceaux, invalide=True)
                assert code == attendu, (port, morceaux, taille, code)
            code, erreur, via_spring = envoyer(port, "POST", 16385, morceaux)
            assert code == 413, (port, morceaux, code)
            # Le proxy doit refuser avant Java.
            assert via_spring == (port == api)
            if port == api:
                assert json.loads(erreur)["status"] == 413
            assert get(api) == initial
            code, reponse, _ = envoyer(port, "POST", 16384, morceaux)
            assert code == 201
            identifiant = json.loads(reponse)["id"]
            avant = ouvrir(api, identifiant)
            code, _, via_spring = envoyer(port, "PUT", 16385, morceaux, "/" + identifiant, avant[1])
            assert code == 413 and ouvrir(api, identifiant) == avant
            assert via_spring == (port == api)
            code, _, _ = envoyer(port, "PUT", 16384, morceaux, "/" + identifiant, avant[1])
            assert code == 200
            _, version = ouvrir(api, identifiant)
            assert appel(api, "DELETE", identifiant, version)[0] == 204
    assert get(api) == initial
    print("OK — limite de 16 Kio via Java et Nginx, taille annoncée ou transfert par morceaux.")


def attente(port):
    # Un verrou partagé autorise les lectures mais retient les trois écritures.
    a, b = [ouvrir(port, client["id"]) for client in get(port)[:2]]
    with ThreadPoolExecutor(max_workers=3) as groupe:
        demandes = [
            groupe.submit(creer, port, fiche),
            groupe.submit(appel, port, "PUT", a[0]["id"], a[1], champs(a[0], nom="Attente")),
            groupe.submit(appel, port, "DELETE", b[0]["id"], b[1]),
        ]
        for demande in demandes:
            code, _, erreur = demande.result()
            assert code == 503 and erreur.get("annulationConfirmee") is True, (code, erreur)
    print("OK — les trois écritures bloquées ont été annulées avant le délai du serveur web.")


def suspension(port):
    depart = monotonic()
    code, _, erreur = creer(port, fiche)
    assert monotonic() - depart < 10 and code == 503
    assert "annulationConfirmee" not in erreur and "Vérifiez" in erreur["detail"]
    print("OK — base suspendue, résultat incertain et vérification demandée.")


if __name__ == "__main__":
    if sys.argv[1] == "attente":
        attente(sys.argv[2])
    elif sys.argv[1] == "suspension":
        suspension(sys.argv[2])
    else:
        tailles(*sys.argv[1:])
