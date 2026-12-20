"""Contrôles HTTP sur les deux projets jetables de profiles.sh."""
import json
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import UUID


if not __debug__:
    raise SystemExit("Les assertions doivent être actives.")


def get(port, path="", expected=200):
    try:
        request = Request(f"http://127.0.0.1:{port}/api/clients{path}",
                          headers={"Origin": "https://autre.example.org"})
        response = urlopen(request, timeout=12)
    except HTTPError as error:
        response = error
    with response:
        assert response.status == expected, (response.status, expected)
        assert response.headers.get("Access-Control-Allow-Origin") is None
        assert response.headers.get("Cache-Control") == "no-store"
        data = json.load(response)
        if expected != 200:
            assert response.headers.get_content_type() == "application/problem+json"
            assert data["status"] == expected and data["detail"]
            assert not ({"trace", "exception", "stackTrace"} & data.keys())
            assert "jdbc:" not in str(data) and "example.org" not in str(data)
        return data


def check(dev, recette):
    clients = get(dev)
    assert get(recette) == []
    assert [(c["nom"], c["prenom"]) for c in clients] == [
        ("Aubert", "Zoé"), ("Évrard", "Noé"), ("Morel", "Adam"),
        ("Morel", "Lina"), ("Morel", "Lina")]
    assert len({UUID(c["id"]) for c in clients}) == len(clients)
    assert clients[-2]["id"] < clients[-1]["id"]
    assert {c["email"]: c["dateNaissance"] for c in clients} == {
        "zoe@example.org": "1990-08-19",
        "noe@example.org": "1987-02-21",
        "adam@example.org": "1972-06-24",
        "lina.bleu@example.org": "1998-04-12",
        "lina.vert@example.org": "1989-11-05",
    }
    for client in clients:
        assert set(client) == {"id", "nom", "prenom", "email", "dateNaissance"}
        assert get(dev, "/" + client["id"]) == client
    get(recette, "/" + clients[0]["id"], 404)
    get(dev, "/00000000-0000-0000-0000-000000000000", 404)
    for invalid in ("invalide", "1-1-1-1-1", "42"):
        result = get(dev, "/" + invalid, 400)
        assert result["instance"] == "/api/clients"
    print("OK — deux homonymes, tri français, isolation, 400 et 404.")


if __name__ == "__main__":
    if sys.argv[1] == "panne":
        get(sys.argv[2], expected=503)
    elif sys.argv[1] == "erreur":
        get(sys.argv[2], expected=500)
    elif sys.argv[1] == "vide":
        assert get(sys.argv[2]) == []
    else:
        check(*sys.argv[1:])
