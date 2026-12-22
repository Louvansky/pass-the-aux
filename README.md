# Pass the Aux

Pass the Aux is a shared-device music ranking and challenge website built by Louvansky Benjamin for a university final project. Friends can rank music, debate matchups, and vote on song selections on one device.

[Live Vercel site](https://pass-the-aux-delta.vercel.app) · [Public GitHub repository](https://github.com/Louvansky/pass-the-aux) · [Project proposal](AGENTS.md) · [Manual testing checklist](TESTING.md)

## Submission overview

| Area | Implemented |
| --- | --- |
| Core games | Blind Rankings for artists, songs, and albums, Head-to-Head championships, traditional album and discography rankings, and shared-device Aux Battle with anonymous voting and a leaderboard |
| Supporting features | Genre, era, scene and popularity filters, linked playback, saved ranking gallery, Ranking Regret, Head-to-Head postgame comparison, Music Draft, and Dream Album |
| Advanced feature 1 | Browser storage for completed rankings, championships, preferences, saved Aux DNA profiles, and resumable supported game sessions |
| Advanced feature 2 | Ranking-based listener statistics, favorites, compatibility for shared selections, and Aux DNA listening-history analysis |
| Remaining scope | Standalone Guess the Listener and Music Tournament are preview modes. Aux DNA has a separate Guess My Replay game. Aux Battle tracks standings in-session, and its lifetime win percentages and strongest-category history are not implemented. Twelve deployed manual checks still need observed results. |

## Architecture and key source files

| File | Responsibility |
| --- | --- |
| [server.js](server.js) | Root Express entry point, static assets, JSON limits, API dispatch and HTTP errors |
| [public/index.html](public/index.html), [public/style.css](public/style.css), [public/script.js](public/script.js) | Plain HTML, CSS, and JavaScript for navigation, setup, session state, rendering, and requests |
| [music.js](music.js), [music-genres.js](music-genres.js), [head-to-head.js](head-to-head.js) | Catalog filtering, randomized draws, challenges and championships |
| [aux-battle.js](aux-battle.js), [listener-profile.js](listener-profile.js) | Ballot validation and scoring, ranking-based listener statistics |
| [music-draft.js](music-draft.js), [dream-album.js](dream-album.js), [album-project.js](album-project.js), [album-release.js](album-release.js) | Draft and album setup, budget projections, and competitive simulations |
| [public/aux-dna-ocr.js](public/aux-dna-ocr.js), [public/aux-dna-screenshot-parser.js](public/aux-dna-screenshot-parser.js), [public/aux-dna.js](public/aux-dna.js) | Local screenshot OCR, parsing, review, and explicit requests for text analysis |
| [aux-dna.js](aux-dna.js), [aux-dna-analysis.js](aux-dna-analysis.js) | Catalog matching and imported listening-profile analysis |
| [data/](data/) | Local JSON catalogs, metadata, and challenge definitions |

The browser loads the dashboard and requests categories with `GET /api/categories`. Submitting setup sends filters as JSON to `POST /api/generate`. Express checks the request, applies catalog filters, and sends picks or challenges back for rendering. The browser manages hidden picks, turns, local game state, and saved results. Aux Battle posts its ballot to `/api/results` for server validation and scoring. Listener statistics use `/api/profile`. Draft, Dream Album, and Aux DNA use their own endpoints below.

No compilation step or frontend framework is configured. Installing the lockfile dependencies and starting Express prepares the app. Vercel can detect the exported Express app in `server.js`. [Vercel Express deployment documentation](https://vercel.com/docs/frameworks/backend/express)

## Screenshot privacy

The screenshot picker decodes images with a browser object URL, crops or preprocesses them on a canvas, and runs Tesseract in a browser worker. Express serves the worker, OCR runtime, and language model as read-only assets. Screenshot bytes, crops, and raw OCR text are not uploaded by the implemented import flow.

After review, **Check catalog matches** or **Analyze** sends structured music text and relevant listening statistics to the same-origin API. Analysis substitutes a generic nickname and normalizes recap labels. The app keeps the saved profile on the device. The runtime uses no user accounts, database, paid API credentials, or third-party OCR service.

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

| Endpoint | Accepted input and validation | Output |
| --- | --- | --- |
| `GET /api/categories` | No query or body | Supported modes, genres, eras, subgenres, challenges and setup options |
| `GET /api/songs?q=...` | One nonempty query, up to 100 characters | Matching catalog songs |
| `POST /api/generate` | 4 KB JSON. Valid mode, content, distinct supported genres, filters, player and round counts, and mode-specific options | Filtered picks or Aux Battle challenges |
| `POST /api/results` | 4 KB JSON. Valid Aux Battle submissions and ballot, with duplicate and self-vote rules | Song groups, votes, and points |
| `POST /api/profile` | 28 KB JSON. 1–10 valid completed rankings with catalog IDs | Listener scores, evidence, types and favorites |
| `GET /api/draft/artists?q=...&evaluation=...` | Search up to 80 characters, Career/Prime/Current evaluation, no body | Draft catalog search |
| `POST /api/draft` | 28 KB JSON. Draft setup and supported pool settings | Draft pool, format and configuration |
| `POST /api/draft/showdown` | 28 KB JSON. Valid roster, draft settings and decision data | Showdown results |
| `POST /api/album/setup` | 28 KB JSON. Valid studio configuration | Budget, artist/producer options and rivals |
| `POST /api/album/artists` | 28 KB JSON. Valid studio artist lookup request | Matching artists |
| `POST /api/album/preview` | 28 KB JSON. Supported project, budget and track options | Cost and project preview |
| `POST /api/album/release` | 64 KB JSON. Complete, valid album release request | Release simulation and reception |
| `POST /api/album/deluxe` | 28 KB JSON. Valid original release data and deluxe tracks | Deluxe release results |
| `POST /api/aux-dna/recognize` | 1 MB JSON. Valid text rows, up to 100 artists, 200 songs and 100 albums | Candidate catalog matches for review |
| `POST /api/aux-dna/analyze` | 1 MB JSON. Valid profile and at least five distinct music picks | Listening statistics and taste analysis |
| `POST /api/aux-dna/compare` | 1 MB JSON. Valid profiles | Shared taste comparison |
| `POST /api/aux-dna/match` | 1 MB JSON. Valid reference and comparison profiles | Closest music taste matches |
| `GET /assets/aux-ocr/v7/:file` | Allowlisted asset filename | Browser OCR worker, runtime or model asset |

Express serves `GET /` and static files under `public/`. JSON endpoints reject empty bodies, query-string input, invalid fields, malformed JSON and unsupported encodings. Unknown API paths return a JSON `404`. No screenshot upload route is implemented.

The setup form sends its selected mode and filters as JSON via `fetch()`. The server validates the request, filters the local catalog, and returns the selected picks or challenge. Blind Rankings reveals selections one at a time. Head-to-Head, Album Rankings, and Aux Battle use the same endpoint to start a game. Other modes show the sample preview. Request errors appear in the setup panel.

```sh
curl -sS http://localhost:3000/api/generate \
  -H 'Content-Type: application/json' \
  --data '{"mode":"Blind Rankings","content":"Artists","genres":["Hip-Hop/Rap","R&B"],"era":"All Time","category":"Best overall","popularity":"Balanced mix","players":2,"rounds":5}'
```

Send `genres` as a nonempty array of distinct supported genre names. To select all genres, send all supported genre names from `GET /api/categories` except `All genres`. Older requests can send the single `genre` field instead, including `All genres`, `Hip-Hop`, `Rap`, or `Rap Kreyol`. Blind Rankings normalizes Rap to Hip-Hop/Rap. The legacy single-field Rap Kreyol selection retains the Haitian Hip-Hop subgenre scope. Send `players` and `rounds` as JSON numbers.

The optional `subgenre` must belong to at least one chosen genre, and each pick must match both on the same genre tag. Mood, situation, era, and artist popularity further limit eligibility. The ranking criterion and challenge favor relevant metadata when available. Use `Any subgenre`, `Any mood`, or `Any situation` to leave those filters open. Artist rounds use documented active decades. Song and album rounds use the release year. The era picker includes Before 1980, 80s & 90s, 2000s, 2010s & 2020s, and All Time.

Multi-genre draws spread picks across eligible genre pools and report the assigned `drawGenre` for each selection. Balanced mix rotates through the available popularity tiers, prioritizing challenge-relevant picks. The browser remembers the last 32 encountered artist IDs across reloads and sends them as `recentArtistIds`. The generator uses fresh artists first within each genre and draws from older encounters when a pool is small. The existing `recentIds` field supports up to 16 recent song, album, or legacy selection IDs.

Head-to-Head can draw one more selection than its matchup count. Mixed Album Rankings draws at most one release per artist, and discography requests can send an explicit `artist`. Playable Aux Battle requests use Songs, a `challengeCategory`, and 2–6 players. Its selected genres frame the challenge while song search remains available across the catalog.

Errors use the shape `{"error":"message"}`. The API returns `400` for invalid input, `413` for an oversized JSON body, `415` for unsupported content types or encodings, and `422` when valid filters produce no matches.

## Music catalog

The catalog contains **1,510 unique artists and groups**, 1,043 rankable songs, 637 albums and mixtapes, and 7,124 supplemental listening records.

| File | Records |
| --- | --- |
| [artists.json](data/artists.json) | Stable IDs, primary and secondary genre/subgenre pairs, editorial popularity, region, release eras, styles, moods, challenge tags, and representative track IDs |
| [songs.json](data/songs.json) | Stable song IDs, artist IDs, release metadata, and an album ID when the linked release is in the catalog |
| [albums.json](data/albums.json) | Stable release IDs, artist IDs, release metadata, and format |
| [listening-tracks.json](data/listening-tracks.json) | Sourced supplemental tracks and verified video cues for Blind Rankings listening |

Keep IDs unique and stable when editing. Each song or album must reference an existing artist, and a song's optional `albumId` must reference a release by that artist. Keep `year` and `era` in sync, and use `otherGenres` for a crossover artist on the same record. Each secondary tag contains a `genre` and its own `subgenre`. The artist year is a year supported by the reviewed catalog or discography. `activeDecades` records documented eras and can be incomplete when a storefront has limited editions. Reissues may affect inferred dates, especially for legacy acts. Prefer documented discographies when refining those records.

Imported names, titles, and release dates are sourced from public Deezer and Apple Music catalog metadata. Imported records carry source URLs. A date can describe the catalog edition instead of the earliest recording or original pressing. Region describes the associated music scene and can span countries. Mood, situation, characteristics, subgenre, and popularity are editorial tags. Popularity reflects reach within the genre as well as broader recognition. Empty tag lists indicate unclassified entries. Add a direct video only after verifying it and store its ID as `youtubeId`. For songs, set `youtubeStart` to the preview start time in seconds. The default is 45 seconds. The app builds a YouTube search from artist and title as a fallback. Gameplay reads the local JSON and makes no music-service API calls.

Blind Rankings attempts autoplay when a verified preview comes into view. In Head-to-Head, use the Listen button on either contender to open the same player. Use the player’s Play control if the browser blocks autoplay. The external YouTube link remains available if embedding is restricted.

## Play Blind Rankings

Choose one or more genre chips. **Select All** enables every genre, and **Clear All** lets you build a new combination. The available subgenres follow the selected genres, and the browser saves your genre preferences on this device.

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

**Picks with in-game playback** is the default for all Blind Rankings content. Artist and album picks include a linked track, and song picks use a link for that exact song. The **Listen before you rank** panel changes songs inside one player and updates the song title and thumbnail. It tries the next clip automatically when YouTube rejects a video. If YouTube rejects every linked clip, the panel keeps the preview area visible with **Retry Preview** and offers a YouTube link or search in a separate tab. In an album round this fallback also offers **Listen to Full Album**. Use **Browse Discography** or **Browse Album Tracks** to choose a specific suggestion. Collapse the panel to stop playback, or reopen it to listen again. The player attempts a 25-second sample for artist and album rounds. Game sound effects are optional and separate from YouTube sound.

All 1,510 artists have at least two credited listening tracks. Embedded playback curation starts with one verified clip per artist, then adds depth in priority order, starting with Hip-Hop/Rap, R&B, Afrobeats, Pop, and Haitian Kompa. The supporting genres can use smaller preview pools. [PLAYBACK.md](PLAYBACK.md) lists current coverage by genre, every artist without a linked video, and which linked pools fall short of their depth targets. Run `npm run --silent check:playback` to regenerate the report.

YouTube embed metadata confirms a link is eligible for inclusion in the catalog. Region, device, autoplay, and uploader restrictions can still affect live playback. Artists without a linked video get a song-specific YouTube search. Choose **All matching picks (some without playback)** for broader games with no rotation filters.

Supplemental tracks support listening and song discovery. They do not affect the rankable song and album totals. Run `npm run check:catalog` to reproduce the 100-game simulation for every genre and check the multi-genre and legacy request paths. See [TESTING.md](TESTING.md) for the results.


**Narrow Your Rotation** becomes available when Hip-Hop/Rap is selected. One or more style and scene chips restrict the game to Hip-Hop/Rap matches for any chosen chip. Big Names, For the Real Fans, and Hidden Gems restrict artist tiers inside that pool. Everybody keeps the balanced default. The narrowed pool always requires linked clips, even if a broader listening pool was previously selected. Requests use `rotationTags` and `rotationPopularity`. Jersey Club is tagged separately from Jersey Rap. Thin combinations may offer shorter games or need broader filters.

Head-to-Head formats share the same filters and use different card rules. King of the Hill keeps the winner in the champion seat. Civil War draws artist battles from one scene and keeps single-artist discography battles for songs and albums. Heavyweight Battles uses established popularity tiers. Quick Fire moves immediately after a decision. No Easy Answers gives every player the same fixed matchups and ranks the field by wins, fewer losses, the direct matchup between two tied contenders when available, then card order. Cross-Genre Clash keeps its own genre-balanced lanes. Select **Change question each matchup** to use a preselected question sequence shared by all players. Leave it unchecked to keep one question throughout the card.

Head-to-Head also offers **Session pool** for curated artist cards and catalog-matched artists or songs from a saved Aux DNA profile. In winner-stays formats, both players receive the same preselected card. Votes can change the defender, and Cross-Genre Clash chooses from the opposite lane. Each player's votes determine who stays in the champion seat. Cross-Genre Clash keeps its own genre-balanced card. The recap highlights decisions on pairs both players faced, supports a saved matchup defense, and compares personal-session results with imported ranks when present.

Use **Session pool** to choose a curated artist lineup or a saved Aux DNA rotation. The server fixes the full lineup and reserve before either player starts. Existing filters still apply, and Chaos powers can change an individual player's picks. Curated artist sessions require linked playback. The personal pool uses up to 24 catalog-matched IDs for the selected content type. Imported ranks stay in the browser and appear alongside the final placements when available. Blind Rankings results also include an optional placement defense in copied original rankings and shared-device debate highlights.

Blind Rankings sends `blindVariant`, `blindChallenge` (including `random` or `custom`), and `blindQuestion` for custom challenges. A random redraw can exclude the previous catalog question using `blindExclude`. Discography Mode uses `artist`; linked preview pools use `previewOnly`. Blind artist and album draws can send up to 16 `recentTrackIds` from the prior game. The API returns a challenge and up to one reserve for Chaos. Older Blind Rankings requests keep Classic behavior.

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

## Play Head-to-Head

Choose a variation, use the existing genre and music filters, and select a championship prompt or enter a custom question. Pick a contender in the arena. Their opponent is eliminated and the winner advances. Listen on either side to open the shared YouTube player. A new opponent or matchup stops the current clip.

| Variation | Rules |
| --- | --- |
| King of the Hill | Defend the crown against 5, 10, 15, or 20 challengers. |
| Civil War | Pick an artist and compare their songs or albums. |
| Quick Fire | Decide within five seconds or skip. Skips record no preference and break the streak. |
| Cross-Genre Clash | Choose Artists and two or more genres. The server selects two eligible genre lanes and shares the queues across players. Each winner faces an unused opponent from the other lane. |
| Heavyweight Battles | Matchmaking weighs similar subgenres, eras, popularity tiers, and musical characteristics more heavily. |

The server respects the selected filters, favors fresh picks, and can shorten the card when the eligible pool is small. General matchmaking weighs comparable contenders, relevance to the prompt, and variety across selected genres. `POST /api/generate` accepts `headVariant`, `headChallenge`, and `headQuestion` for custom text. Civil War also accepts `artist`. Head-to-Head returns `headChallenge` and `matchupCount`. Older requests can omit the new fields.

Players share the opening competitors and draw. In Cross-Genre Clash, winner-dependent branches can use different portions of the same queues. Decisions stay private until every turn is finished. Agreement counts only identical unordered pairs both players decided. The results explain when fewer than two decided pairs are comparable.

The existing champion banner leads into championship stats, the art-led path, a visual matchup timeline, and the biggest popularity-tier upset. The defending belt advances through Contender (1–2 straight wins), Champion (3–4), Dominant (5–7), Dynasty (8–9), and Legendary (10+). The server reserves a competitive closer from the eligible pool. Cross-Genre Clash reserves a closer for each shared genre lane. The Final Boss entrance honors reduced motion and offers **Skip Animations**.

**Championship Regret** is an optional reflection on one actual elimination. A player can bring that contender back for one **Revenge Round** and listen before choosing. The rematch has its own saved outcome and trophies beside the original championship. It does not alter the champion, original history, or championship count.

The **Toughest Decision** totals time spent in the active tab with the listening panel closed. Skips and timeouts do not qualify. Quick Fire still uses its five-second game clock. **Personal Rivalries** appear starting with the next encounter after a pair has recorded three decided matchups for the same player. Rivalry records and Championship Records use the device’s retained history.

The **Championship Hall of Fame** includes artwork, dates, original champions, trophies, and saved Revenge Round outcomes for up to 60 championships on this device. Filter by player, genre, artist, or variation. Reopen a recap to export a square or Story PNG. Older records that predate dates, artwork, and decision timing remain readable. Artist win rates appear after three decided comparisons involving that artist. Skipped matchups do not count as wins or losses, and single-artist matchups do not count as artist-versus-artist decisions. Trophy history persists separately from Blind Rankings. Run `npm run check:championship` for a repeatable local server and rules check.

## Play Album Rankings

Choose a pool of different artists or one artist's discography. Choose an available ranking criterion, such as Production, Lyrical content, Replay value, or Features. Use the move buttons to arrange the albums before selecting **Submit Ranking**.

Open **Player nicknames** in setup to name each player in any playable mode.

## Play Aux Battle

Choose genres, an era, a challenge category, and a round count. Add nicknames for 2–6 players and pass the device at each prompt. Each player submits a song with its artist through catalog search or manual entry. Search covers the full catalog so players can find their picks. The challenge shows the selected genres and era to guide everyone’s choice.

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

## Limitations and development challenges

- Standalone Music Tournament and Guess the Listener remain previews. Music Draft is playable through its separate interface.
- Aux Battle has round scoring and a session leaderboard. Persistent per-player Aux Battle performance history, win percentages, and strongest-category summaries are outside the implemented submission. Storage and analysis are demonstrated through rankings, championships, and Aux DNA.
- Storage is scoped to the current browser and origin. Clearing site data or changing devices affects access to saved records.
- YouTube availability and autoplay depend on browser and video restrictions. Some catalog entries lack in-game clips, and narrow scene, era, or popularity filters may yield a shorter game or no results.
- OCR works best for structured, readable charts. Complex layouts and low-resolution screenshots may need correction. Catalog metadata and popularity tiers are incomplete and editorial. Dream Album results are simulated.
- Shared-device anonymity depends on each player passing the device between turns. Automatic tests cannot establish real-device UX, third-party playback, or completion of the rubric’s deployed manual tests.

## Music Draft

Choose **Music Draft** on the homepage. **Quick Draft** starts a five-artist snake draft against one Competitive CPU. Classic Draft also supports 2–6 participants with a mix of humans and CPUs, custom record label names, adjustable pick timers, and manual or randomized starting order. You can save during the draft or showdown and resume on the same browser. There is one unfinished draft slot. Starting a new draft replaces it once the new draw succeeds.

Each challenge changes the eligible artist pool or lets you set your own scoring priorities. The draft board balances selected genres and popularity tiers and favors artists outside recent boards. Use the artist room to compare ratings, listen with the existing YouTube player, and add artists to your watchlist. A timed-out turn locks an automatic pick. Narrow challenges may require a smaller roster.

### Ratings and roster decisions

The previous estimator used fixed low baselines for sparse tags and used popularity to inflate several headline ratings. New drafts use 182 individually curated profiles in [the original ratings](data/draft-ratings.json) and [the expanded ratings](data/draft-ratings-expanded.json), covering all 11 genres. Chart history helps calibrate Hitmaking and Commercial Appeal, while specialist strengths and scene impact receive separate ratings. Examples include [Billboard’s 21st-century artist ranking](https://ca.billboard.com/music/chart-beat/drake-top-artists-21st-century-chart) and [its Canadian Hot 100 retrospective](https://ca.billboard.com/music/chart-beat/canadian-hot-100-number-ones). Across the rest of the catalog, conservative estimates start near the low-to-mid 70s and use positive tag evidence. Popularity tier informs estimated commercial appeal and provides a modest hitmaking prior for uncurated mainstream artists. Technical attributes use separate inputs. Production and live performance estimates are conservative where evidence is sparse. Overall ability is the average of the ten attributes, independent of challenge and roster.

The scale runs from below 60 for a significant weakness through 60–69 limited, 70–79 above average, 80–87 very good, 88–92 elite, 93–96 exceptional, and 97–99 generational. Challenge fit is a separate 0–100 value based on weighted challenge priorities and thematic suitability. Draft value also considers overall ability, roster needs, projected chemistry, and archetype scarcity. CPU-only availability estimates simulate eight possible draft runs. Human picks can change the outcome.

Career is the default. Prime and Current apply curated period adjustments where available and clearly label career fallbacks. Current omits explicitly marked catalog entries. It does not infer retirement from age or silence. Current overrides use documented activity, including the 2026 Grammy coverage for [Kendrick Lamar](https://www.grammy.com/live-blog/2026-grammy-awards/) and [Bad Bunny](https://www.grammy.com/albums/debi-tirar-mas-fotos/). Custom ratings are opt-in and stored in the browser. Reset an individual artist or all overrides from setup. Each draft saves its own rating settings, and previously saved classic drafts retain their original scoring.

After the final pick, each label can replace one artist with a free agent and make one one-for-one trade. Preview each offer to see attribute gains, losses, and estimated roster impact. Human recipients confirm on the shared device. CPU labels evaluate challenge fit, lineup gaps, archetype coverage, and chemistry before accepting or proposing deals. The server rebuilds the final rosters from the draft and transaction history before it scores the showdown.

### Broadcast presentation

Inspect a portrait card to scout an artist. Card tiers use overall ability and grant a Specialist treatment to strong individual attributes. Label colors and optional synthesized draft sounds are saved in the browser. **Skip animations** speeds up CPU picks, and the presentation follows the device’s reduced-motion preference.

The Showdown stage opens with the label lineups and follows each completed category on the scoreboard. The postgame screen presents championship or defeat commentary, consolidated honors, and expandable match history. Use **Share championship** to preview and save a square or vertical PNG, or copy a text recap. The export uses reliable catalog artwork when available and initials when the image cannot be drawn.

### Showdown scoring

Each artist can represent their label up to the ceiling of seven divided by roster size. For new simulated drafts, five standard categories use 90% of the lead attribute and 10% roster chemistry. The Chemistry category uses 75% roster chemistry and 25% representative versatility. Challenge Fit uses 93% fit and 7% chemistry and awards two category standings points. Other categories award one. Challenge priorities are weighted 3/2/1 or 2/1 before thematic adjustments. Chemistry rewards complementary top attributes, style variety, and exact feature credits in the sourced catalog. Totals break ties in category standings points.

Three to six human players can choose voting instead. Each player casts one ballot for another label per category. Winning or tying a category earns one point, and total ballots break ties. Equal standings at the top share the win.

- `GET /api/draft/artists?q=…&evaluation=Career` returns up to ten catalog matches and their default ratings for the selected evaluation.
- `POST /api/draft` validates setup and returns the eligible draw, ordered participants, priorities, and draw seed. Insufficient pools return HTTP 422.
- `POST /api/draft/showdown` validates the saved setup, seed, ordered picks, optional roster transactions, and showdown representatives or ballots. It checks final roster membership and representative usage.
- Run `npm run check:draft` for the local rating, draft, transaction, and scoring checks.

## Build Your Dream Album

Open **Build Your Dream Album** from the game selection. Choose one of 14 briefs, five credit budgets, and an exact track count from 5 to 30. A 15-track Standard album is the default. Presets also cover EP, Short, Extended, Double, and Custom projects. A session supports 2–6 executives with at least one human. Three or more humans sharing a device can select voting. The game hides previous work during the handoff.

Pick a primary audience and optional secondary audience in the brief. Hire one lead artist, up to three producers, and up to six optional guests. Year, genre, and popularity filters narrow the artist market. Audition existing catalog songs in the shared YouTube player. Then generate a fictional tracklist. Add, remove, replace, or reorder tracks as you go, with drag-and-drop and move buttons. Use bulk production and mood tools for longer projects, split 23–30 tracks across two discs, and pick up to five singles. Use listening sessions to compare target audiences before releasing. A release can be saved, remixed from a copy, or exported as a cover or review PNG. A deluxe preserves the original release and evaluates 3–10 appended tracks, up to 40 total, using credits left after the original. Its results show changes in audience satisfaction, reach, cohesion, challenge score, and simulated streams.

Easy (Independent), Normal (Established), Hard (Major Label), and Expert (Superstar) receive 60, 78, 100, and 150 credits. The tiers represent different label spending envelopes. Sandbox is unlimited. Artist rates weigh commercial reach and the booking tier, with a small specialty premium and lower rates for artists with smaller markets. Producer packages discount creative work across multiple tracks. Recording covers studio time, while mixing and mastering cover final delivery. Per-track upgrades, marketing, and videos are optional and appear separately in the ledger. The ledger reserves the remaining mandatory recording, mixing, mastering, cover, and contract costs before optional purchases. Talent contracts include single-track, five-track, and executive producer plans, plus single-song and three-song feature plans. A retained contract still costs credits if its track is cut. Releasing the talent or renegotiating the contract frees the commitment. Previously saved release graphics and scores keep their original values. Older unfinished sessions convert to credits on resume and may need budget edits before release.

All booking prices, attributes, reviews, chart positions, and audience figures are gameplay values. Producer skills are editorial ratings and credits are fictional session assignments. The catalog includes producers such as Teo Macero and Jean Hérard “Richie” Richard. [Miles Davis official archive](https://www.milesdavis.com/person/teo-macero/) · [KEMA profile](https://kemawards.com/atis/richie/)

### Studio and release broadcast

Successful signings call out the deal, cost, and specialty. Studio effects follow the **Reduce animation** setting and system reduced-motion preferences. **Studio sounds** enables short synthesized cues. The studio’s rollout board previews fictional buzz while the budget and creative scores continue to follow their normal rules.

Rival executives introduce their labels, philosophy, budget, and intended audience before the studio opens. The industry wire gradually reveals lead signings and producers, and the rollout compares rival covers, guests, projected hype, and reach. Rival projects are fixed by the setup seed and starting track count.

After release, advance from Release Night through Days 1, 3, 5, and 7. The simulated feed draws on the album’s tracks, credits, and reception. First-week performance compares sales to a fictional lead-artist benchmark based on commercial appeal. Day 7 opens the Showdown ceremony or shared-device voting. **Reveal All** skips the staged presentation while preserving voting. The retrospective puts the cover and main scores first, with review, audience, credits, budget, tracklist, and graphics in expandable sections.

### Results and audience fit

- Track scores combine production (29%), replay (16%), challenge fit (16%), audience fit (13%), and execution of the track’s purpose (26%), with a direction adjustment. The attributes use artist skills, producer specialty, guest blend, mood, and recording investment with diminishing returns. Longer projects can gain reach and streams from more effective material. Repetitive sequences on long discs can cause fatigue. Sequencing rewards an intentional opener, closer, varied purposes, and transitions that bridge large energy changes.
- The 18 audience profiles weight different traits and genre affinity. Track responses account for core fan expectations, while album reception factors in singles, cohesion, the expansion strategy, and the selected rollout. Audience reach uses fictional size and discovery values, promotional fit, and release momentum. Loyalty and replay behavior affect retention. Marketing can move reach without improving track quality or critic projections.
- New projects score 43% challenge execution, 16% target satisfaction, 19% creative quality, and 22% track execution. Track execution includes extra weight on the lowest-scoring quarter of the tracklist. Challenge execution considers the brief’s three priorities weighted 3/2/1, with additional weight on the weakest priority. Audience and promotional bonuses have diminishing returns when the starting audience match is already strong. Older sessions keep their earlier rating formula. With two audiences, target satisfaction uses a 73/27 split. Critic, fan, retention, expansion, and commercial scores are shown separately.
- Release uncertainty is limited to seeded adjustments of up to two points on individual reported measures. CPU executives plan their projects against the same budget and scoring rules using different preferences and spending priorities. A release with no features still qualifies for the overall win.

### Album API

- `POST /api/album/setup` validates the session settings and returns a seed, producer catalog, and rival scouting reports.
- `POST /api/album/artists` searches a paginated artist market within the selected filters.
- `POST /api/album/preview` validates a complete project and returns track and audience projections plus the budget breakdown.
- `POST /api/album/release` validates all human projects and optional ballots, constructs budget-checked CPU opponents, and returns reviews and showdown standings.
- `POST /api/album/deluxe` validates the original tracks and commitments, enforces the remaining credits and the 3–10 bonus track limit, and returns a separate review with changes from the original.

Run `npm run check:album` for the local API test suite.

## Aux DNA

Open **Aux DNA** and choose **Import Screenshots**, **Paste Your Music**, **Import Listening History**, **Import Playlist**, or **Enter Manually**. Start with five distinct artists, songs, or albums. You can combine methods in the same review and change the source label, listening period, rankings, minutes, or play counts before analysis.

- **Screenshots:** Select up to 30 PNG, JPEG, or WebP images at a time, or focus the screenshot panel and paste an image from a compatible browser. Aux DNA automatically finds regularly spaced chart rows and keeps the heading, ranking numbers, titles, and listening statistics. If the preview is uncertain, open **Select a text area** and keep one chart’s heading, ranks, titles, and credits while excluding artwork where possible. Choose a platform or list type when the crop omits its heading. Rotate if needed. The reader only tries contrast on a weak first pass. The browser downloads the English OCR model from Pass the Aux on first use. Recognition works best with clear, single-column lists. Decorative layouts and non-English text may need correction. The import summary reports detected and retained songs, duplicates, failed files, and unconfirmed ranks. Use Results by screenshot to retry a failed image. Later pages can inherit the source, period, and list type from an identified chart. Overlapping entries merge only when the title, credit, and recap group agree. The original counts are combined by taking the larger value.
- **Clipboard:** Paste ranked or unranked lists, recap text, CSV, or tab-separated data. For songs and albums, use `Title — Artist`. On iPhone, use Photos → Live Text → Copy. On Android, use Google Photos → Lens → select and copy the text. Optional counts can be written as `| 25 plays` or `| 14 minutes`. A structured text example is `kind,title,artist,plays,minutes`.
- **Files:** Choose compatible JSON, CSV, or TSV under 12 MB. Supported formats include Spotify standard (`trackName/artistName/msPlayed`) and extended (`master_metadata_track_name/master_metadata_album_artist_name/ms_played`) streaming-history rows, Last.fm recent-track records, and tabular Apple-style files with song/artist, event timestamps, and playback duration columns. Actual Apple export layouts may vary. If dated events are available, choose an inclusive date range before adding rows. Undated records are excluded when applying a range. Exact duplicate events are ignored, recurrence is grouped, and up to 100 artists, 200 songs, and 100 albums enter the review. [Spotify export fields](https://support.spotify.com/pg/article/understanding-your-data/) · [Apple Data and Privacy](https://privacy.apple.com/)
- **Review and privacy:** Correct credits, remove rows, and use **Check catalog matches** to see exact matches and suggestions. Confirm approximate matches yourself. Unknown entries stay in the review and missing stats remain blank. Catalog checks and analysis send normalized music data to Pass the Aux. The request body excludes screenshots, original exports, per-event dates, imported account identifiers, and your nickname. Use **Save profile on this device** to keep a profile, or delete or export it from the saved profiles view.

See the [Apple Replay OCR benchmark](AUX-DNA-OCR-BENCHMARK.md) for comparison against the original pipeline and PaddleOCR. The [multimodal vision investigation](AUX-DNA-VISION-RESEARCH.md) covers local vision models, full Replay and Wrapped cards, and free cloud policy limits.

### Playlist and account connectivity research

See [the free import research and standalone prototype](AUX-DNA-IMPORT-RESEARCH.md) for live ListenBrainz results, Apple Music XML import, and provider limitations.

Playlist links currently identify the provider and offer screenshot, paste, and file alternatives. A playlist records selected tracks and does not establish play counts or listening time. The app does not fetch playlist links. Spotify playlist items are available through its official Web API subject to access tier and playlist permissions. Apple Music has a storefront catalog and a separately authorized personal library. YouTube's official `playlistItems.list` uses a registered API project, with OAuth for private data. Review each provider's permitted data use before enabling integrations. [Spotify playlist items](https://developer.spotify.com/personal/documentation/web-api/reference/get-playlists-items) · [Apple Music API](https://developer.apple.com/documentation/AppleMusicAPI) · [YouTube playlist items](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list?hl=en) · [YouTube API policy](https://developers.google.com/youtube/terms/developer-policies)

Provider OAuth and paid developer integrations are outside this submission. The production app has no playlist fetch, provider login, OAuth callback, or API-key setup. The standalone research prototype is outside `public/` and is not served by the app.

### Analysis and sharing

- Catalog-backed metrics describe submitted preferences using editorial tags. A complete set of plays or minutes in one category is required for measured listening concentration. Era and mood metrics need at least three corresponding entries. The discovery proxy measures appreciation of catalog artists tagged regional, emerging, or underrated. It does not infer when you discovered them.
- Aux DNA reports confidence and evidence for each listening metric. Genre, subgenre, and region distributions use weighted catalog evidence. Diversity is one minus the sum of squared shares. US regional labels are grouped for international rotation. Minutes and plays are scaled within their own media category and unit. Repeat credits indicate artist loyalty, while concentration is the largest artist share in one measured category. Collaborators share listening weight without multiplying a song’s play count.
- The editorial music assessments in `data/aux-dna-editorial.json` supplement the existing catalog. Direct song evidence takes precedence per characteristic. Credited-artist estimates are labeled separately. Missing traits remain unavailable when fewer than three picks support the metric. Expand the methodology panel to see the underlying coverage.
- The subjective taste rating averages the available artist variety, catalog exploration, and genre breadth components, then maps that average onto a 50–100 entertainment scale. It makes no claim about quality or discovery over time. The analysis response includes a versioned fingerprint with normalized artist and song preferences, genre weights, and characteristic confidence. Saved profiles on this device are reanalyzed on open when they predate the fingerprint.
- Friend compatibility uses weighted Jaccard overlap for artists, songs, albums, genres, subgenres, moods, release eras, and popularity tiers. It also compares supported characteristic estimates and catalog depth. Available weights are renormalized. Limited-evidence scores are rounded to five points. Save or import two profiles to compare them on one device.
- Export a sanitized JSON profile or preview square and vertical profile and compatibility cards. A text fallback is available from the same share controls.

Profiles support up to 100 artists, 200 songs, and 100 albums. Use View All to search, sort, and page through the full profile, or Add screenshots to extend it. Recap ranks and individual counts travel with each row.

The Express routes are `POST /api/aux-dna/recognize`, `/analyze`, `/compare`, and `/match` under the same prefix. Run `npm run check:aux-dna` for local API and parser fixtures.

Aux DNA's musical fingerprint exposes supported characteristics and their evidence. Switch between Analyst, Hype Man, and Roast without running the analysis again. Earned trophies are remembered when the profile is saved on the device.

Use **Your Aux DNA challenges** to rank or choose among imported favorites. Preference Alignment divides aligned choices by comparable choices in the same recap. Original ranks stay unchanged, and the last 60 challenges are saved separately on the device. Rotation Draft uses the existing draft room and needs at least six matched artists in the imported artist chart.

The Aux DNA reveal has six chapters, starting with a listening receipt. Optional guesses and the score reveal are skippable. The complete profile keeps fingerprint evidence, Aux Confessions, and quick games including Impossible Cut. The identity card exports as a square or portrait PNG with optional nickname and listening details.


Explore **Your Alternate Universe** for catalog-backed discovery routes. Save a profile under successive comparable dates (YYYY or YYYY-MM) to compare listening periods. The app keeps up to eight compact fingerprint snapshots with that profile on the device. Sanitized friend exports include music picks and ranking evidence and omit the nickname, original recap labels, and play or minute counts.

The Official Aux Identity Card and Roast My Rotation offer square and portrait cards. Nickname and detailed listening evidence are off by default in exported cards. On browsers with native sharing, the Share button opens the device share sheet.

Open **Try With Sample Data** in Aux DNA for three clearly labeled fictional rotations. **Aux Court** compares selected categories supported by both profiles and optionally records a separate shared-device jury verdict. **Guess My Replay** offers 5, 10, or 15 questions when enough comparable chart evidence exists and saves scores on the device. **Friend Group Aux Awards** requires three profiles and can include a separate audience vote.

Aux DNA recognition categories are approximate editorial labels, independent of the game catalog’s selection filters. Only explicit Aux DNA records receive a recognition tier. See the [before-and-after recognition audit](AUX-DNA-RECOGNITION.md) for sources and coverage. Genre stars, regional artists, and dedicated fanbases have separate categories. Unknown credits do not count as underground. The entertainment rating continues to use variety, catalog exploration, and genre breadth without rewarding obscurity.

Aux DNA’s discovery engine compares ranked songs, credited artists, and listening counts within each recap. The reveal picks its strongest discoveries and can turn a verified comparison into an optional guess. Open **Explore more discoveries** in the full profile to see the rest. Estimated genre labels are marked, and comparisons requiring track hit status are omitted when the catalog has no verified hit metadata.

Aux DNA’s artist surprise spotlights scan the full import for chart upsets, niche discoveries, genre crossover, repeated credits, and listening loyalty. Additional cards can be revealed in the full profile. Only track metadata with explicit supporting evidence can earn a deep-cut label.

Aux DNA recommendations use curated scene and sound connections weighted by imported artist minutes, song plays, ranks, and credits. Starter tracks come from catalog records or sourced Aux DNA entries. Alternate Universe explores a decade or style only when an imported artist provides a specific connection.

The identity share poster has square and portrait layouts. Enable listening details to include the score, three defining artists, the signature song, a surprise, and a listening receipt where available. Artist initials fill in when portrait images are unavailable. The PNG uses the same rendered image as the preview.
