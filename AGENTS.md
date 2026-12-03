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
