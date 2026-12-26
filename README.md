# Envoi rushes

Envoie les photos et vidéos d'un téléphone vers un PC, en wifi local. Rien ne passe par internet, aucune application à installer sur le téléphone.

## Installation

1. Installe [Node.js](https://nodejs.org) (version 18 ou plus).
2. Récupère ce dossier (`git clone` ou ZIP). Aucun `npm install` à faire.

## Utilisation

1. Connecte le PC et le téléphone au **même wifi**, ou le PC au partage de connexion du téléphone.
2. Lance le serveur :
   - Windows : double-clic sur `lancer.bat`
   - Mac / Linux : `sh lancer.sh`
3. Ouvre sur le téléphone l'adresse affichée, par exemple `http://192.168.1.42:8080/a3f9c21b`.
4. Touche **Choisir photos et vidéos**. Garde la page ouverte et l'écran allumé pendant l'envoi.

| Dossier | Contenu |
|---|---|
| `rushes/` | les fichiers reçus du téléphone |
| `out/` | ce que tu y mets devient téléchargeable depuis le téléphone (bouton **Actualiser**) |

Ces deux dossiers sont créés au lancement et ne partent jamais dans git.

## Options

L'adresse contient un code qui change à chaque lancement. Pour le fixer, ou changer de port :

```
# Windows (PowerShell)
$env:CODE="monsupercode"; $env:PORT="9000"; node serveur-rushes.js

# Mac / Linux
CODE=monsupercode PORT=9000 node serveur-rushes.js
```

## Si ça ne marche pas

- **La page ne s'ouvre pas :** autorise Node.js dans le pare-feu Windows (réseaux privés). Si Windows a classé le wifi en « public », passe-le en « privé ».
- **Toujours rien :** le wifi du lieu isole sans doute les appareils. Utilise le partage de connexion du téléphone.
- **Plusieurs adresses affichées :** prends celle du wifi, souvent en `192.168.` ou `172.20.10.`.
- **« Port déjà pris » :** le serveur tourne déjà, ou change `PORT`.

## Sécurité

La connexion n'est pas chiffrée (HTTP). Utilise l'outil sur un réseau de confiance, ne partage pas l'adresse, et arrête le serveur avec Ctrl+C après usage.
