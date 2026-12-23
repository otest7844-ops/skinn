# React + TypeScript + Vite

## New standalone games

Piaf Plume replaces Mosswing in the home game catalog. Lave Montante and Mirror
Run are also available there. These games run in isolated full-screen frames;
Lave Montante and Mirror Run load Three.js r128 from cdnjs.
Lave Montante and Mirror Run also support free public rooms. Players race in the
same course, see the opponent's live avatar and progress, and can join rooms
from the home screen.

Striker 3D replaces Head Football in the catalog. It brings the supplied 7-a-side
Three.js match into the online room flow, relays both players' controls, and
provides on-screen movement and action controls on touch devices. Three.js r160
loads from unpkg; the player model is CC0 (see
`public/games/striker-3d/assets/LICENSE-quaternius.txt`). Online match physics
run in each browser, so results are not server-authoritative.

Run the app and multiplayer server in two terminals:

```sh
npm run dev
npm run server
```

## Démo d’inscription CHICAGO

L’inscription ou la connexion est obligatoire avant d’entrer dans la plateforme.
Le formulaire demande le pays et le type d’appareil; le bouton de création reste
bloqué jusqu’à la fin du défilement des conditions et la confirmation des quatre
cases.
Les comptes sont conservés dans `server/data/chicago-auth.sqlite` (exclu de Git).
Un compte reçoit un identifiant unique de 10 chiffres et un mot de passe aléatoire
de 8 lettres, affiché une seule fois après l’inscription. Les comptes créés avec
l’ancien format de mot de passe restent compatibles. L’authentification
utilise un cookie HttpOnly et un jeton aléatoire local au navigateur; une connexion
depuis un autre navigateur transfère l’association et ferme la session précédente.
Après l’inscription, une carte personnelle portant le nom d’utilisateur est
générée et peut être partagée ou téléchargée.

Le calcul anti-robot est une vérification de démonstration locale, pas une
protection anti-bot suffisante pour une mise en production. Les dépôts, retraits,
mises et paiements réels ne sont pas actifs. Avant toute mise en production,
remplacer le CAPTCHA démo, compléter l’exploitant et la juridiction des conditions,
et configurer les origines publiques dans `AUTH_ALLOWED_ORIGINS`. Le blueprint
Render autorise `https://skinn-app.onrender.com`; ajoutez chaque domaine personnalisé
utilisé par le site à cette liste d’origines exactes, séparées par des virgules.
N’utilisez pas de joker (`*`).

### Accès administrateur

L’accès administrateur est désactivé tant que `ADMIN_PASSWORD` n’est pas défini.
Configurez-le comme secret d’environnement (mot de passe aléatoire d’au moins
32 caractères) et ne le stockez jamais dans le dépôt. L’identifiant de connexion
reste `2008`; chaque connexion reçoit un jeton aléatoire conservé uniquement en
mémoire côté serveur, valable huit heures et révoqué à la déconnexion ou au
redémarrage. Le tableau de bord utilise les comptes et inscriptions réels; les
indicateurs TSP, SSP et MRR sont explicitement simulés, car les soldes et retraits
ne sont pas enregistrés côté serveur. Les compteurs de parties et les tickets de
support sont en mémoire et sont réinitialisés au redémarrage. En production,
ajoutez l’origine exacte du site dans `AUTH_ALLOWED_ORIGINS`; le blueprint Render
configure déjà l’adresse `https://skinn-app.onrender.com`.

## Arcade duels

Quantum Duel (Tic-Tac-Toe), Football 19, Tape-Tape Arena, Mémo 5×5, Chasse aux mots, Dictée Éclair, Ping-Pong,
Basketball Stars, Ball Rush 3D, Pont de la forêt 3D, Le Labyrinthe des Damnés,
La Course vers la Princesse, Grotte aux Couteaux, Colonnes du Canyon, Arène
Hélice, Duel de Troncs, Échecs 3D, Embuscade, Moto Taxi Afrique, Chemin de
couleurs 3D, and Duel de cartes 3D use two-player rooms.
Football 19 compares five penalty shots per player, and Tape-Tape synchronizes
the tap race scores and server-side idle decay while each player controls only
their own lane. Ping-Pong and Basketball run
on the room host and relay the other player's controls; their snapshots are
interpolated for the remote player. Ball Rush starts both original runners with
the same course seed and exchanges interpolated player positions, scores, and
elimination status. Some arcade simulations remain browser-driven rather than
fully server-authoritative, so their results are not cheat-proof. Running
rounds pause on disconnect and resume after the player reconnects. Run both
commands above for online matches; each player can create or join a
six-character room code.

