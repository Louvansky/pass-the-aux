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
| `GET /api/categories` | No query or body | Supported `genres`, `eras`, `contentTypes`, `moods`, `situations`, `subgenres`, `rankingCriteria`, `artistPopularity`, `modes`, `players`, `rounds`, `discographyArtists`, and `challengeCategories`. |
| `POST /api/generate` | JSON settings object, up to 4 KB | `settings`, randomized `selections`, and `challenges` for Aux Battle. |
| `GET /api/songs?q=...` | Song title or artist search, up to 100 characters | Up to 12 matching catalog songs in `songs`. |
| `POST /api/results` | JSON Aux Battle submissions and votes, up to 4 KB | Grouped songs, their vote counts, and round points by player. |
| `POST /api/profile` | JSON with 1–10 completed rankings, up to 20 KB | Characteristic scores and evidence counts, listener types when supported, a description, and favorites. |

The setup form sends its selected mode and filters as JSON via `fetch()`. The server validates the request, filters the local catalog, and returns a preview. Blind Rankings reveals selections one at a time. Head-to-Head, Album Rankings, and Aux Battle use the same endpoint to start a game. Other modes show the sample preview. Request errors appear in the setup panel.

```sh
curl -sS http://localhost:3000/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"mode":"Blind Rankings","content":"Artists","genre":"Hip-Hop","era":"All Time","category":"Best overall","popularity":"Balanced mix","players":2,"rounds":5}'
```

The eight fields in the example are required. Optional fields are `subgenre`, `mood`, `situation`, `artist` for a discography, and `recentIds` for up to 11 selection IDs from the previous draw. Use `Any subgenre`, `Any mood`, or `Any situation` to leave those filters open. Older requests may omit `mood` and send a mood in `category`. Send `players` and `rounds` as JSON numbers.

Genre, subgenre, era, mood, situation, and popularity narrow the draw together. The ranking criterion tells players how to judge the selections. Hip-Hop includes vocal and instrumental entries, while Rap selects vocal Rap entries within Hip-Hop. Choose All Time, 80s & 90s (1980–1999), 2000s (2000–2009), or 2010s & 2020s (2010–2029). Older era values remain supported by the API.

Balanced mix alternates between headliners and a rotation of established, regional, emerging, and underrated artists while both pools have matches. Draws favor fresh selections over IDs from the previous game with the same content type. Exact picks are unique within each game. Head-to-Head can draw one more selection than its matchup count. Album Rankings draws at most one release per artist in the mixed pool and accepts an explicit `artist` from `discographyArtists` for single-artist play. Playable Aux Battle requests use Songs, a `challengeCategory`, and 2–6 players. Genre, subgenre, and era frame the challenge. Album Rankings requires Albums.

Errors use the shape `{"error":"message"}`. The API returns `400` for invalid input, `413` for an oversized JSON body, `415` for unsupported content types or encodings, and `422` when valid filters produce no matches.

## Music catalog

The catalog contains 382 artists, 1,043 songs, and 628 albums and mixtapes.

| File | Records |
| --- | --- |
| [artists.json](data/artists.json) | Stable artist IDs, names, genre and subgenre, popularity tier, and the artist year used for filtering |
| [songs.json](data/songs.json) | Stable song IDs, artist IDs, release metadata, and an album ID when the linked release is in the catalog |
| [albums.json](data/albums.json) | Stable release IDs, artist IDs, release metadata, and format |

Keep IDs unique and stable when editing. Each song or album must reference an existing artist, and a song's optional `albumId` must reference a release by that artist. Keep `year` and `era` in sync. For a newly imported artist, the year is the earliest verified date in the releases reviewed for the catalog. It can differ from a career debut.

Imported names, titles, and release dates are sourced from public Deezer and Apple Music catalog metadata. Imported records carry source URLs. A date can describe the catalog edition instead of the earliest recording or original pressing. Mood, situation, characteristics, subgenre, and popularity are editorial tags. Empty tag lists indicate unclassified entries. Add a direct video only after verifying it and store its ID as `youtubeId`. For songs, set `youtubeStart` to the preview start time in seconds. The default is 45 seconds. The app builds a YouTube search from artist and title as a fallback. Gameplay reads the local JSON and makes no music-service API calls.

In Blind Rankings and Head-to-Head, the on-screen YouTube player attempts autoplay when a verified song preview comes into view. Use the player’s Play control if the browser blocks autoplay. Head-to-Head uses one player with buttons to switch between verified tracks. The external YouTube link remains available if embedding is restricted.

## Play Blind Rankings

Choose Artists, Songs, or Albums, adjust the filters, select one to six players, and choose **Start Game**. Each open rank locks as soon as it is picked. Songs and albums link to a verified catalog video when available, with a YouTube search as a fallback. On a shared device, pass it after each turn. Every player gets the same picks in the same order, and results appear together after the last player finishes.

