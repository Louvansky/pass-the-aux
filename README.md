# Pass the Aux

A local, shared-device music ranking and challenge website for a college final project.

## Run locally

Use Node.js 24 and npm. From the repository root:

```sh
npm ci
npm start
```

Open <http://localhost:3000>. Set the `PORT` environment variable to use another port.

## Deployment

Import the GitHub repository into a Vercel **Hobby** project. Use the repository root, the detected Express framework preset, and the `main` production branch. Express detection uses the root `server.js` and Vercel serves assets from `public/`. Leave the build and output settings at their defaults. The app requires no environment variables. Production runs at <https://pass-the-aux-delta.vercel.app>. Use [TESTING.md](TESTING.md) for deployed checks.

## Server API

| Route | Input | Success response |
| --- | --- | --- |
| `GET /api/categories` | No query or body | Supported `genres`, `eras`, `contentTypes`, `moods`, `rankingCriteria`, `artistPopularity`, `modes`, `players`, `rounds`, and `discographyArtists`. |
| `POST /api/generate` | JSON settings object, up to 4 KB | `settings`, randomized `selections`, and `challenges` for Aux Battle. |

The setup form sends its selected mode and seven settings as JSON via `fetch()`. The server validates the request, filters [the sample catalog](data/music.json), and returns a preview. Blind Rankings reveals selections one at a time. Head-to-Head and Album Rankings use the same endpoint to start a game. Other modes show the sample preview. Request errors appear in the setup panel.

```sh
curl -sS http://localhost:3000/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"mode":"Blind Rankings","content":"Artists","genre":"Hip-Hop","era":"All Time","category":"Best overall","popularity":"Balanced mix","players":2,"rounds":5}'
```

The eight fields in the example are required. The dashboard sends an additional `mood` field using a listed mood or `Any mood`, with `category` set to a ranking criterion. Older requests may omit `mood` and send a mood in `category`. Send `players` and `rounds` as JSON numbers. Aux Battle requires Songs and Album Rankings requires Albums. Choose a genre independently of era. Hip-Hop includes vocal and instrumental entries, while Rap selects entries with rapped vocals. Choose All Time, 80s & 90s (1980–1999), 2000s (2000–2009), or 2010s & 2020s (2010–2029). For artists, the filter uses the sample catalog year. Older API clients can still send the previous decade and school-era values. Mood tags apply to the entire sample artist entry. Very mainstream draws major headliners. Low-key mainstream draws recognizable artists with a narrower audience. These are curated labels. Balanced mix alternates between the two tiers while both have matches. The result can be shorter for narrow filters. Head-to-Head requests up to one more selection than its number of matchups. Album Rankings accepts an optional `artist` from `discographyArtists`; without it, the draw contains at most one album per artist.

Errors use the shape `{"error":"message"}`. The API returns `400` for invalid input, `413` for an oversized JSON body, `415` for unsupported content types or encodings, and `422` when valid filters produce no matches.

## Play Blind Rankings

Choose Artists, Songs, or Albums, adjust the filters, select one to six players, and choose **Start Game**. Each open rank locks as soon as it is picked. Songs with a catalog video have a YouTube link. On a shared device, pass it after each turn. Every player gets the same picks in the same order, and results appear together after the last player finishes.

If the catalog has fewer matches than requested, the game runs with the available picks when at least two match. **Play Again** fetches a new draw with the same settings. **Return Home** brings back the setup. Rankings are held for the current game.

## Play Head-to-Head and Album Rankings

In **Head-to-Head**, choose an artist, song, or album in each matchup. Your winner stays for the next challenger. The final screen shows the overall winner and matchup history for each player.

In **Album Rankings**, choose a pool of different artists or one artist's discography. Choose an available ranking criterion, such as Production, Lyrical content, Replay value, or Features. Use the move buttons to arrange the albums before selecting **Submit Ranking**.

Open **Player nicknames** in setup to name each player in any playable mode. All turns share the same draw, and each player gets their own placements or matchup history. Nicknames and results are held for the current session.

## Pending features

Gameplay for Aux Battle, Music Tournament, and Guess the Listener, saved rankings and history, and calculated listener profiles and compatibility statistics are planned for later stages. History and profile panels still show labeled examples. Artist drafting and playable tournaments are optional.
