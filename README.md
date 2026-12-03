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

## Stage 2 API

| Route | Input | Success response |
| --- | --- | --- |
| `GET /api/categories` | No query or body | Supported `genres`, `eras`, `contentTypes`, `moods`, `rankingCriteria`, `artistPopularity`, `modes`, `players`, and `rounds`. |
| `POST /api/generate` | JSON settings object, up to 4 KB | `settings`, randomized `selections`, and `challenges` for Aux Battle. |

The setup form sends its selected mode and seven settings as JSON via `fetch()`. The server validates the request, filters [the sample catalog](data/music.json), and returns a preview. The form displays the selections, challenge prompts, or API error in the setup panel.

```sh
curl -sS http://localhost:3000/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"mode":"Blind Rankings","content":"Artists","genre":"Hip-Hop","era":"All eras","category":"Best overall","popularity":"Balanced mix","players":2,"rounds":5}'
```

All eight fields are required. Use the exact values from the categories response, with `category` set to a ranking criterion or mood, and `players` and `rounds` sent as JSON numbers. Aux Battle requires Songs and Album Rankings requires Albums. Era filters use the artist's sample catalog year or the song or album release year. Mood tags apply to the entire sample artist entry. Balanced mix alternates between popularity tiers while both have matches. The result includes up to the requested number of distinct items and may be shorter for narrow filters.

Errors use the shape `{"error":"message"}`. The API returns `400` for invalid input, `413` for an oversized JSON body, `415` for unsupported content types or encodings, and `422` when valid filters produce no matches.

## Pending features

Gameplay, YouTube links, saved rankings and history, and calculated listener profiles and compatibility statistics are planned for later stages. History and profile panels still show labeled examples. Artist drafting and playable tournaments are optional.
