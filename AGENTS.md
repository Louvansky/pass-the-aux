# Pass the Aux

Pass the Aux is a college final project and an interactive music entertainment website.

## Project scope

- Let players blind-rank artists, songs, and albums.
- Offer traditional rankings for albums and artist discographies.
- Support head-to-head music comparisons and mood-based and situational song challenges.
- Let players filter by genre, subgenre, era, and artist popularity.
- Provide YouTube links for listening to songs.
- Generate personalized listener profiles from ranking results and include a Guess the Listener game mode.
- Provide a ranking gallery where players can view and compare rankings saved on a shared device.
- Balance the catalog between mainstream and lesser-known artists.
- Treat music tournaments and artist drafting as optional features.
- Implement browser storage and music taste statistics as the two required advanced features.

## Playback coverage

- Give each artist one legitimate embedded playback option where available before deepening individual discographies.
- Curate in this priority order: Hip-Hop/Rap, R&B, Afrobeats, Pop, Haitian Kompa, Dancehall, Latin, Reggae, Gospel, Rock, Jazz.
- For the first five genres, aim for 8–15 distinct clips for major artists and 3–6 for other artists. In the remaining genres, 1–2 clips are sufficient for less prominent artists, with a target of at least three for major artists.
- Verify artist and track credits and the provider’s embed metadata before adding a YouTube ID. Keep song-specific search fallbacks for unavailable embeds and record coverage gaps in `PLAYBACK.md`.

## Technical requirements

- Use Node.js and Express, with `server.js` as the server entry point in the repository root.
- Keep static frontend files in `public/`. Use plain HTML, CSS, and JavaScript without frontend frameworks.
- Deploy on Vercel's free plan.
- Use JSON files for the music catalog and browser storage for saved rankings.
- Validate server inputs and handle empty, oversized, and malformed input.
- Use a dark interface with purple accents and support both phone and laptop screen sizes.
- Keep the code organized and understandable.
- Exclude online multiplayer, paid APIs, and user accounts.
- Never commit secrets or the `.env` file.

## Development workflow

Build in the following order and verify each stage before proceeding to the next.

1. Deployment
2. Server routes
3. Application features
4. Advanced features

Maintain `README.md` and `TESTING.md` throughout development. By project completion, `TESTING.md` must record at least 12 test cases manually executed on the deployed website.

Finish every development task with a Git commit and push it to GitHub.

## Updated implementation proposal

This section reflects the later implementation priorities. Louvansky Benjamin is the sole group member. The supplied dashboard mockup on page 3 of *Pass the Aux.docx.pdf* is the Stage 1 visual reference.

### Application and intended users

Pass the Aux is an interactive music entertainment website for music enthusiasts and groups of friends who share music, rank artists and albums, and debate their preferences in conversations, group chats, and on social media. It brings those activities together through music rankings, challenges, and listener profiles, with modes based on genres, eras, moods, and musical preferences.

### User flow

1. Players enter nicknames and choose a game mode, genre, era, and ranking or challenge category.
2. The app generates a randomized selection of artists, songs, albums, or situational challenges based on those settings.
3. Players complete rankings, choose head-to-head winners, or submit songs for situations. YouTube links can provide listening access.
4. The app calculates results and saves completed rankings.
5. Players view their listener profiles, compare rankings on the shared device, and guess other players' listener types.

### Proposed server routes

| Route | Receives | Returns |
| --- | --- | --- |
| `GET /api/categories` | No input | Available genres, eras, and categories |
| `POST /api/generate` | Game mode and preferences | Randomized music selections or challenges |
| `POST /api/results` | Rankings, selections, or votes | Calculated game results |
| `POST /api/profile` | Completed rankings and preferences | Listener profile and music taste analysis |

### Minimum working version

Deliver responsive blind rankings and head-to-head comparisons for artists, songs, and albums. Players can customize settings, complete rankings, and see results. The server validates inputs and returns appropriate errors.

### Additional features in priority order

1. Traditional album and individual artist discography rankings.
2. Mood and situation challenges such as heartbreak, turn-up, motivation, and late-night drives.
3. A gallery for viewing and comparing completed rankings.
4. Guess the Listener, where players identify another player's listener type from their rankings.
5. YouTube links for selected songs.
6. Optional music elimination tournaments and dream album drafting.

### Advanced features

Analyze rankings and selections to create listener profiles using characteristics such as storytelling, lyrics, emotion, production, and preference for underrated artists. Compare rankings to produce a music taste compatibility score. Save results and game history in browser storage.

### Fallback plans

- Use a curated catalog, balanced randomization, and custom entries to represent lesser-known artists alongside mainstream artists.
- Start with fewer genres if catalog curation takes longer than expected, then expand.
- Use external YouTube links when embedded playback is restricted.
- Use a simplified scoring system based on predefined music characteristics to handle limited ranking data.

### Development and deployment

Use HTML, CSS, JavaScript, Node.js, and Express. Store music information in JSON and player results in browser storage. Maintain the source in the public GitHub repository and use Vercel for deployment.

## Original submitted proposal

The original proposal in *Pass the Aux.docx* names Louvansky Benjamin as the sole group member. It proposes a shared-device song competition for music enthusiasts and friend groups who otherwise debate music informally in conversations, group chats, and social media.

Players enter nicknames and select a genre, era, challenge category, and round count. The server generates a randomized challenge. Each player submits a song title and artist, then votes on anonymous submissions without voting for their own song. Scores update the leaderboard and determine the winner.

| Original route | Input | Output |
| --- | --- | --- |
| `GET /api/categories` | None | Genres, eras, and categories |
| `POST /api/challenge` | Game preferences | Randomized challenge |
| `POST /api/submit` | Player and song information | Confirmation or validation error |
| `POST /api/results` | Submissions and votes | Round results |

The original minimum version calls for a responsive shared-device game with setup, challenges, submissions, voting, results, and server-side validation. Its priority order is expanded genres and categories, blind song and artist rankings, artist drafting, and music elimination tournaments. The advanced feature proposal includes browser-stored game history and performance tracking for previous results, total wins, win percentage, and strongest categories.

The proposal calls for balanced randomization and manual entry to support less prominent artists. A host-managed ballot is the contingency for difficulties with anonymous submissions or voting. The specified stack is HTML, CSS, JavaScript, Node.js, and Express, with a public GitHub repository and Vercel deployment.

The implemented challenge route is `POST /api/generate`. Aux Battle collects submissions locally and validates them together with votes at `POST /api/results`.