Artist rounds draw a related catalog song once per pick, using verified videos when available. When a verified video is available, it opens in a player on the game page. Artist clips attempt to start partway into the song and play for 25 seconds. Use the player’s Play control if the browser blocks autoplay. Choose **Back to ranking** to close the player or **Play song preview** to open it again. Artist pool defaults to **YouTube previews only**. Choose **All matching artists** for a wider pool, including songs with a YouTube search fallback. That option sends `previewOnly: true` to `POST /api/generate` and still applies the selected filters.

If the catalog has fewer matches than requested, the game runs with the available picks when at least two match. **Play Again** fetches a new draw with the same settings. **Return Home** brings back the setup. Rankings are held for the current game.

## Play Head-to-Head and Album Rankings

In **Head-to-Head**, choose an artist, song, or album in each matchup. Your winner stays for the next challenger. The final screen shows the overall winner and matchup history for each player.

In **Album Rankings**, choose a pool of different artists or one artist's discography. Choose an available ranking criterion, such as Production, Lyrical content, Replay value, or Features. Use the move buttons to arrange the albums before selecting **Submit Ranking**.

Open **Player nicknames** in setup to name each player in any playable mode. All turns share the same draw, and each player gets their own placements or matchup history. Nicknames and results are held for the current session.

## Play Aux Battle

Choose a genre, era, challenge category, and round count. Add nicknames for 2–6 players and pass the device at each prompt. Each player submits a song with its artist through catalog search or manual entry. Search covers the full catalog so players can find their picks. The challenge shows any selected genre and era to guide everyone’s choice.

Once everyone has submitted, vote on a shuffled ballot that hides who picked each song. Matching title and artist submissions share a ballot option after normalizing case, accents, and punctuation. Players cannot vote for an option they submitted. Every player whose song has the highest positive vote count earns one point. When everyone submits the same song, the round skips voting and awards no points. With two players and different songs, voting produces a tie because each player has one eligible choice. The final leaderboard names joint champions if the highest score is tied.

`POST /api/results` accepts `submissions`, a player-ordered array of `{ "title": "...", "artist": "..." }`, and `votes`, one entry per player in the same order. Each vote references the zero-based index of the first submission for the selected song. Use `null` only when there is a single shared song and voting is skipped. The shared device keeps all game state in memory.

## Listener profiles and compatibility

Complete Blind Rankings or Album Rankings, then open **Profile**. The app uses each player's latest 10 completed rankings in this browser tab. Pick a player to switch profiles. Under **Music Taste Compatibility**, choose a shared challenge and two players who completed that draw. The session data clears when the page reloads.

For each completed ranking, `POST /api/profile` expects `content` with the value `Artists`, `Songs`, or `Albums`, `presented` with the 2–10 catalog IDs offered in the game, and `ranking` with the same IDs in ranked order. Put these records in a `rankings` array. The server looks up traits in the catalog. Player nicknames stay in the browser.

### Scoring for the final report

1. For each characteristic, compare every tagged pick with every comparable pick without that tag **within the same draw**. The tagged pick earns a win when it ranks higher. A first-place tagged pick beats every comparable pick below it. The score is 100 × wins ÷ eligible pairs across games, rounded to a whole number. For example, if one storytelling song ranks first above three comparable songs, its contribution is 3 wins out of 3 pairs. The same song in third earns 1 of 3.
2. A draw contributes no evidence for a trait when it offers no comparable pair. Unclassified metadata is excluded where relevant. Storytelling, lyrics, melody, and production use editorial characteristic tags. Emotional depth uses heartbreak and romantic tags, while energy uses turn-up, gym, and party tags. Nostalgia uses the nostalgia tag or a release year before 2000. Mainstream and underrated preferences use the catalog's popularity tiers.
3. Diversity measures the representation of distinct genres in the top half, relative to the maximum possible with the genres offered. For example, two distinct genres in three top positions where three genres were possible gives (2 − 1) ÷ (3 − 1), or 50%. Single-genre draws provide no diversity evidence.
4. Listener types require at least two completed rankings and six placements in total. A type can qualify when its score is at least 60% and it had comparable evidence in at least two rankings. Qualifying types are ordered by score, then evidence count. A secondary type is shown only when a second trait qualifies. Favorites come from the upper half of completed rankings and receive more weight the closer they are to first.
5. Compatibility uses the sum of the absolute differences between the players' positions for each item. For a list of length `n`, the maximum distance is `floor(n² / 2)`. Compatibility is 100 × (1 − distance ÷ maximum), rounded. Identical orders score 100%. For four picks, swapping two adjacent picks produces a distance of 2 out of 8 and a score of 75%. Shared favorites are in both players' top half, capped at three positions. Major disagreements move by at least half the list, rounded up.

These scores describe choices made in the game and reflect the catalog's editorial tags. Listener types are entertainment-based interpretations of music preferences.

## Pending features

Gameplay for Music Tournament and Guess the Listener, persistent rankings and game history are planned for later stages. The Recent Games panel still shows labeled examples. Artist drafting and playable tournaments are optional.