Quiz Arène supports solo and online 1v1 play with 10 questions per run, a
15-second answer timer, a five-second reveal, three lives, and three 50/50
jokers. In online play, answers stay hidden until the timer expires, then both
choices and the correct answer are revealed. Its solo score is separate from
the demo wallet. Its online mode uses server-validated answers, shared
questions, lives, jokers, room codes, and optional demo-credit stakes.

### Échecs 3D et Embuscade

The supplied chess and shooter HTML sources are copied unchanged to
`public/games/chess-3d.html` and `public/games/embuscade.html`. Separate
multiplayer bridges connect them to the room service. Chess is a server-validated
Red-versus-Black turn-based match. Embuscade is a simultaneous 75-second score
duel: each player runs the supplied mission independently, and the room server
compares their reported elimination scores.

Only games with actual bundled game engines can currently be played online.
The home-screen demo cards do not yet have game engines and are not online games.

### Moto Taxi Afrique, Chemin de couleurs, and Duel de cartes

The supplied 3D game pages and artwork are bundled in `public/games/` and
`public/images/`. Each game can be launched solo or through a public or private
two-player room. The server validates taxi controls and race progress, gives each
color-path player a separate turn with a different 10-tile red sequence without
disclosing that sequence during the response phase, and keeps card hands private
until both players have played.

### Ghasaq — FPS de survie

