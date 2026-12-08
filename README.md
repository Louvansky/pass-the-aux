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
| `GET /api/categories` | No query or body | Supported `genres`, `eras`, `contentTypes`, `moods`, `situations`, `subgenres`, `rankingCriteria`, `artistPopularity`, `modes`, `players`, `rounds`, `discographyArtists`, `challengeCategories`, `blindVariants`, `blindChallenges`, and `blindDiscography`. |
| `POST /api/generate` | JSON settings object, up to 4 KB | `settings`, randomized `selections`, and `challenges` for Aux Battle. |
| `GET /api/songs?q=...` | Song title or artist search, up to 100 characters | Up to 12 matching catalog songs in `songs`. |
| `POST /api/results` | JSON Aux Battle submissions and votes, up to 4 KB | Grouped songs, their vote counts, and round points by player. |
| `POST /api/profile` | JSON with 1–10 completed rankings, up to 28 KB | Characteristic scores and evidence counts, listener types when supported, a description, and favorites. |

The setup form sends its selected mode and filters as JSON via `fetch()`. The server validates the request, filters the local catalog, and returns a preview. Blind Rankings reveals selections one at a time. Head-to-Head, Album Rankings, and Aux Battle use the same endpoint to start a game. Other modes show the sample preview. Request errors appear in the setup panel.

```sh
curl -sS http://localhost:3000/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"mode":"Blind Rankings","content":"Artists","genre":"Hip-Hop","era":"All Time","category":"Best overall","popularity":"Balanced mix","players":2,"rounds":5}'
```

The eight fields in the example are required. Optional fields are `subgenre`, `mood`, `situation`, `artist` for a discography, and `recentIds` for selection IDs from the previous draw (up to 16 IDs). Use `Any subgenre`, `Any mood`, or `Any situation` to leave those filters open. Older requests may omit `mood` and send a mood in `category`. Send `players` and `rounds` as JSON numbers.

Genre, subgenre, era, mood, situation, and popularity narrow the draw together. The ranking criterion tells players how to judge the selections. Hip-Hop includes vocal and instrumental entries, while Rap selects vocal Rap entries within Hip-Hop. Choose All Time, 80s & 90s (1980–1999), 2000s (2000–2009), or 2010s & 2020s (2010–2029). Older era values remain supported by the API.

Balanced mix alternates between headliners and a rotation of established, regional, emerging, and underrated artists while both pools have matches. Draws favor fresh selections over IDs from the previous game with the same content type. Exact picks are unique within each game. Head-to-Head can draw one more selection than its matchup count. Album Rankings draws at most one release per artist in the mixed pool and accepts an explicit `artist` from `discographyArtists` for single-artist play. Playable Aux Battle requests use Songs, a `challengeCategory`, and 2–6 players. Genre, subgenre, and era frame the challenge. Album Rankings requires Albums.

Errors use the shape `{"error":"message"}`. The API returns `400` for invalid input, `413` for an oversized JSON body, `415` for unsupported content types or encodings, and `422` when valid filters produce no matches.

## Music catalog

The catalog contains 382 artists, 1,043 songs, and 637 albums and mixtapes.

| File | Records |
| --- | --- |
| [artists.json](data/artists.json) | Stable artist IDs, names, genre and subgenre, popularity tier, and the artist year used for filtering |
| [songs.json](data/songs.json) | Stable song IDs, artist IDs, release metadata, and an album ID when the linked release is in the catalog |
| [albums.json](data/albums.json) | Stable release IDs, artist IDs, release metadata, and format |
| [listening-tracks.json](data/listening-tracks.json) | Sourced supplemental tracks and verified video cues for Blind Rankings listening |

Keep IDs unique and stable when editing. Each song or album must reference an existing artist, and a song's optional `albumId` must reference a release by that artist. Keep `year` and `era` in sync. For a newly imported artist, the year is the earliest verified date in the releases reviewed for the catalog. It can differ from a career debut.

Imported names, titles, and release dates are sourced from public Deezer and Apple Music catalog metadata. Imported records carry source URLs. A date can describe the catalog edition instead of the earliest recording or original pressing. Mood, situation, characteristics, subgenre, and popularity are editorial tags. Empty tag lists indicate unclassified entries. Add a direct video only after verifying it and store its ID as `youtubeId`. For songs, set `youtubeStart` to the preview start time in seconds. The default is 45 seconds. The app builds a YouTube search from artist and title as a fallback. Gameplay reads the local JSON and makes no music-service API calls.

In Blind Rankings and Head-to-Head, the on-screen YouTube player attempts autoplay when a verified song preview comes into view. Use the player’s Play control if the browser blocks autoplay. Head-to-Head uses one player with buttons to switch between verified tracks. The external YouTube link remains available if embedding is restricted.

## Play Blind Rankings

