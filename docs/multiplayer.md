# Playing together

The game uses commands and a shared seed. Every computer simulates all lords. The local relay keeps a room in memory until the players leave. It has no accounts, database, external matchmaking or subscription.

## On a trusted home network

1. Install Node.js 22.7 or later on one computer. In a source checkout, run `npm ci` once. The portable game package already includes the runtime files.
2. Run `npm run lan` in the game directory. This deliberately opens an HTTP port on all network interfaces. Keep the terminal open. To choose another port, use `npm run lan -- --port=8123`.
3. On each device, open the same LAN address printed in the terminal. Use a private network you trust. LAN play uses ordinary HTTP and WebSockets. Avoid public Wi-Fi, internet exposure and port forwarding. A lobby code is a way to find the room, not authentication.
4. Choose **Multiplayer** and a name and dynasty. One player opens a lobby and shares its five letters. The others join. All computers need the same game version.
5. The host chooses a map, computer lords, difficulty, weather, speed and victory rules. Co-op needs at least one computer slot. Four Wells accommodates two allies against two computer lords or three against one. Free-for-all supports four human players.
6. Stop the local server with Ctrl+C after playing.

The host can also run `npm start` for two windows on one computer. With ordinary static hosting, open two tabs at the same address in the same browser profile. These tabs use BroadcastChannel. The original host's room interface remains available inside that host.

## In battle

- Alt + click in the world or on the map asks allies to gather. Add Shift for attack or Ctrl for defense. The marker appears on both maps for seven seconds. The letter and number match the expanded map grid.
- Pause and game speed apply to all players. Opening a menu leaves the battle running. Leaving a running game concedes that seat. A disconnected player cannot rejoin. If a player stops responding, the remaining leader can continue after the grace period.
- Download a replay from the pause or result screen. Player names in the exported file become numbered lords. Return to the main menu and choose Load to play the file. The replay contains the simulation commands. It omits network pauses, camera movement and signals.
- Saves are for single-player games. Keep the same host and port for your local progress. Browsers scope storage to that address. Use the export buttons to move saves and progress.

## Testing

`npm run test:rooms` uses installed Chromium or Chrome. Set CHROME to the executable if necessary. The first run uses two isolated browser profiles and a real loopback relay. The second runs two tabs. Both issue orders to separate armies, check signals and pause, compare turn hashes, re-simulate anonymous recordings and test resignation. To keep memory use small, the harness skips model downloads and manually advances the battle clock. Rendering has separate tests.

## Over the internet

On Vercel the same relay runs as a web function, `api/rooms.js`. Open the site, create a room and send the five-letter code to your friends; they open the same address. Nothing is installed and nothing is stored.

A connection to a web function ends after five minutes at the latest, and the next one can reach another copy of the relay. `cloudChannel` in `src/rooms.js` therefore opens a new connection every four minutes, before the old one ends. A player whose connection breaks comes back with his secret key and his whole state, and friends who end up on two copies of the relay look for each other. If a copy can't be reached for 45 seconds the battle ends for that player. `tests/cloud.test.mjs` plays all of this through with real connections.

All players must have the same version of the game. After an update everyone reloads the page.