Ghasaq is included as a first-person shooter at
`public/games/ghasaq/`. Its original Vite source and MIT license are preserved
in `games/ghasaq/` (source: https://github.com/aymansalkhatib/ghasaq). The
build outputs directly to the public game directory:
run `npm ci --prefix games/ghasaq` once, then `npm run build:ghasaq` whenever
the game source changes. The arcade launches it in a responsive iframe for
solo play or a private two-player room. Online rooms offer cooperative shared
enemy waves or a player-versus-player duel. In cooperative rooms, the host
simulates the enemy waves and relays the shared enemy state; in duels, the
server validates shots and applies damage. Persistent ranks, medals, daily
challenges, and player statistics are removed; only gameplay preferences are
saved locally. Online matches start automatically when both players are ready,
using the host's saved game settings instead of the solo menus.

### Counter Siege and DashBot

Counter Siege and DashBot are bundled as isolated browser games in
`public/games/counter-siege/` and `public/games/dashbot/`. Their original
MIT-licensed sources and attribution are preserved in `games/counter-siege/`
and `games/dashbot/`. Each game can be launched solo or in a private,
no-stakes two-player room; the shared arcade interface supplies room creation,
joining, and transport. Counter Siege relays bounded gameplay packets between
the players, while DashBot relays player actions and host snapshots. The room
server does not independently simulate these imported games.

### Chasse aux mots

The word-search game uses the supplied puzzle artwork in the catalogue. It can
be played against an adjustable AI, locally by two players, or online in a
public or private six-character room. Each match has a shared 8×8 board with
10 non-overlapping words from the selected category; players drag across
letters in any of eight directions. Online, the server validates each word,
tracks length-weighted scores, and settles only demo-credit stakes.

### Dictée Éclair

The supplied Three.js typing duel is available as
`public/games/dictee-eclair.html` for the solo mode. Online rooms use the same
sentence-copy challenge in a best-of-three match: both players receive one
shared phrase per round, and the server validates the submitted copy, round
deadline, score, and winner. Public/private six-character rooms and demo-credit
stakes use the existing arena room flow.

Ping-Pong Arena and Basketball Stars keep their original Canvas clients and
offline modes, while online rounds use server-side fixed-step physics. Clients
send validated paddle, shot, and block inputs; neither client can publish a
score or authoritative game state for these rounds. The server broadcasts
snapshots to both players for rendering and interpolation.

### Le Labyrinthe des Damnés

The supplied Three.js game and icon are available as
`public/games/damned-maze.html` and `public/images/damned-maze.jpg`. Solo keeps
the original scout, demons, procedural shapes, three environments, controls,
and level progression. Local two-player mode uses ZQSD and arrow keys. Online
rooms use one server-generated maze configuration for both players; the server
validates movement and collisions, simulates shared demons and damage, tracks
each player's lives and portal progress, and broadcasts compact snapshots.
Maze rooms pause during reconnects, allow 60 seconds to return, and have
automatic waiting, empty-room, and finished-room expiration.
Maze-duel stakes are held and settled by the server as demo credits only. The
finished result plays a vault-and-prize animation using the server's winner,
player names, and settled pot; it does not represent a real-money payment.

### La Course vers la Princesse

The supplied Three.js castle, knights, dragon, princess, dice, and victory
cinematic are preserved in `public/games/princess-race.html`. Players can use
the original solo bot, take turns in local two-player mode, or create/join a
six-character online room. Online turns and random dice rolls are validated by
the server; it owns both positions, red-die stocks, turn order, and the winner.
Online stakes use the existing demo-credit escrow only; the server credits the
winner with the two-player pot and supports rematches. The room uses the
existing 10-minute waiting, 5-minute empty-room, 60-second reconnection, and
2-minute result-retention timers. The supplied castle and forest-bridge images
are used as their respective game artwork.

### Arène Hélice and Duel de Troncs

The supplied 3D games and artwork are bundled as
`public/games/arena-helice.html`, `public/games/duel-de-troncs.html`,
`public/images/arena-helice.gif`, and `public/images/duel-de-troncs.jpg`.
Both keep their original solo and local controls and can also be played in
public or private six-character rooms. The room server validates movement,
simulates hazards and round scoring, and settles demo-credit stakes; phone
players can use the on-screen controls.

### Fonctions retirées

Les paris sportifs et le jeu 4 Crochets ne sont plus proposés dans l'interface
et leurs fonctions dédiées ont été retirées du serveur.

### PowerShell and phone testing

`npm run dev` uses HTTP by default for local development. For phone testing over
HTTPS, first generate the local certificate with `scripts/setup-phone-https.ps1`,
then set `USE_PHONE_HTTPS` in the terminal before starting Vite.

Run these commands from the project directory in two PowerShell terminals:

```powershell
npm.cmd install
npm.cmd run server
```

In the second terminal:

```powershell
$env:USE_PHONE_HTTPS = '1'
npm.cmd run dev -- --host 0.0.0.0
```

On two phones connected to the same Wi-Fi, open the Vite network URL printed by
the development server. The phones must also be able to reach port `3001` on
the computer running the server; allow that port through the computer's
firewall if needed. Create a maze room on one phone and join its six-character
code on the other. Arène Hélice and Duel de Troncs can be tested the same way.
This local setup does not make the game available between
different networks.

After a first visit while online, the service worker caches the app shell and
static resources as they are loaded. Cached pages and resources may remain
available offline, but sign-in, multiplayer, and other API-backed features still
require a network connection. Vite development servers do not use the offline
cache.

The shared deposit and result animations play automatically in online rooms.
Mobile browsers may block speech until a tap; use the speaker button to restart
the full animation with narration enabled.

## Public internet deployment

`render.yaml` defines a public static frontend and a separate Socket.IO server.
Push this project to a Git provider, then create a new Blueprint on Render and
select that repository. Render will build both services, configure the frontend
to use the server's public hostname over HTTPS/WSS, and provide a health
endpoint at `/health`. Open the static site's public URL on both devices; the
players can then join the same six-character room from different networks.

The free server plan may sleep when idle, so its first connection can take a
little time to wake up. Public deployment has not been performed from this local
workspace; a Render account and a repository connected to Render are required
to obtain the actual public URL.

Set `PORT` to change the multiplayer server port. Run `npm run test:server` for
the physics, room lifecycle, and two-player multiplayer tests. Browser/device
testing across public networks still requires deployment; it has not been
performed from this workspace.

Mosswing and its bundled Three.js library are from
[Ayi1337/gpt6-astra-one-shot-games](https://github.com/Ayi1337/gpt6-astra-one-shot-games/tree/main/mosswing).

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