Choose a content type, variant, ranking size, and challenge. Select a catalog question, use Random challenge, or enter a custom question of up to 160 characters. A random challenge prefers matching genre, mood, and ranking criterion tags when available. The setup filters determine eligibility. For catalog questions with metadata, the draw favors matching moods, situations, traits, feature credits, and popularity hints within that eligible pool. Artist and album draws can also use evidence from related tracks. The draw still mixes popularity tiers when using Balanced mix and favors fresh entries. Custom questions are displayed as entered and use the selected filters. Choose five, ten, or fifteen picks, with shorter draws explained when a pool runs low.

| Variant | Play |
| --- | --- |
| Classic Mode | Reveal one mystery pick at a time and lock it into any open rank. |
| Chaos Mode | Use up to three different power-ups, then review the completed ranking before finishing. |
| Against the Clock | Each reveal starts a ten-second timer. At zero the app randomly places that pick in an open slot. Verified previews appear inline and attempt autoplay when visible, leaving the rank buttons available. |
| Controversial Rankings | The server looks for close matches in a bounded sample using challenge relevance, subgenre, genre, era, and shared characteristic tags. |
| Hidden Gems | Draw from low-key mainstream, regional, and underrated entries within the selected filters. |
| Discography Mode | Draw songs or albums for one artist while applying the genre, era, mood, subgenre, and popularity filters. |

Chaos gives each player **Second Chance** to undo their latest placement, **Skip** to replace the current pick with the common reserve when available, **The Switch** to trade two locked ranks, **Sneak Peek** to reveal the next pick, and **Double Trouble** to reveal the next pick and choose which member of the pair to place first. Each power is single-use. Shared-device players start with the same draw and reserve. Compatibility applies only when the final selection pools still match.

Artist rounds suggest a song from the ranked artist. Album rounds use only tracks linked to the ranked release. **Another Song** cycles through the current pick’s video-backed tracks without repeating until the pool wraps or changing its rank. Song rounds play or search for the exact song being ranked.

Blind Rankings considers the challenge tags, selected mood, situation, era, and criterion when ordering suggestions. Ties are shuffled. Verified videos come first. Among playable video options, the next game favors clips absent from the previous game’s listening history in the same content type. Each shared-device player starts with the same suggestion for a pick and can cycle independently.

**Artists with verified videos** limits the draw to artists with at least one linked clip. The **Listen before you rank** panel changes songs inside one player and updates the song title and thumbnail. It tries the next clip automatically when YouTube rejects a video. If every clip is unavailable, the panel offers a YouTube link or search in a separate tab. In an album round this fallback also offers **Listen to Full Album**. Use **Browse Discography** or **Browse Album Tracks** to choose a specific suggestion. Collapse the panel to stop playback, or reopen it to listen again. The player attempts a 25-second sample for artist and album rounds. Game sound effects are optional and separate from YouTube sound.

The catalog has 52 artists with video-backed tracks, including 41 with at least five distinct clips. Upload titles and embed metadata were checked with YouTube. Region, device, and uploader restrictions can still affect playback. The 330 other artists currently have no linked video in the catalog.

| Linked clips | Artists with limited video coverage |
| --- | --- |
| 1 | A Boogie Wit da Hoodie, Akon, Chief Keef, Juice WRLD, Lil Uzi Vert, Pop Smoke, Post Malone |
| 2 | Lil Durk, Tyla |
| 3 | Daddy Yankee |
| 4 | Klass |

The listening library has five or more tracks for 338 artists. 464 releases have at least two linked tracks. The supplemental library uses sourced track credits, album relationships, and release years. These tracks add listening options without expanding the ranked song pool or other modes.

Blind Rankings sends `blindVariant`, `blindChallenge` (including `random` or `custom`), and `blindQuestion` for custom challenges. A random redraw can exclude the previous catalog question using `blindExclude`. Discography Mode uses `artist`; artist preview pools use `previewOnly`. Blind artist and album draws can send up to 16 `recentTrackIds` from the prior game. The API returns a challenge and up to one reserve for Chaos. Older Blind Rankings requests keep Classic behavior.

Completed Blind Rankings and their awards are saved in the browser’s Ranking Gallery (latest 30 games). Listener profiles still use session rankings. **Share My Ranking** opens the text and image sharing options. **Run It Back** keeps the challenge and requests a fresh draw, and **New Challenge** chooses a different catalog question.

### Ranking Regret

At the end of a Blind Rankings turn, choose **I Stand On It — Keep My Ranking** to continue, or **I Sold Badly — Fix My Ranking** to build an ideal order. **Revisit Ranking Regret** opens the selected player’s ideal order again from the recap and updates the same saved game. Drag rows on desktop or use the up and down controls. A shared-device game offers the review privately to each player before the handoff. The highest and lowest regret scores include players who saved an ideal order.

Regret is 100 × the sum of absolute rank changes ÷ `floor(n² / 2)`, rounded to a whole percentage. Here, `n` is the number of ranked items. For five picks, swapping two adjacent entries moves two positions in total, so 2 ÷ 12 rounds to 17%. Reversing a complete order scores 100%. The number of changed positions counts items that moved. The strongest moves are reported by absolute displacement, promotion, and demotion, including ties.

