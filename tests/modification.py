"""Modifications sur les seules bases jetables de profiles.sh."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from creation import creer, verifier_erreur
from lecture import get


def appel(port, methode, identifiant, version=None, saisie=None):
    entetes = {}
    if version is not None:
        entetes["If-Match"] = version
    corps = None
    if saisie is not None:
        entetes["Content-Type"] = "application/json"
        corps = json.dumps(saisie).encode()
    requete = Request(f"http://127.0.0.1:{port}/api/clients/{identifiant}",
                      method=methode, data=corps, headers=entetes)
    try:
        reponse = urlopen(requete, timeout=12)
    except HTTPError as erreur:
        reponse = erreur
    with reponse:
        donnees = reponse.read()
        if reponse.status == 204:
            assert not donnees
            return 204, reponse.headers, None
        return reponse.status, reponse.headers, json.loads(donnees)


def ouvrir(port, identifiant):
    code, entetes, fiche = appel(port, "GET", identifiant)
    assert code == 200 and fiche["id"] == identifiant
    version = entetes.get("ETag")
    assert version and version.startswith('"') and version.endswith('"'), "Version manquante"
    return fiche, version


def champs(fiche, **changements):
    return {**{k: v for k, v in fiche.items() if k != "id"}, **changements}


def homonymes(dev, recette):
    initial = get(dev)
    bleu = next(c for c in initial if c["email"] == "lina.bleu@example.org")
    vert = next(c for c in initial if c["email"] == "lina.vert@example.org")
    numero = bleu["id"]
    original, v1 = ouvrir(dev, numero)
    assert original == bleu
    autre, v_autre = ouvrir(dev, vert["id"])
    assert autre == vert
    saisie = champs(bleu, email="correction@example.org")
    for methode, corps in (("PUT", saisie), ("DELETE", None)):
        for version, erreur in ((None, 428), ("*", 412), (v_autre, 412), ("W/" + v1, 412)):
            verifier_erreur(appel(dev, methode, numero, version, corps), erreur, None)
        verifier_erreur(appel(recette, methode, numero, v1, corps), 404, None)
        verifier_erreur(appel(dev, methode, "invalide", v1, corps), 400, None)
    for champ, valeur, erreur in (("email", vert["email"].upper(), 409), ("nom", "", 400),
                                  ("dateNaissance", "2999-01-01", 400), ("id", vert["id"], 400)):
        refus = appel(dev, "PUT", numero, v1, {**saisie, champ: valeur})
        verifier_erreur(refus, erreur, champ)
    assert get(dev) == initial and ouvrir(dev, numero) == (bleu, v1)

    code, _, corrigee = appel(dev, "PUT", numero, v1, saisie)
    assert code == 200 and corrigee == dict(bleu, email="correction@example.org")
    relue, v2 = ouvrir(dev, numero)
    assert relue == corrigee and v1 != v2
    verifier_erreur(appel(dev, "PUT", numero, v1, champs(bleu)), 412, None)
    verifier_erreur(appel(dev, "DELETE", numero, v1), 412, None)
    assert ouvrir(dev, numero) == (corrigee, v2)
    assert ouvrir(dev, vert["id"]) == (vert, v_autre)

    assert appel(dev, "DELETE", vert["id"], v_autre)[0] == 204
    get(dev, "/" + vert["id"], 404)
    verifier_erreur(appel(dev, "DELETE", vert["id"], v_autre), 404, None)
    verifier_erreur(appel(dev, "PUT", vert["id"], v_autre, champs(vert)), 404, None)
    assert len(get(dev)) == len(initial) - 1 and ouvrir(dev, numero) == (corrigee, v2)
    code, _, nouvelle = creer(dev, champs(vert))
    assert code == 201 and nouvelle["id"] != vert["id"]
    print("OK — correction, conflit entre onglets, suppression ciblée et e-mail libéré.")


def seuil_releve(recette):
    # Ancienne fiche acceptée à 18 ans. La recette exige maintenant 21 ans.
    fiche = next(c for c in get(recette) if c["email"] == "ancienne@example.org")
    numero = fiche["id"]
    _, version = ouvrir(recette, numero)
    saisie = champs(fiche, email="nouvelle@example.org")
    code, _, resultat = appel(recette, "PUT", numero, version, saisie)
    assert code == 200 and resultat == {**saisie, "id": numero}
    _, version = ouvrir(recette, numero)
    jeune = dict(saisie, dateNaissance="2020-06-01")
    refus = appel(recette, "PUT", numero, version, jeune)
    verifier_erreur(refus, 400, "dateNaissance")
    assert refus[2]["ageMinimum"] == 21
    assert ouvrir(recette, numero) == (resultat, version)
    adulte = dict(saisie, nom="Durand", prenom="Lou", dateNaissance="1988-02-29")
    assert appel(recette, "PUT", numero, version, adulte)[0] == 200
    assert get(recette, "/" + numero) == {**adulte, "id": numero}
    print("OK — âge revérifié uniquement si la date change.")


def concurrence(dev):
    numero = get(dev)[0]["id"]
    fiche, version = ouvrir(dev, numero)
    with ThreadPoolExecutor(max_workers=2) as pool:
        essais = [pool.submit(appel, dev, "PUT", numero, version, champs(fiche, nom=nom))
                  for nom in ("Martin", "Favre")]
    succes, refus = sorted((test.result() for test in essais), key=lambda r: r[0])
    assert succes[0] == 200 and succes[2]["nom"] in ("Martin", "Favre")
    verifier_erreur(refus, 412, None)
    assert get(dev, "/" + numero) == succes[2]
    print("OK — une seule modification sur deux envois simultanés.")


def suppression_en_attente(dev):
    numero = next(c["id"] for c in get(dev) if c["email"] == "zoe@example.org")
    fiche, version = ouvrir(dev, numero)
    refus = appel(dev, "DELETE", numero, version)
    verifier_erreur(refus, 412, None)
    assert get(dev, "/" + numero) == dict(fiche, nom="Corrigé")
    print("OK — une correction validée pendant la suppression est préservée.")


def format_refuse(dev):
    avant = get(dev)
    requete = Request(f"http://127.0.0.1:{dev}/api/clients/marqueur@example.org",
                      method="PUT", data=b"texte", headers={"Content-Type": "text/plain"})
    try:
        with urlopen(requete, timeout=12):
            raise AssertionError("Format incorrect accepté")
    except HTTPError as erreur:
        with erreur:
            verifier_erreur((erreur.code, erreur.headers, json.load(erreur)), 415, None)
    assert get(dev) == avant


if __name__ == "__main__":
    if sys.argv[1] == "suppression":
        suppression_en_attente(sys.argv[2])
    else:
        homonymes(*sys.argv[1:])
        seuil_releve(sys.argv[2])
        concurrence(sys.argv[1])
        format_refuse(sys.argv[1])