| Regret | Title |
| --- | --- |
| 0% | No Regrets |
| 1–25% | Minor Adjustments |
| 26–50% | Questionable Decisions |
| 51–75% | You Sold the Aux |
| 76–100% | Generational Fumble |

Blind Rankings opens a dedicated post-game stage for Ranking Regret and the results. The champion spotlight crowns the first-place pick, and the ranking boards distinguish gold, silver, and bronze. The results reveal uses challenge-specific headlines, then brings in ranked picks, newly earned trophies, and a reaction tied to the ranking. If the player saved an ideal order, the reveal counts up to the regret score. **Skip Animations** jumps to the completed presentation. Browsers set to reduced motion see the result immediately. The spotlights use catalog artwork, mark tied moves for every qualifying pick, and combine roles when one pick qualifies for several. Added portraits are linked to verified performer profiles in the artist catalog, with record-style fallback artwork when a photo is missing. Use **Player results** to switch recaps in a shared-device game.

The Ranking Gallery saves the original order and any ideal order separately within one game entry. Compatibility, gameplay awards, and listener profiles use the original ranking. Under **Share My Ranking**, **Copy Ranking** copies the original. **Share Ideal** and **Share Both** copy the corresponding versions when an ideal order is available. Choose **Story (9:16)** or **Square (1:1)** to preview a poster, then select **Download Results Image**. The PNG contains the player, challenge, variation, rankings, regret score when available, and earned trophies. If the artwork host blocks export, the poster uses locally drawn record artwork.

### Blind Rankings awards

Trophy cards explain their unlock conditions. This device remembers new unlocks by nickname and marks repeated awards as previously earned. New unlocks glow and animate when motion is enabled. Players using the same nickname share that trophy history.

| Award | Trigger |
| --- | --- |
| Underground Ambassador | At least two of the top three were low-key, regional, or underrated, with a headliner offered. |
| Mainstream Merchant | At least two of the top three were headliners, with an alternative tier offered. |
| Certified Old Head | At least two of the top three were from before 2010, with newer picks offered. |
| Professional Glazer | The first two picks share an artist in a mixed-artist draw. |
| Aux Criminal | The timer automatically placed at least half the picks. |
| Emotional Damage | At least two of the top three were tagged Heartbreak, with at least one pick without that tag offered. |
| Certified Aux Master | At least five timed picks completed without an automatic placement. |
| The Wild Card | Three distinct Chaos powers were used. |
| The Loyal Fan | A single-artist discography ranking was completed. |
| The Music Snob | At least two of the top three had the Production tag, with at least one pick without that tag offered. |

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

For each completed ranking, `POST /api/profile` expects `content` with the value `Artists`, `Songs`, or `Albums`, `presented` with the 2–15 catalog IDs offered in the game, and `ranking` with the same IDs in ranked order. Put these records in a `rankings` array. The server looks up traits in the catalog. Player nicknames stay in the browser.

### Scoring for the final report

1. For each characteristic, compare every tagged pick with every comparable pick without that tag **within the same draw**. The tagged pick earns a win when it ranks higher. A first-place tagged pick beats every comparable pick below it. The score is 100 × wins ÷ eligible pairs across games, rounded to a whole number. For example, if one storytelling song ranks first above three comparable songs, its contribution is 3 wins out of 3 pairs. The same song in third earns 1 of 3.
2. A draw contributes no evidence for a trait when it offers no comparable pair. Unclassified metadata is excluded where relevant. Storytelling, lyrics, melody, and production use editorial characteristic tags. Emotional depth uses heartbreak and romantic tags, while energy uses turn-up, gym, and party tags. Nostalgia uses the nostalgia tag or a release year before 2000. Mainstream and underrated preferences use the catalog's popularity tiers.
3. Diversity measures the representation of distinct genres in the top half, relative to the maximum possible with the genres offered. For example, two distinct genres in three top positions where three genres were possible gives (2 − 1) ÷ (3 − 1), or 50%. Single-genre draws provide no diversity evidence.
4. Listener types require at least two completed rankings and six placements in total. A type can qualify when its score is at least 60% and it had comparable evidence in at least two rankings. Qualifying types are ordered by score, then evidence count. A secondary type is shown only when a second trait qualifies. Favorites come from the upper half of completed rankings and receive more weight the closer they are to first.
5. Compatibility uses the sum of the absolute differences between the players' positions for each item. For a list of length `n`, the maximum distance is `floor(n² / 2)`. Compatibility is 100 × (1 − distance ÷ maximum), rounded. Identical orders score 100%. For four picks, swapping two adjacent picks produces a distance of 2 out of 8 and a score of 75%. Shared favorites are in both players' top half, capped at three positions. Major disagreements move by at least half the list, rounded up.

These scores describe choices made in the game and reflect the catalog's editorial tags. Listener types are entertainment-based interpretations of music preferences.

## Pending features

Gameplay for Music Tournament and Guess the Listener, persistent game history for the other modes is planned for later stages. The Recent Games panel still shows labeled examples. Artist drafting and playable tournaments are optional.
