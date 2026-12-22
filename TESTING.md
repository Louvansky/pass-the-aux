# Testing Pass the Aux

## Final submission checklist

Use the [production deployment](https://pass-the-aux-delta.vercel.app) in a fresh browser profile for baseline checks. Use the same profile when testing persistence. Record browser/device, viewport, date, deployment commit, actual behavior, and Pass/Fail in each row. Keep screenshots and personal listening data out of Git. The rows below are **Pending** until a person runs them on Vercel.

- Deployment revision:
- Tester and date:
- Laptop browser / viewport:
- Phone model or browser viewport:

| ID | Manual steps | Expected result | Actual result | Status |
| --- | --- | --- | --- | --- |
| F01 | On a laptop, open the live URL. Use Home, Profile, History and Rules. | The styled dashboard loads and each link reaches the correct section. | Pending | Pending |
| F02 | On a phone, open setup and a started ranking. Scroll and use a rank button. | Content fits the screen, controls are usable, and no horizontal scrolling is needed. | Pending | Pending |
| F03 | In Blind Rankings, choose Artists, two genres, All Time and five spots. Reveal the first artist, place at #3 and finish. | Each reveal shows one new eligible artist. #3 stays locked and final order matches placement. | Pending | Pending |
| F04 | In Blind Rankings, choose Songs with the default playback pool. Reveal a pick and press Play if needed. | A linked song opens in the embedded player. If blocked, retry or the YouTube link leaves ranking available. | Pending | Pending |
| F05 | Finish a two-player Blind Rankings album game. Compare each player's reveal order and separate final rankings. | Initial reveal order is the same for both players and the rankings remain independent. | Pending | Pending |
| F06 | In a completed ranking, choose Fix My Ranking. Move a pick, save the ideal ranking, then revisit. | Original ranks stay unchanged, the ideal order and movement statistics are shown, and both orders remain available. | Pending | Pending |
| F07 | Start Head-to-Head King of the Hill with five matchups. Choose the defender twice, then a challenger. | The defender stays after two wins, the challenger takes the seat on its win, and results show the winner and path. | Pending | Pending |
| F08 | Start two-player Head-to-Head No Easy Answers. Enable changing questions and vote differently on the first pair. | Both players see the same pairs and questions. Results show the split and each player's standings. | Pending | Pending |
| F09 | Start Album Rankings, reorder two releases, complete the ranking, and inspect its final order. | The final order follows the manual moves. | Pending | Pending |
| F10 | Start Aux Battle with two players. Submit two different songs, hand off, then vote. | Ballots hide submitter identity during voting, disallow a self-vote, and the round awards points. | Pending | Pending |
| F11 | Complete an Aux Battle session and review the leaderboard. | Round points accumulate and the champion or tie is reported based on the recorded votes. | Pending | Pending |
| F12 | Finish a Blind Rankings game, reload in the same browser, and open the ranking gallery. | The completed ranking is still available in the gallery. | Pending | Pending |
| F13 | Complete one or more rankings as the same nickname, then open Profile. | The app shows supported taste statistics and favorites. Unsupported metrics do not invent a score. | Pending | Pending |
| F14 | Open DevTools Network, import a synthetic or consented recap image, and wait for the OCR summary before checking catalog matches. | OCR asset GETs and local processing produce reviewable rows. There is no image upload or POST during recognition. | Pending | Pending |
| F15 | After F14, check catalog matches or analyze a profile with at least five entries. Inspect the request payload. | The matching or analysis POST contains structured music fields. It contains no image, filename, or raw OCR text. | Pending | Pending |
| F16 | Open `/api/categories` on the deployed host. Add `?unexpected=1` and reload. | The first request returns 200 and category arrays. The second returns 400 with a JSON error. | Pending | Pending |
| F17 | Replay the README generation request against production. Repeat with an empty body, malformed JSON, JSON larger than 4 KB, and `text/plain`. | The valid request returns picks. Invalid bodies return 400, 400, 413 and 415 respectively. | Pending | Pending |
| F18 | Launch Music Draft and complete a small draft. Open Dream Album, make one track edit, and preview the project. | The draft reaches its roster/review flow, and the album preview updates without an API error. | Pending | Pending |

## Automated submission audit

Node 24.11.1 completed a clean lockfile install and served the dashboard with `npm start`. All tracked JavaScript passed syntax checks. Local automated HTTP smoke checks covered all 17 API routes, 4 playable game setups, static and OCR assets, and rejection of empty, malformed, oversized, wrong-content-type and image-bearing inputs where applicable. The album, draft, Aux DNA, catalog, Head-to-Head, Blind Rankings rotation and session, and playback report checks passed. The exhaustive Blind Rankings genre matrix was not rerun for this documentation-only audit.

On the public deployment, the homepage, categories, and OCR worker returned 200. A synthetic Head-to-Head request returned five fixed matchups and five prompts. Local Chrome loaded the dashboard at 390 and 1440 pixels. A local synthetic screenshot run received the OCR assets by GET and made zero POST requests during OCR. The fixture returned six rows from five intended entries, so this verifies local processing and transport. Extraction accuracy still requires review. These checks do not count as manually executed Vercel cases.

## Historical test cases and engineering notes

The cases below record prior development stages. Use the final submission checklist for current gameplay and current deployed verification.

Record manually executed checks on the deployed Vercel website. Include the deployment URL, commit, browser, viewport, date, tester, and observed result. Record at least 12 executed deployed cases by project completion.

- Deployment URL: https://pass-the-aux-delta.vercel.app
- Commit:
- Tester:
- Date:

| ID | Stage | Manual steps | Expected result | Browser / viewport | Observed result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T01 | 1 | Open the deployment URL. | Dashboard loads with styles and navigation. | | | Pending |
| T02 | 1 | Open the dashboard at a laptop width. | Mode grid and setup appear side by side. | | | Pending |
| T03 | 1 | Open it at a phone width. | Panels stack with no horizontal scrolling. | | | Pending |
| T04 | 1 | Follow each navigation link. | Its section is reached and its link is highlighted. | | | Pending |
| T05 | 1 | Select each game mode in turn. | Exactly one card is selected. | | | Pending |
| T06 | 1 | Select Head-to-Head and preview the default setup. | The setup panel displays sample selections from the server. | | | Pending |
| T07 | 1 | Change a field after previewing. | The previous preview clears. | | | Pending |
| T08 | 1 | Use Tab, arrow keys, and Enter to preview a setup. | Focus is visible and keyboard access works. | | | Pending |
| T09 | 1 | Inspect the history, profile, and gallery panels before playing. | Recent Games examples are labeled, the profile invites the player to rank, and gallery copy explains future saved results. | | | Pending |
| T10 | 2 | POST an empty body and malformed JSON to /api/generate. | Both return 400 with a JSON error message. | | | Pending |
| T11 | 3 | Complete a blind ranking with valid settings. | The app displays the calculated ranking. | | | Pending |
| T12 | 4 | Complete a ranking and reload on the same device. | The ranking persists and listener statistics reflect completed selections. | | | Pending |
| T13 | 2 | GET /api/categories and check each options array. | Returns 200 with supported settings and no query needed. | | | Pending |
| T14 | 2 | POST the sample request from README.md. | Returns 200 with five unique Hip-Hop artists spanning headliners and other popularity tiers. | | | Pending |
| T15 | 2 | Choose Aux Battle and select Heartbreak with all genres and eras. Start a game. | Song content is selected automatically and the first challenge uses Heartbreak. | | | Pending |
| T16 | 2 | POST the sample request with an extra field, an unsupported genre, or a string for players. | Each variation returns 400 with a JSON error. | | | Pending |
| T17 | 2 | POST a JSON document larger than 4096 bytes. | Returns 413 with a size limit message. | | | Pending |
| T18 | 2 | POST the sample request using text/plain. | Returns 415 with a content type message. | | | Pending |
| T19 | 2 | Start Blind Rankings for 2010s & 2020s Rock artists with Very mainstream popularity. | The API returns 422 and the setup panel suggests broader filters. | | | Pending |
| T20 | 2 | Start Blind Rankings for ten Jazz albums across all eras. | The game explains the shorter draw and shows the available ranking spots. | | | Pending |
| T21 | 3 | Start a solo artist game, place the first pick at rank 3, and finish. | Only the current pick is presented, rank 3 stays locked, and the result lists all picks in assigned order. | | | Pending |
| T22 | 3 | Start a two-player album game. Record the reveal order and rank each turn differently. | Both players receive the same reveal order and the comparison preserves each ranking independently. | | | Pending |
| T23 | 3 | Start a Songs game. Inspect the listening link for each pick. | A verified video uses a watch link. Other songs open a YouTube search for the artist and title. | | | Pending |
| T24 | 3 | Start with Rock, 80s & 90s, Very mainstream, and Artists, or disconnect the network before starting. | The setup displays a clear error and allows a retry. | | | Pending |
| T25 | 3 | After finishing Blind Rankings, select Run It Back, then finish the replay and select Return Home. | Replay fetches a new draw with the same settings. Return Home restores setup and clears the finished game. | | | Pending |
| T26 | 3 | Set Mood to Heartbreak and Ranking criterion to Best overall, with all genres and eras. Complete a game at phone width and again at laptop width. | Both filters apply, only available positions respond, and there is no horizontal scrolling. | | | Pending |
| T27 | 3 | Select Hip-Hop, Rap, or R&B with each era. Inspect the matching API selections. | The decade groups constrain release years independently of genre. All Time can draw from any year. Rap excludes instrumental Hip-Hop entries. | | | Pending |
| T28 | 3 | Run one Rap game with each popularity setting. Check the returned entries. | Very mainstream and Low-key mainstream return their respective tier. Balanced mix alternates while both tiers have matches. | | | Pending |

## Stage 3 local verification

On December 3, 2026, local automated checks passed against application commit `bab41c3` using Node.js 24 and Chrome at 1440, 390, and 320 pixels.

- Solo artist ranking revealed one pick at a time, locked occupied positions, and showed the assigned order at the end.
- In a two-player album game, the handoff hid the picks and rankings. Both players received the same reveal order and the comparison preserved their different placements.
- A two-song draw explained the shorter game. The catalog video link appeared only on the linked song.
- Play Again requested a fresh draw with the same settings. Return Home cleared the results and restored setup.
- A single match, zero matches, and an interrupted request each showed feedback in setup. A new request succeeded after the interruption was removed.
- Catalog checks passed for 108 combinations of Hip-Hop, Rap, and R&B with the era, content, and popularity options. The API accepted separate mood and ranking criterion values.

The deployed manual test cases above remain pending.

## Stage 4 manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T29 | Start Head-to-Head with artists, songs, and albums in separate games. Choose both left and right picks in successive rounds. | Two distinct picks appear side by side. Each winner stays to face a new challenger, and the results show the final winner and every matchup. | Pending |
| T30 | Play Head-to-Head with two nicknames. Choose different winners and compare the round order. | The handoff names the next player, both players get the same starting draw and challengers, and each has an independent result. | Pending |
| T31 | Start Head-to-Head with Pop songs from the 2010s & 2020s. | The song cards offer new-tab YouTube links and give a notice if the requested draw is too large. | Pending |
| T32 | Start Album Rankings with Different artists and choose Production. Move an album down, move it up, then submit. | Albums have distinct artists. The final numbered cards follow the submitted order and show Production. | Pending |
| T33 | Select one artist’s discography, choose Kendrick Lamar, and use two players. Rank in opposite orders and submit each turn. | Both turns start with the same distinct albums by Kendrick Lamar. The comparison shows both submitted orders. | Pending |
| T34 | Filter an artist’s discography to an era with no matching albums, then choose All Time and try again. | The setup shows the API error, then starts successfully with broader filters. | Pending |
| T35 | Enter nicknames for Blind Rankings and play on a phone. | Locked ranks and the reveal order work as before, and the handoff and numbered results use the nicknames. | Pending |

## Stage 4 local verification

Local API checks passed for all three Head-to-Head content types, unique selections, cross-artist and single-artist album draws, and malformed or unsupported artist filters.

Local Chrome checks passed at 1440, 390, and 320 pixels for two-player Head-to-Head, song links and short draws, solo cross-artist album ordering, shared-device discography rankings, and retrying after an empty draw. The existing Blind Rankings checks also passed at all three widths. Deployed manual checks remain pending.

## Stage 5 manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T36 | Draw artists from Afrobeats, Dancehall, Reggae, Haitian Kompa, Rap Kreyol, Latin, and Gospel. | Each genre returns its own matches. | Pending |
| T37 | Draw Latin songs with Bachata, then change genre to Hip-Hop and choose Southern Rap. | Subgenre choices follow genre. Draws match both constraints. | Pending |
| T38 | Combine mood, situation, era, and a popularity tier in a playable mode. | Every returned pick satisfies the selected filters. An empty draw gives a clear error. | Pending |
| T39 | Complete two consecutive rounds of Blind Rankings with All genres, All Time, and Balanced mix. | Each game has unique picks, represents multiple tiers, and the replay favors IDs absent from the first draw. | Pending |
| T40 | Start Head-to-Head with songs, then Album Rankings, and open a listening link without a direct video. | The link opens a YouTube search containing that selection's artist and title. | Pending |
| T41 | Request ten albums by Future with Discography selected. | Short draw is explained. The same artist's distinct albums and mixtapes remain playable. | Pending |
| T42 | Start Aux Battle with a supported challenge category and genre, then try an incompatible genre and subgenre via the API. | Prompts reflect the selected context. An invalid genre and subgenre pairing returns HTTP 400. | Pending |

## Stage 5 local verification

Local checks passed for catalog counts, unique IDs, song-to-album and artist relationships, all genre and content pools, strict combined filtering across modes, popularity balance, and reuse of recent picks only when fresh matches are insufficient.

Chrome checks passed at 1440, 390, and 320 pixels for genre and subgenre selection, replay exclusions, YouTube search links, and discography short draws. Blind Rankings, Head-to-Head, and Album Rankings regression checks also passed at each width. Deployed manual checks remain pending.

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T43 | In a Songs game, reveal a linked song such as Levitating. Scroll the player into view and place the song. | The player attempts to start near the marked timestamp. Play is available if autoplay is blocked. The old player goes away when the pick changes. | Pending |
| T44 | In Head-to-Head, draw two songs with verified videos, then switch previews. | The same on-screen player switches songs. A pick without a verified video still offers a YouTube search. | Pending |

## Stage 6 manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T45 | Set up Aux Battle with six players, nicknames, a genre or All genres, an era, and a challenge category. | Setup accepts six players, rules out solo play, and shows one matching challenge per round. | Pending |
| T46 | Search for a song, select the result, and submit. Have another player submit an unlisted song. | The catalog fills title and artist, manual entry works, and previous picks stay hidden during submission. | Pending |
| T47 | Have three players submit two matching songs and one different song. Vote as each player. | The shuffled ballot shows two anonymous options. Each submitter can only vote for the other option. The reveal shows both submitters and the vote counts. | Pending |
| T48 | Test two players voting for each other, then a round where everyone submits the same song. | The tied songs each earn a point. An all-duplicate round skips voting and awards zero points. | Pending |
| T49 | Interrupt the final results request, reconnect, and choose Retry Results. | The same ballots are scored once and the leaderboard updates. | Pending |
| T50 | Finish a game on a phone and a laptop. Use Play Again and Return Home. | The champion or co-champions match the final scores. Replay starts a fresh game with the same settings and Return Home restores setup. | Pending |
| T51 | POST a self-vote, missing vote, malformed JSON, empty body, and a body larger than 4 KB to the results route. | Invalid requests get a clear JSON error and the appropriate status. | Pending |

## Stage 6 local verification

Local API checks passed for all 11 challenge categories, 10-round draws, catalog search, six-player scoring, ties, duplicate groups, self-vote rejection, malformed JSON, empty requests, and the 4 KB limit.

Local Chrome checks at 1440, 390, and 320 pixels completed a three-player game with private submissions, anonymous voting, a results retry, a duplicate-only round, the final champion, and both end actions. Blind Rankings, Head-to-Head, and Album Rankings regressions also passed at these widths with the YouTube embed network requests stubbed. Deployed manual checks remain pending.

## Stage 7 manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T52 | Open Profile before completing a ranking, then finish one Blind Rankings game. | The empty state invites gameplay. The first result shows favorites and supported scores, with listener types pending. | Pending |
| T53 | Finish multiple rankings with comparable song, artist, or album picks and open Profile. | Details show actual favorites, purple bars and evidence counts. Unavailable traits have no percentage. Listener types appear when the evidence threshold is met. | Pending |
| T54 | Finish a shared ranking challenge with identical orders. | Comparison shows 100%, shared favorites, no major disagreements, and both lists. | Pending |
| T55 | Finish a second challenge with reverse orders, then use the challenge selector to reopen the first. | The reversed orders show 0% and major disagreements. The first challenge retains its own results. | Pending |
| T56 | Block the profile request during results, restore the connection, and select Retry Profile. | Profile shows a helpful error and retry displays the rankings analysis. | Pending |
| T57 | Send duplicated IDs, an unknown ID, a mismatched content type, malformed JSON, and an oversized request to `POST /api/profile`. | Each request is rejected with a JSON error and the appropriate status. | Pending |
| T58 | View profile and comparison at phone and laptop widths, then reload. | Sections remain readable and the fresh page shows the empty state. | Pending |

## Stage 7 local verification

Local API and Chrome checks passed for deterministic scoring, unavailable traits, artist and album metadata, malformed and oversized requests, retry feedback, player switching, identical and reversed orders, previous shared challenges, and reset on reload. Browser checks passed at 1440, 390, and 320 pixels. Blind Rankings, Head-to-Head, Album Rankings, and Aux Battle regression checks also passed at those widths. Deployed manual checks remain pending.

## Blind artist previews manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T59 | Choose Blind Rankings, Artists, Hip-Hop, and Artists with verified videos. Start at phone and laptop widths. | One artist is revealed and its titled video appears in the inline listening panel. The player attempts to start partway through the track and the rank board remains available. | Pending |
| T60 | Run a two-player artist game with videos. Compare the clip shown for the same artist on both turns. | Both players see the same track and timestamp. Placing a pick or passing the device removes the old video embed. | Pending |
| T61 | Select a genre with no verified previews. Try Artists with verified videos, then All matching artists. | The video-only pool explains the lack of matches. All matching artists can suggest a related track with a YouTube search link. | Pending |
| T62 | Collapse Listen before you rank, check the rank board, then reopen the panel. | Closing removes the old player source. Reopening restores the player without opening a tab. | Pending |
| T63 | Play a shared Blind Rankings game at phone and laptop widths. Fill ranks out of order and compare the final lists. | Open and locked slots look distinct, the lock count updates, and each player's first-place pick is highlighted. | Pending |

Local checks passed for catalog relationships, video-only draws in all three decade groups, random track choices, and the identical clip shown to both players. Chrome checks passed at 1440, 390, and 320 pixels with the YouTube requests stubbed. Live audio and deployed behavior remain pending.

Previous local checks covered the earlier modal preview. The inline arrangement is covered by the manual cases above.

The updated rank board and two-player results passed local Chrome checks at 1440, 390, and 320 pixels with YouTube requests stubbed. The deployed check remains pending.

## Blind Rankings upgrade manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T64 | Play a Classic game at phone and laptop widths. Before each reveal, inspect the card and rank buttons. | Only the mystery card is visible. Reveal enables open slots, a placement locks, and the next pick is hidden again. | Pending |
| T65 | In Chaos, use Second Chance after placing a pick, then The Switch after two placements. | The latest pick returns once. The swap trades two valid locked ranks. The power budget decreases once per successful use. | Pending |
| T66 | In Chaos, use Sneak Peek and Double Trouble on a two-player game, then use Skip for only one player. | Only permitted upcoming picks appear. The reserve replaces exactly one pick, both boards are complete, and different pools show an explanation instead of a compatibility percentage. | Pending |
| T67 | Reveal a timed pick and wait ten seconds. Leave another timed turn using Return Home. | One free slot is chosen automatically. Leaving clears the timer. | Pending |
| T68 | Select a named, custom, and random question. Compare Run It Back and New Challenge. | The chosen or custom text is displayed safely. Replay keeps the question and New Challenge draws a different catalog question. | Pending |
| T69 | Request 15 filtered picks and try Controversial Rankings, Hidden Gems, and Drake or Kendrick Lamar discography albums. | Each draw respects the selected filters, avoids duplicate picks, and explains shortages. | Pending |
| T70 | Finish a game, inspect the awards, use Copy Ranking, and reload the Ranking Gallery. | Awards reflect decisions or metadata. Copy includes rankings and awards. The saved entry survives reload on the same device. | Pending |
| T71 | Try a video-backed pick with game sounds toggled, then try a missing artwork source and reduced motion. | The listening panel and lock controls work, audio effects follow their setting, and the record fallback remains legible. | Pending |

Local API and turn-state checks passed for all six variants, strict filters, 15 picks, validated prompts, the reserve, and all five power-up rules. Chrome checks passed at 1440, 390, and 320 pixels for Classic reveals, the Chaos handoff, different-pool comparisons, timer expiry and cleanup, and saving across reloads. A 320-pixel browser also completed 15 picks, copied the ranking, started a different challenge, and earned the discography award. Album Rankings, Head-to-Head, Aux Battle, and listener profile regressions passed. Video and artwork requests were stubbed during local browser checks. Deployed cases remain pending.

## Blind Rankings listening verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T72 | Reveal an artist with several songs. Use Another Song, then select a specific track from Browse Discography. | The suggested title and link change while the revealed artist and available ranks stay the same. | Pending |
| T73 | In a shared artist game, cycle away from the first suggestion as player one. Reveal the same artist as player two. | Both receive the same starting song. Each player can cycle separately. Suggestions remain hidden before Reveal. | Pending |
| T74 | Replay an artist game with a narrow pool and compare initial suggestions for returning artists. | A returning artist gets a fresh verified clip when one exists. A single verified clip stays playable on replay, with search-only alternatives available through Another Song. | Pending |
| T75 | Reveal DAMN. or another album with several linked tracks. Cycle and select Listen to Full Album. | All suggestions belong to that album. The full album search opens separately and the ranking remains in progress. | Pending |
| T76 | Reveal a ranked song with and without a verified video. | Both options use the exact song and artist. A verified video uses its watch URL, and the fallback searches YouTube in a separate tab. | Pending |
| T77 | Play Chaos and Against the Clock with listening controls. | Changing the suggested song leaves the current pick, power-up counters, and countdown intact. | Pending |
| T78 | Reveal a video-backed pick in Against the Clock. | The video appears inline and requests autoplay when visible while the timer runs. Rank buttons stay available and advancing removes the old player. | Pending |
| T79 | Reveal a video-backed artist, open Browse Discography, choose a track, then collapse and reopen the listening panel. | The artist, video, song title, and rank board share one screen. Selecting a different track keeps the same ranking pick. Closing stops playback. | Pending |

Local API checks passed for supplemental track IDs, artist and album relationships, context scoring, repeat avoidance, and exclusion of listening payloads from other modes. Chrome checks passed at 1440, 390, and 320 pixels for artist and album cycling, exact song links, shared-device handoffs, and recap of previously suggested tracks. The existing Blind Rankings variant and power-up checks also passed. YouTube and artwork requests were stubbed locally. Live playback and deployed checks remain pending.

Local Chrome checks also passed at those widths for the inline player, close and reopen controls, track browsing, and timed rank placement.

## Ranking Regret manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T80 | Finish a Blind Rankings turn and choose Keep My Ranking. Repeat in Chaos after selecting Finish ranking. | The original is saved and the ideal review is skipped. Each completed game creates one entry. | Pending |
| T81 | Fix a five-pick ranking. Swap adjacent picks with the arrows, then drag the original first pick to the bottom. | The locked list stays in its original order. Movement indicators, changed positions, highlights, and the percentage update. A single adjacent swap scores 17%. | Pending |
| T82 | Save the original order as the ideal, then reverse a full ranking in a separate game. | The unchanged order gets 0% and No Regrets. The reverse order gets 100% and Generational Fumble. | Pending |
| T83 | Finish a shared-device game. Have both players save different ideal orders, then compare the results. | Each player edits their own ranking. Highest and lowest regret show the correct nicknames. Taste compatibility still compares the original orders. | Pending |
| T84 | Open Share My Ranking and use Copy Ranking, Share Ideal, and Share Both. Reload and open the saved game in Ranking Gallery. | Each copy includes the selected version. Both orders appear in the same saved game and the profile counts one original ranking per player. | Pending |
| T85 | Review a long Song or Album ranking at phone width and enable reduced motion. | Up/down buttons remain accessible, the lists fit the screen, and motion is reduced. | Pending |

Local scoring checks passed for 2, 3, 5, 7, 10, and 15 picks, all title boundaries, adjacent swaps, reversed orders, and invalid permutations. Chrome checks passed at 1440, 390, and 320 pixels for drag-and-drop, arrow controls, player handoffs, score comparisons, sharing, storage after reload, and one profile entry per original ranking. Head-to-Head, Album Rankings, and Aux Battle regression checks passed at the same widths. Deployed cases remain pending.

## Blind Rankings presentation manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T86 | Save an ideal ranking with a high regret score. Let the reveal complete, then try Skip Animations in another game. | The gauge counts up, the title and actual spotlights appear, and Skip shows the finished result immediately. | Pending |
| T87 | Keep the same first-place pick while changing lower ranks. Compare both orders at laptop and phone widths. | The first pick receives Undisputed #1. A pick with several spotlight roles has one card. Movement, unchanged indicators, and ranks fit both widths. | Pending |
| T88 | Complete Discography Mode, then open Share My Ranking and download the image. Repeat with artwork blocked. | The 1080 × 1920 PNG includes the player, challenge, rankings, regret result, and earned achievement. The generated record artwork is present in both downloads. | Pending |
| T89 | Enable reduced motion and switch between two players with different regret scores. | Each recap shows its actual theme and score immediately, and the comparison still uses the original rankings. | Pending |

Chrome checks passed at 1440, 390, and 320 pixels for the gauge, skipping animations, reduced motion, distinct spotlights, earned achievements, side-by-side rankings, replay, and the 1080 × 1920 PNG download with artwork requests blocked. The original and ideal orders retained their existing saved structure. Head-to-Head, Album Rankings, and Aux Battle regression checks passed. Deployed manual cases remain pending.

## Blind Rankings awards stage manual verification

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T90 | Complete a Blind Rankings turn. Inspect the regret choices and stage at laptop and phone widths, then choose Keep My Ranking. | The homepage slogan and dashboard sections are hidden. Fix My Ranking stands out. The final stage crowns the first-place pick and uses a variation-specific headline. | Pending |
| T91 | Save an ideal ranking where the top pick was also the biggest promotion. | One winner spotlight shows both roles. The other highlights remain distinct, the first three ranks use gold, silver, and bronze, and the regret gauge is visible. | Pending |
| T92 | Open the results with artwork blocked, then download an image. Use Run It Back or Return Home. | The stage uses a record-art fallback. Download still succeeds. Leaving results restores the normal dashboard view. | Pending |
| T93 | Finish Discography Mode and look at the earned award with motion enabled and reduced. | The achievement uses a trophy design. Entrance effects respect reduced motion, and all action buttons remain usable. | Pending |

Local Chrome checks passed at 1440, 390, and 320 pixels for the immersive stage, winner spotlight, player switching, regret gauge and comparison, reduced motion, image fallback, clipboard, and PNG export. The 320-pixel check also covered keeping the original ranking and returning to the Profile section. Local Head-to-Head and Album Rankings regression checks passed. Live artwork rendering and deployed manual cases remain pending.

## Blind Rankings flagship pass

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T94 | Try party and storytelling artist questions, heartbreak and late-night song questions, and production album rankings. Play each twice with the same broad filters. | The draws favor matching catalog traits, include varied artists, and avoid immediate repeats when fresh choices are available. Any strict filters still apply. | Pending |
| T95 | Finish a birthday or party ranking with motion enabled. Let the reveal finish, then repeat and choose Skip Animations. Try reduced motion. | The recap uses the selected challenge and actual winner. The gold spotlight, ranked rows, new trophies, and reaction appear within five seconds, or immediately with skip or reduced motion. | Pending |
| T96 | Keep a ranking, reopen Ranking Regret, edit and save it, and repeat for another player. Refresh the page. | The gallery retains one game with each original and ideal order. The selected player remains selected after editing. The regret score and movement indicators match the edits. | Pending |
| T97 | Finish discography games twice using the same nickname. Open the trophy’s unlock explanation. | The Loyal Fan shows a new unlock once and is previously earned in the next game. The explanation matches the action that earned it. | Pending |
| T98 | Preview and download Story and Square formats from a completed game, then repeat with image requests blocked. | PNG files are 1080 × 1920 and 1080 × 1080. Both contain the player, challenge, mode, numbered picks, earned trophies, site URL, and regret score when available. Blocked images use record artwork. | Pending |
| T99 | On a phone and laptop, reveal an artist with a verified clip, change the suggestion, close and reopen the player, then rank the pick. Try a track that has only a search link. | The prior video stops on switching or leaving. The current clip attempts autoplay. Rank slots remain available, and the external link works as an alternative. | Pending |
| T100 | Toggle sound effects during play and use Run It Back and New Challenge after completion. Send malformed and oversized requests to the generate endpoint. | Sound changes independently of YouTube. Replay keeps the question, New Challenge selects another, and invalid requests return a clear error. | Pending |

Local Express and Chrome verification covered all six variants at the API level, Chaos power-up rules, Classic and Chaos play, timed placement, and saved gallery refresh. At 1440, 390, and 320 pixels, the browser checks covered shared-device results, regret editing and re-entry, trophy history, Story and Square downloads with artwork blocked, and inline listening controls with a YouTube test fixture. A 15-pick phone run exercised New Challenge. Sampled draws improved metadata relevance over an untagged control for party, storytelling, features, heartbreak, late-night drives, production, and album recognition. Empty, malformed, oversized, and unsupported requests returned the expected validation errors. A live YouTube iframe loaded locally, but playback did not reach a confirmed playing state in headless Chrome. Deployed manual cases remain pending.

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T101 | Complete a five-pick ranking. Save the ideal order 3, 4, 1, 2, 5 relative to the original. | The two promotions and two demotions all receive tied spotlights. The new champion can share a spotlight title without a duplicate card. The reaction reflects both groups and the score is 67%. | Pending |
| T102 | Earn a trophy, then earn it again with the same nickname. Repeat with reduced motion. | The new trophy glows and animates with motion enabled. The previously earned trophy has subdued styling. Reduced motion disables the unlock animation. | Pending |

Local Chrome checks passed at 1440, 390, and 320 pixels for tied promotions and demotions, the unchanged 67% calculation, winner and timer reactions, trophy glow and reduced motion, saved rankings, and replay. Deployed manual checks remain pending.

## Blind Rankings in-player song cycling

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T103 | Reveal Drake, Rylo Rodriguez, or NoCap. Press Another Song several times, then continue until the list wraps. | The same player changes videos and updates the title and thumbnail. Every eligible clip appears once per cycle. Existing ranks and Chaos power-ups stay available. | Pending |
| T104 | Try an artist or album with limited video coverage. If a clip is blocked, wait for the next one or exhaust the pool. Collapse the panel, advance, or return home. | The player skips blocked clips, offers a YouTube link only after eligible clips run out, and stops playback when the panel closes or the round ends. | Pending |

Local Chrome checks at 1440, 390, and 320 pixels used the YouTube player event fixture with Drake, Rylo Rodriguez, and NoCap. Full cycles, one iframe, thumbnail updates, blocked-clip retries, fallback, rank preservation, and Chaos power availability passed. Public YouTube embed metadata and catalog associations were checked for all 244 added references. Live local Drake embeds returned YouTube error 150 and successfully exhausted the pool before showing the fallback. Confirm normal playback and inline rotation on the deployed site.

## Expanded catalog and multi-genre setup

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T105 | Select Jazz, add Rock, remove Jazz, then use Select All and Clear All on a phone. | Count and subgenre choices follow the chips. A valid setup starts play, and an empty setup displays an error before sending a request. | Pending |
| T106 | Pick two genres and reload. Reveal an artist, exit the game, reload again, and start a new draw. | The selected chips persist. The artist history carries over and the new draw favors eligible artists the device has not encountered recently. | Pending |
| T107 | Start a mixed-genre game with a crossover artist eligible in both genres. View a ranking saved before the migration. | Each artist appears at most once. Existing saved rankings still appear in the gallery. | Pending |
| T108 | Try Another Song with T-Vice, Tekno, or Fireboy DML, then reveal an artist without linked videos. | Linked clips cycle in one player when embedding is allowed. Picks without a linked clip show a song-specific YouTube search. | Pending |

### Local simulation results

`npm run check:catalog` runs 100 seeded seven-artist Blind Rankings draws per genre. The sample uses All Time, Balanced mix, and a catalog challenge suited to each genre. Eligible counts include explicit crossover tags. Video columns count eligible artists with at least one or at least five linked videos. A challenge match means catalog metadata supplied positive relevance evidence.

| Genre | Primary | Eligible | Unique seen | Challenge matches / 700 | Artists with ≥1 / ≥5 videos | Popularity counts |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Hip-Hop/Rap | 350 | 351 | 162 | 448 | 38 / 31 | 217 / 244 / 62 / 58 / 119 |
| R&B | 200 | 205 | 189 | 700 | 10 / 9 | 240 / 228 / 0 / 0 / 232 |
| Pop | 175 | 190 | 102 | 700 | 6 / 3 | 231 / 242 / 0 / 68 / 159 |
| Afrobeats | 100 | 100 | 95 | 700 | 8 / 6 | 151 / 154 / 157 / 86 / 152 |
| Dancehall | 75 | 81 | 77 | 700 | 4 / 3 | 174 / 183 / 174 / 0 / 169 |
| Reggae | 75 | 82 | 74 | 700 | 2 / 1 | 156 / 178 / 184 / 0 / 182 |
| Haitian Kompa | 60 | 60 | 60 | 700 | 4 / 2 | 192 / 0 / 259 / 0 / 249 |
| Latin | 150 | 150 | 70 | 700 | 4 / 2 | 258 / 249 / 193 / 0 / 0 |
| Gospel | 100 | 103 | 102 | 700 | 3 / 3 | 173 / 185 / 175 / 0 / 167 |
| Rock | 150 | 157 | 144 | 358 | 3 / 1 | 415 / 140 / 17 / 18 / 110 |
| Jazz | 75 | 78 | 73 | 700 | 4 / 2 | 231 / 241 / 0 / 0 / 228 |

Popularity counts are Very mainstream, Low-key mainstream, Regional, Emerging, and Underrated, in that order. All 1,100 draws filled seven slots with zero within-game duplicates, out-of-genre selections, or repeats in consecutive games with the 32-artist history enabled. Rock vocals and hip-hop storytelling had thinner relevant metadata, and narrower filters can shorten a draw. Per-genre video counts include crossover artists and reflect the catalog expansion snapshot. See [PLAYBACK.md](PLAYBACK.md) for current coverage by primary genre.

Local Chrome checks at 1440, 390, and 320 pixels covered all picker states, the subgenre list, preference and artist history persistence, and legacy gallery entries. Local Express checks covered legacy requests, invalid genre input, and the shared Head-to-Head, Album Rankings, and Aux Battle routes. YouTube embed metadata was checked for the added links. Deployed manual playback and picker checks remain pending.

The Another Song regression also passed at all three widths with Drake, Rylo Rodriguez, and NoCap using the player event fixture. Existing artist, song, and album IDs were checked against the previous catalog and all were preserved.

## Playback coverage priorities

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T109 | In Blind Rankings, reveal a recently covered artist with one linked clip, then reveal an artist listed without a link in the coverage report. | The first pick offers the embedded player and the second offers a song-specific YouTube search. | Pending |
| T110 | Play several clips using Another Song for a high-priority artist with multiple videos. Move on to the next pick. | The clip sequence stays in one player and leaves ranking progress intact. Playback stops when the pick changes. | Pending |

The playback report uses distinct artist/video pairs from the catalog. Public YouTube embed metadata was checked for newly linked uploads. The local Chrome regression used a player fixture and passed for Drake, Rylo Rodriguez, and NoCap at 1440, 390, and 320 pixels, including blocked-video retries, rank preservation, and fallback. Deployed playback remains pending.

The final audit checked 1,287 new links against cached public YouTube embed responses and confirmed all previously linked artist videos remain in the catalog. Preview-only generation returned video-backed picks across six sampled genres. The 1,100 catalog simulations passed after the update.

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T111 | Reveal a pick whose linked clips are rejected by YouTube. Let the retries finish, then select Retry Preview. | The preview area stays the same size and shows an explanation and a YouTube link. Retrying uses one player and leaves the ranking intact. | Pending |

Local Chrome fixture checks passed at 1440, 390, and 320 pixels for the stable fallback area, retrying with one player, and preserving locked ranks and Chaos power availability.

## Head-to-Head championship upgrade

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T112 | Complete King of the Hill with 20 matchups. Change winners several times. | The arena tracks each matchup, the crown follows the winner, and the history has 20 outcomes. | Pending |
| T113 | Start Civil War with Songs, then Albums, and choose a discography artist. | Both competitors are releases by the selected artist. Short eligible pools are explained. | Pending |
| T114 | In Quick Fire, let several countdowns expire and select Skip Matchup. | Expired choices are disabled. Skips add no wins or preferences. | Pending |
| T115 | Play Cross-Genre Clash with two players and choose different winners. | Matchups use different assigned genres. Player decisions are private until both turns finish. Agreement uses pairs both players decided. | Pending |
| T116 | Complete Heavyweight Battles with a custom prompt. Try unsupported and empty options. | The prompt appears in the arena. Invalid settings are rejected with a visible error. | Pending |
| T117 | Use Listen and Another Song for two contenders, then advance the matchup. | Only one player is present, and playback stops when the matchup advances. | Pending |
| T118 | Earn a trophy, download both formats, and reopen the gallery after refreshing. | Trophies distinguish first unlocks. The images include the complete path, and one game is saved. | Pending |

The cases above are pending deployed manual verification.

Local Express and Chrome checks passed at 1440, 390, and 320 pixels for all five variation entry points, the shared-device handoff and agreement, Quick Fire skips, saved profiles and gallery after reload, both PNG dimensions, and preview teardown. A separate phone check exercised Another Song and switching competitors with a YouTube event fixture. The championship script covered a 20-matchup draw, invalid inputs, both Cross-Genre Clash winner paths, streaks, upsets, all eight trophy rules, and agreement eligibility. All 1,100 catalog simulations and the existing Blind Rankings listening and Chaos fixture checks passed. Real YouTube audio and remote poster artwork on the deployed site remain unverified.

## Head-to-Head refinement

| ID | Manual steps | Expected result | Status |
| --- | --- | --- | --- |
| T119 | Finish a championship with several decided matches and a popularity-tier upset. | The champion banner remains. The recap shows stat cards, visual eliminations, a timeline and the actual biggest upset. | Pending |
| T120 | Reach each belt threshold, then finish the last matchup with motion enabled and reduced. | The belt reflects actual consecutive wins. The Final Boss stays eligible under the selected filters, and entrance effects can be skipped. | Pending |
| T121 | Reflect on an eliminated contender, listen, and complete the Revenge Round. Refresh after finishing. | The rematch is recorded separately. The original champion and total championship count stay intact, and trophies are only newly earned once. | Pending |
| T122 | Spend time listening and switch to another tab during a matchup, then make a choice. Skip a Quick Fire matchup. | Only active decision time with the listening panel closed counts. Skips are excluded from Toughest Decision and preference stats. | Pending |
| T123 | Load a device history with at least three decided encounters between the same pair. Reveal that pair again for two saved players with different histories. | Only the player whose history qualifies sees a personal rivalry with the correct record, latest winner, streak and challenge. | Pending |
| T124 | Filter the Hall of Fame, open a legacy record and a new record with a rematch, and download their posters on mobile. | Filters work; original results reopen; older missing details are marked or omitted; images export in the supported formats. | Pending |

Local Chrome checks at 1440, 390, and 320 pixels passed for established rivalry entrances, belt rendering, hidden-tab and listening exclusions, postgame reflection, Revenge Round playback and awards, unchanged original champions, Hall of Fame filters, archive reopening after refresh, and square export with artwork blocked. A separate normal-motion run verified Skip Animations. The five-variation, multiplayer, Quick Fire and sharing regressions, all 1,100 catalog simulations, and Blind Rankings listening and Chaos fixture checks passed. The automated championship checks also cover all belt thresholds, per-player rivalry isolation, focused-time accumulation, eligibility, and decision-based awards. Live Vercel playback and printing with remote artwork remain unverified.

## Music Draft manual verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| MD01 | Start Quick Draft. Draft an artist and wait for the CPU to pick. | Artist leaves the board immediately. Snake order reverses, rosters update, and the draft room shows the recent pick. | Pending |
| MD02 | Set up two humans and one CPU with named labels and manual positions. Watchlist an artist with one player and draft them with another. | The draft follows the manual order and identifies the watchlist steal when it happens. | Pending |
| MD03 | Compare Ultimate Trap Roster and R&B Superteam. Start a Custom Draft Challenge with duplicate priorities. Then select an incompatible genre and challenge. | The board changes across challenges. Invalid custom priorities and insufficient pools produce actionable errors. | Pending |
| MD04 | Start with a 15-second timer. Watch an artist preview, switch with Another Song where offered, and let the timer expire. | Available clips switch within one player. The timer auto-picks once and the preview stops when the room moves on. | Pending |
| MD05 | Save midway through the draft, reload, and resume. Repeat during the showdown. | Pick history, rosters, watchlists, and completed showdown categories persist. | Pending |
| MD06 | Finish a showdown against CPU opponents. Try to reuse the same artist beyond the displayed limit. | The artist becomes ineligible. Opposing picks stay hidden until the reveal. Final standings and rosters match the completed categories. | Pending |
| MD07 | Play with three human labels in voting mode. Check each ballot and compare vote totals. | Ballots exclude the voter’s label. Each voted category counts three ballots and displays ties when applicable. | Pending |
| MD08 | Play on a phone with reduced motion enabled. Choose Rematch from results. | Screens fit the viewport and controls stay usable. Rematch retains the lineup and refreshes the board where the eligible pool allows it. | Pending |

### Music Draft local verification

- The Express API checks covered all 12 challenges and 11 genres, genre balance and recency, all roster sizes with six participants, score parity, representative limits, voting, and rejection of malformed, oversized, insufficient, duplicate, and unsupported input.
- Local Chrome playthroughs completed a solo draft and showdown at 1440, 390, and 320 pixels, resumed saved progress, and drew a fresh rematch. A separate three-human game completed manual-order drafting and all seven voting rounds with no self-votes.
- Local Chrome with mocked YouTube frames switched between three distinct clips in one iframe, removed it on timer expiry, and opened the existing game setup controls. Live YouTube playback and the deployed steps remain pending.
- The existing catalog and championship checks passed.

## Music Draft front-office verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| MDF01 | Compare Michael Jackson, Miley Cyrus, and NBA YoungBoy in Career rating search. | Hitmaking is 99 for Michael Jackson and 91 for Miley Cyrus. NBA YoungBoy has 94 versatility. Defaults stay stable. | Pending |
| MDF02 | Open an artist in two challenges and inspect draft intelligence. | Career attributes stay consistent, while challenge fit and draft value reflect the objective and available board. CPU projections are labeled estimates. | Pending |
| MDF03 | Draft at least two artists, then inspect the roster and shortlist. | Label identity, strengths, weaknesses, remaining archetypes, and ratings reflect the available artists and actual roster. | Pending |
| MDF04 | Sign one free agent and attempt another replacement for the same label. | The first signing updates the roster and transaction wire. A second replacement is unavailable. | Pending |
| MDF05 | Propose a player-to-player trade, save at handoff, reload, resume, and accept. | Both artist cards and projected impact are visible. The trade swaps the artists between current rosters. | Pending |
| MDF06 | Offer a CPU a deal that weakens its roster, then start another draft and look for CPU offers. | The CPU can decline weak offers. When it proposes a mutual improvement for a human, the player can accept or skip. | Pending |
| MDF07 | Enter an override, start a Prime or Current draft, and play through the showdown. Reset the override for the next game. | The first draft freezes the custom values. Curated variants and career fallbacks are labeled. The next draft uses defaults after reset. | Pending |
| MDF08 | Finish a showdown after making a trade or signing. | Only final roster members can represent the label. Challenge Fit awards two standings points in simulated scoring. | Pending |

### Music Draft front-office local verification

- Automated Express checks audited stable core ratings for all 1,510 catalog artists, verified curated coverage across 11 genres, and checked example calibration, popularity independence for technical ratings, challenge fit, custom input validation, and legacy scoring.
- Six-label simulations exercised every roster size. Endpoint checks covered accepted free-agent and trade replay, duplicate and invalid actions, valid final roster representatives, and browser/server scoring parity.
- Local Chrome completed solo drafts with free-agent replacements, resume, rematch, and the showdown at 1440, 390, and 320 pixels. A three-human game exercised the custom rating editor, a confirmed trade after saving and reloading at the handoff, and all seven voting rounds. A mobile test used mocked YouTube frames for Another Song and timer cleanup. Deployed and live playback checks remain pending.

## Music Draft broadcast and expanded ratings

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| MDB01 | Look up The Weeknd, Rihanna, Chief Keef, MF DOOM, and DJ Khaled from the draft setup. | Career profiles show independent strengths. The Weeknd and Rihanna have 99 Hitmaking, Chief Keef has 98 Cultural Impact, and MF DOOM has 99 Lyricism. | Pending |
| MDB02 | Draft at laptop and phone widths. Inspect artists, add one to a watchlist, and follow the ticker. | Cards show tier, artwork or initials, specialty, challenge fit, and availability. The board clearly shows the current label and latest pick. | Pending |
| MDB03 | Change a label’s accent and toggle draft sounds. Finish a trade and sign a free agent in separate drafts. | Label colors persist. Optional cues play without replacing YouTube audio. The executive screen shows the relevant artists and tradeoffs. | Pending |
| MDB04 | Complete a simulated showdown. Review the results after a win and after a loss. | The reveal updates the scoreboard, and the postgame screen leads with the result. Honors and defeat advice reflect actual category outcomes. | Pending |
| MDB05 | Preview square and vertical championship graphics with artist images blocked. Save a PNG and copy the result. | Both formats render with initials when artwork cannot load. The PNG downloads, and a text recap can be copied or selected. | Pending |

### Local verification

- Express checks covered the expanded rating set, cross-challenge stability, separate popularity and technical inputs, CPU trap recognition, legacy draft compatibility, and existing transaction and scoring validation.
- Local Chrome completed draft, roster management, showdown, rematch, and results at 1440, 390, and 320 pixels with no page overflow on the results screen. Graphic previews rendered at 1080×1080 and 1080×1920 with art requests blocked. A vertical PNG download passed.
- Shared-device voting and trade resume passed. Another Song and playback cleanup passed with mocked YouTube frames. Deployed checks and live playback remain pending.

## Dream Album manual verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DA01 | Start an Independent heartbreak project and use a sub-$500,000 roster. Try an unaffordable investment. | Legal expenses update the remaining budget. An unaffordable edit is rejected. | Pending |
| DA02 | Filter the artist market to Haitian Kompa or Afrobeats. Inspect a matching lead and audition catalog songs. | Matching results show cost and strengths. Playback uses existing verified clips or search fallbacks. | Pending |
| DA03 | Generate a 12-track project, rename two tracks, drag one, and move another with the keyboard-accessible controls. | Track titles and positions update. The selected singles follow the corresponding tracks. | Pending |
| DA04 | Compare a Heartbreak listening session with Club and party crowds, then change the campaign. | Feedback names tracks from the current album, and promotion behaves differently across audiences. | Pending |
| DA05 | Hire two producers and toggle the optional studio package. | The package reduces producer cost and lowers creativity slightly on out-of-direction tracks. | Pending |
| DA06 | Complete a solo release with CPU executives, then inspect competing albums and awards. | The simulated projects follow the same budget and show categories, receptions, and standings. | Pending |
| DA07 | Play with three human executives and enable voting. | Each ballot excludes its own project, and everyone can inspect the competing tracklists. | Pending |
| DA08 | Save an active project on a phone, reload, finish the album, save it, and start a remix. | Active edits return after reload, graphics export, and the remix keeps the original saved release. | Pending |

### Local Dream Album verification

- The Express suite passed across all 11 genre filters, five album lengths, all 18 audience profiles, 14 configured briefs, and CPU fields of up to six executives. It checked campaign targeting, scoring separation, sequencing, seeded replay, vote validation, and malformed or oversized requests.
- Chrome completed solo studio playthroughs at 1440, 390, and 320 pixels. Checks covered budget rejection, editing and reordering, listening feedback, resume, releases, PNG export with remote images blocked, and remixing while preserving the original. A separate desktop check dragged a track and confirmed its lead-single assignment followed it.
- A three-human, 390-pixel run verified private handoffs, tracklist inspection, ballot restrictions, and tied standings. Music Draft and championship regression checks passed.
- Live YouTube and deployed manual verification are pending.

## Dream Album credits, tracklists, and deluxe verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DAE01 | Start Major Label at 15 tracks. Sign Drake and attempt to hire several elite producers and premium features. | Drake commits 42 of 100 credits. Remaining and reserved credits update, and unaffordable deals are rejected. | Pending |
| DAE02 | Switch between a solo EP and a 25-track double album with the same budget. Add, cut, and drag tracks. | Recording and mastering expenses change with track count. The budget stays fixed, and singles follow the moved tracks. | Pending |
| DAE03 | Assign a guest to two tracks on a single-song deal, then choose a three-song bundle. | The limit blocks the second assignment until the contract covers it. | Pending |
| DAE04 | Use bulk tracklist tools and designate four distinct singles. Split a 25-track project into two discs. | Edits update projections immediately. Both discs and singles appear in the release tracklist. | Pending |
| DAE05 | Finish a release with credits remaining. Start a deluxe and add 3–10 tracks. | Costs come from the same budget. Original tracks stay locked, the archive keeps the original scores, and the deluxe shows differences. | Pending |
| DAE06 | Finish a release with little budget left and try to open a deluxe. | The studio explains why the remaining credits cannot cover three bonus tracks. | Pending |

### Local verification

- Five scripted builds covered Independent solo, Established production-first, Major Label commercial, Superstar feature-heavy, and Sandbox long solo. The 49-credit production-first build reached a 92 peak track score and 61 reach. The 76-credit commercial build peaked at 83 on tracks and reached 95 commercially.
- Express checks passed for 11 genres, all budget tiers, flexible lengths, multi-single validation, producer and guest limits, oversized bodies, CPU budgets, and deluxe immutability.
- Chrome checks passed at 1440, 390, and 320 pixels for the budget, saving, adding and cutting tracks, listening feedback, and a four-track deluxe that preserved the original release. A 390-pixel playthrough also verified a 25-track double album, bulk moods, four singles, and a same-length CPU rival.
- Music Draft and championship regression checks passed. Deployed manual checks remain pending.

## Dream Album difficulty rebalance

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DAE07 | On Easy, build a 12- or 15-track Lil Poppa album with The Alchemist as executive producer, and NoCap, Saba, and Mick Jenkins on one track each. Spend five marketing and two campaign credits. | The plans cost 55/60 and 57/60 credits. Premium track upgrades and a video can stay at zero. | Pending |
| DAE08 | Compare the Easy Lil Poppa build with Drake at 12 and 15 tracks. | Drake with the house team costs 59 credits for 12 tracks and 61 for 15. The longer project requires a cut or a larger budget. | Pending |

The local Express suite verified all five budget caps, 12- and 15-track builds, discounted contracts, separate mandatory production charges, and the expanded Normal plan at 76/78 and 78/78 credits. The existing release, scoring, voting, and deluxe validation cases passed.

## Dream Album broadcast manual verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DAB01 | Sign a lead, feature, and producer. Attempt an unaffordable signing. | Each completed signing shows its cost and role. A rejected offer shows the existing budget error. | Pending |
| DAB02 | Add, remove, drag, and edit tracks. Compare the recording meter, budget, and track badges. | The tracklist keeps its existing controls, animates eligible changes, and updates progress and projections. | Pending |
| DAB03 | Change the rollout, select a different single, and drop the album. | The simulated hype board responds to project choices. Release Night shows the cover and credits before later statistics. | Pending |
| DAB04 | Advance to Day 1, save and reload, then advance through Day 7 and reveal the Showdown awards. | The saved broadcast resumes on Day 1. Each stage reveals the relevant commentary and figures. The ceremony ends with the winner and rationale. | Pending |
| DAB05 | Enable reduced motion or the in-game toggle. Use Reveal All in a shared-device session. | Animations stop. Reveal All keeps the ballot flow intact, and players still cannot vote for themselves. | Pending |
| DAB06 | Compare two albums from the retrospective. Expand the review, audience, tracklist, budget, and export controls. | Album-specific scores, credits, budget, and audience strategy are available and exports still work. | Pending |

### Local verification

- The existing Dream Album economy, scoring, voting, and deluxe API checks passed. Music Draft and championship regression suites passed.
- Chrome playthroughs at 1440, 390, and 320 pixels checked signing announcements, hype, release stages, skip controls, retrospective access, PNG export, and a deluxe release. The desktop run resumed on Day 1 after reload and advanced through category awards. The phone runs used reduced motion.
- A separate three-human 390-pixel run skipped the broadcast, inspected competing tracklists, completed voting without self-votes, and displayed tied standings. Live YouTube and deployed manual checks remain pending.

## Dream Album rival executive verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DAR01 | Start a CPU session, review the rival introductions, then progress through Talent, Tracklist, and Rollout. | Names and labels are introduced immediately. Lead signings, producers, guests, and rollout forecasts appear in stages. | Pending |
| DAR02 | Change the player project’s target audience, length, and campaign after meeting the rivals. | The existing rivals retain their original projects and their release matches the scouting report. | Pending |
| DAR03 | Advance through all five release days and reveal the awards. | Player and CPU albums receive stage-appropriate coverage, simulated debates, individual awards, and a prominent championship presentation. | Pending |
| DAR04 | Inspect the CPU winner and compare it with the player project. | Complete credits, tracklist, audience and production strategy, budget, reviews, and weighted scoring differences are visible. | Pending |

### Local verification

- The API compared published rival projects with setup scouting and verified that changing the player’s track count, audience, and marketing left all rival albums identical.
- Across 30 builds on five briefs with identical talent, tracks, and spending under both formulas, the previous range was 81–99 with 18 scores at 93+. Competitive scoring yielded 79–97 with 13 scores at 93+. The existing economy, voting, and deluxe API checks passed.
- Chrome playthroughs at 1440, 390, and 320 pixels verified rival introductions, staged scouting, release coverage, the champion panel, opponent inspection, and deluxe. The desktop run also advanced through all five days and revealed awards individually.

## Aux DNA manual verification

| ID | Manual steps | Expected result | Deployed status |
| --- | --- | --- | --- |
| DNA01 | Paste ranked artists including NBA YoungBoy, Beyoncé without accents, and an unlisted artist. Check catalog matches. | Verified aliases match, while the unknown remains available exactly as entered. | Pending |
| DNA02 | Upload a supported CSV or listening-history JSON. Inspect the preview and browser requests. | The file is processed locally. Only normalized picks and settings are sent on analysis. | Pending |
| DNA03 | Analyze a profile without play counts or dated tracks. Then analyze a profile with complete counts. | Unsupported metrics are explained and withheld. Complete counts enable concentration. | Pending |
| DNA04 | Finish or skip the reveal, then save, reload, edit, export, and delete a profile. | The profile is saved by ID, exports use the sanitized schema, and deletion updates the local library. | Pending |
| DNA05 | Save two or more profiles and compare the same pair in both orders. Run musical twin matching. | Scores are symmetrical and the selected profile is excluded from matches. Confidence and completeness are visible. | Pending |
| DNA06 | Preview and export a share graphic on a phone with reduced motion. | Square and vertical exports work and the text fallback remains available. | Pending |

### Local verification

- Express and parser fixtures covered alias matching, ambiguous track titles, unknown retention, frequency requirements, CSV and JSON normalization, oversized and malformed requests, deterministic analysis, score symmetry, and match ordering. The identical, partially overlapping, and distant fixtures scored 100, 40, and 5.
- Chrome playthroughs passed at 1440, 390, and 320 pixels. They covered paste, recognition, reveal and skip, local save, comparison, matching, reload, and navigation. The desktop run also checked file preview, editing, sanitized export and import, deletion, and both PNG layouts.
- Existing Music Draft and championship regression checks passed. These tests use catalog-based fixtures. Testing with voluntarily submitted listening histories and manual Vercel verification are pending.

## Aux DNA screenshot and history imports

| Case | Local result | Vercel result |
| --- | --- | --- |
| Import a dark phone recap and light desktop song list together, then add a byte-identical copy under another name | Passed in Chrome at 1440, 390, and 320 px using generated fixtures. Both lists appeared and the duplicate was skipped. | Pending manual verification |
| Paste an image in the screenshot panel | Passed using a synthetic clipboard event at 320 px. | Pending manual verification with a real phone clipboard |
| Paste tab-separated music with quoted headers | Passed in Chrome at all three widths. | Pending manual verification |
| Filter a dated history file to one month and exclude entries outside it | Passed in Chrome at all three widths. API/parser fixtures also cover duplicate events, no matching dates, and an Apple-style tabular export. | Pending manual verification with actual exports |
| Review catalog matches for artist aliases, song credits, ambiguous titles, OCR typo suggestions, and unknown picks | Passed API/parser fixtures. Chrome confirmed the OCR-derived California Love credit resolves to 2Pac. | Pending manual verification |
| Disable all external requests and inspect the review and analysis traffic | Passed in Chrome. OCR loaded its model from the local site. No POST occurred before the catalog check, and the checked requests contained normalized results without raw images, private fixture identifiers, or the real nickname. | Pending manual verification |
| Import an actual Replay, Wrapped, YouTube Music Recap, or Last.fm screenshot, with crop/rotation as needed | Pending manual verification with real platform screenshots | Pending manual verification |

## Standalone music import investigation

| Case | Local result | Vercel result |
| --- | --- | --- |
| Look up a public ListenBrainz profile with no credentials | Chrome previewed 75 live entries across artists, songs, and releases. Export passed the existing Aux DNA history parser. | Prototype kept separate. |
| Look up a native public ListenBrainz playlist with no credentials | Chrome previewed 50 live tracks. Export kept order and omitted play counts. | Prototype kept separate. |
| Read two pages of top recordings and two chunks of recent listens | Live API returned different top recordings at offsets 0 and 2. A timestamp cursor returned older listen events. | Prototype kept separate. |
| Attempt direct browser requests, then same-origin requests through the standalone server | Direct requests hit a gateway response without CORS headers. Requests from the server with the documented application User-Agent worked. | Vercel egress and production behavior unverified. |
| Convert an Apple Music playlist XML file | A synthetic plist fixture preserved playlist item order, passed the Aux DNA history parser, and made zero network requests. Real Mac exports still need a manual check. | Prototype kept separate. |
| Try an unsupported provider URL in the prototype | Chrome rejected the Spotify test URL and kept the download unavailable. | Prototype kept separate. |

## Aux DNA real screenshot OCR benchmark

| Case | Local result | Vercel result |
| --- | --- | --- |
| Compare the previous Tesseract pipeline, improved Tesseract, and PaddleOCR on the same four published Replay image crops | Completed in Chrome. See [the benchmark](AUX-DNA-OCR-BENCHMARK.md) for recognition, parsing, timing, and manual correction counts. Original images stayed outside the repository. | Pending manual verification |
| Drag a crop over one ranked chart in a published Replay screenshot and review its extracted names | Passed at 1440, 390, and 320 px in Chrome. | Pending manual testing on physical phones |
| Import two screenshots, handle a duplicate, and block external requests | Passed at all three Chrome widths. OCR completed with local assets, and only normalized fields appeared in catalog and analysis requests. | Pending manual verification |
| Parse split totals, per-track plays, two-line credits, displaced ranks, and suggest corrections for an OCR typo in an artist credit | Passed the Aux DNA test suite. The credit correction required confirmation. | Pending manual verification |

## Aux DNA multimodal vision investigation

| Check | Local result | Vercel result |
| --- | --- | --- |
| Run the shipped OCR on seven published Replay and Wrapped fixtures | Run completed. Correct numeric totals on both platforms. Full Wrapped artist card needed corrections. [Results](AUX-DNA-VISION-RESEARCH.md) | Research only |
| Compare the same seven fixtures using native macOS Vision and the current recap parser | Run completed. Recovered all five artists on the full Wrapped artist card, with four printed ranks. Other Replay fields were mixed. | Native research only |
| Probe the browser's on-device language model for image input | WebGPU adapter available in local Chrome. Chrome Prompt API reported image input unavailable. | Research only |
| Attempt local instruction-following model inference | llama.cpp executable ran and Transformers.js installed. Interrupted downloads and incomplete weights blocked Qwen, SmolVLM, and LiquidAI accuracy runs. No images were submitted to hosted inference. | Research only |

### Private desktop Replay follow-up

| Case | Local result | Vercel result |
| --- | --- | --- |
| Run the shipped browser screenshot reader on a private 20-row Replay artist chart | Full image produced 18 correct names, 8 correct associated ranks, and 13 correct associated minute values. Crop reproduced all 20 complete rows. Only aggregate metrics were retained in the repo. | Research only |
| Retry credential-free VLM delivery | Public model range probes worked, but no complete model reached local inference. No claim of VLM accuracy and no screenshot sent to hosted inference. | Research only |

### Automatic chart detection

| Case | Local result | Vercel result |
| --- | --- | --- |
| Import private desktop Replay artist and song screenshots in one batch without selecting a crop | Passed in Chrome at 1440 and 390 px with external requests blocked. 20/20 complete artist rows. 21/21 correct song ranks, credits and play counts, with two title corrections. | Pending manual verification |
| Import half-size and inverted-dark variants of the desktop artist screenshot | Both produced 20/20 complete rows in Chrome. | Pending native dark-mode and physical phone tests |
| Import published Replay and Wrapped mobile-style cards | Replay and Wrapped minutes read correctly. Dense and decorative chart results are recorded in the OCR benchmark. | Pending manual verification |

### Replay song recognition and mixed imports

| Case | Local result |
| --- | --- |
| Read the supplied desktop Replay song chart | 20/21 exact titles, all 21 ranks, credits and play counts. One accent correction. 5.47 s. |
| Import public artist, song, album and overlapping Replay cards together, including a renamed duplicate | Passed at 1440 and 390 px in Chrome. Exact duplicate was skipped, all categories reached analysis, and no raw OCR text was sent. Review still required for low-resolution album rows. |
| Preserve international punctuation and multiple credits, merge overlapping counts, and flag possible collaboration matches | API/parser fixtures passed. Exact overlapping counts use the larger value without summing. Catalog alternatives are suggestions. |

#### Production Chrome verification

The deployed `e2215b4` frontend imported a batch of published Replay artist, song, album and overlapping recap images at 1440 and 390 CSS pixels. The batch included a byte-identical screenshot under a different filename. The duplicate was skipped. The flow reached catalog review and generated the Aux DNA profile. Only normalized entries were sent from the browser. This was automated browser verification, with physical phones still pending.

For physical testing, open the production site in Safari on iPhone or Chrome on Android. In Aux DNA, choose **Import Screenshots**, select artist, song and album captures together, and tap **Read screenshots**. Add a duplicate and a second capture showing some of the same rows. Inspect ranks, credits, accents and visible minutes or plays across the tabs. Open **Original screenshot text** when correcting an entry. Run **Check catalog matches**, confirm any proposed changes, add a nickname, and tap **Reveal my Aux DNA**. Record device, browser, read time, mismatches and final result in the deployed test log.

A separate 390 px Chrome run used two distinct generated screenshots with three overlapping chart rows. The review contained seven unique artists, reported three duplicates merged, and kept the shared test row at its original 350 minutes. This verifies matching rows, with inconsistent OCR spellings still requiring review.

### Aux DNA profile capacity and evidence

| Case | Local result | Vercel result |
| --- | --- | --- |
| Import the private Replay song chart and follow the rank-eight entry through the profile | Passed in Chrome. The review and rendered profile retained the title, credit, printed rank and 36 plays without a direct catalog match. A modified copy with its play count obscured retained the title with the count blank. | Pending manual verification |
| Analyze 20-, 50-, 100-, and 200-song profiles plus a 400-row mixed profile | Passed API fixtures. All entries reach the profile. A 201-song profile is rejected. | Pending manual verification |
| Analyze songs-only profiles with international titles, absent catalog entries, collaborations, and overlapping rows | Passed API fixtures. Credited artists appear separately, original credits and track counts remain intact, duplicate counts are not added, and rating can use listening evidence without a direct match. | Pending manual verification |
| Use View All, search, sort, save, and reopen the screenshot editor for a 200-song profile | Passed at 390 px in Chrome. Ten songs are shown initially and the last row is searchable after expanding. The screenshot editor retained all 200 rows. | Pending physical-device verification |

### Aux DNA bulk screenshot import

The previous reader silently accepted only eight images and could drop a continuation page if its chart heading was offscreen. The fixture uses five generated Apple Music Replay-style screenshots with 100 unique songs and two overlapping rows. Only the first image includes the chart heading. Browser runs used local OCR and blocked external requests.

| Case | Selected / processed | Songs detected | Merged | Rejected | Retained / available in analyzed profile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Batch import at desktop width, including 25 exact copies | 30 / 5 | 102 | 2 | 0 | 100 / 100 |
| Extend a saved 21-song profile at 390 px | 4 / 4 | 81 | 2 | 0 | 100 / 100 |

Both runs displayed all 100 songs after expanding and paging through the list. Seven printed ranks remained unconfirmed (4–9 and 11). Their songs stayed in the profile for review. The separate private full-screen OCR regression returned 20 artist rows and 21 song rows. The 100-song fixture is generated. A genuine 100-song Apple Music Replay set, a physical phone, and the Vercel deployment are pending manual verification.

The local Aux DNA automated suite passed, including the 100-artist, 200-song, 100-album mixed payload and rejection above the song limit.

A standalone continuation screenshot initially failed without chart context. Changing the fallback to Songs and the layout to Apple Music Replay, then retrying only that file, recovered all 21 entries.

#### Original Apple Music Replay batch

Five private screenshots spanning ranks 1–99 produced 99 retained songs in both local Chrome and the production Vercel page. The pages returned 21, 22, 22, 22, and 12 rows, with no failed screenshots, merges, rejections, or missing ranks. Two entries were flagged for review. Local analysis, viewing all results, saving, and reopening kept all 99 songs. The production check stopped at import review with all non-GET requests blocked. The screenshots stayed on the device.

### Aux DNA scoring and presentation

The scoring audit found that the previous storytelling and melody numbers divided one set of positive editorial tags by all observed tags. That made an untagged trait look absent. Underground appreciation measured only tagged popularity tiers. International rotation counted regional labels and versatility counted genre plus mood labels; both could hit the cap without balanced listening. Loyalty duplicated the leading artist's concentration. Genre diversity used weighted evenness, while the overall score combined multiple versions of repeat listening and rewarded region count. Exact reproduction of the historical score requires the original confirmed payload.

| Local case | Observed result |
| --- | --- |
| Six original Replay screenshots, external requests blocked | 20 artists and 99 songs survived browser import, analysis, interactive genre selection, saving, and reopening. Two OCR rows remained flagged. |
| Storytelling and melody on that profile | 75 and 84, each with moderate confidence. Storytelling used 49 assessed song rows and melody used 51. |
| Other metrics on that profile | Underground 10, international rotation 50, subgenre versatility 75, artist loyalty 67, artist concentration 18, genre diversity 45, entertainment rating 87. Era metrics stayed unavailable. |
| Contrasting API profiles | Passed mainstream rap, melodic rap, underground hip-hop, R&B, Afrobeats/Kompa, rock, pop, and mixed-genre fixtures. Uncatalogued picks stayed visible and an unsupported storytelling metric was unavailable. |

Production and physical-phone presentation remain pending manual verification. The private screenshots and profile data were kept outside the repository.

### Aux DNA flagship stage 1

The local Aux DNA API suite passed the existing capacity and unknown-metadata checks, alongside profiles for mainstream rap, melodic rap, underground hip-hop, R&B, pop, rock, Haitian Kompa, Afrobeats, and mixed listening. The expanded assertions checked multiple award and identity signatures, complete award evidence, distinct analysis voices, and fingerprint versioning. Production and physical-device checks remain pending.

### Aux DNA flagship stage 2

At 390 px in local Chrome, a saved profile completed Replay Betrayal, Blind Rank Your Rotation, One Gotta Go, and Start, Bench, Cut. Ranks remained hidden during play. Four gameplay records were stored separately and the saved music rows stayed identical. The Node fixtures exercised every supported media type and checked perfect agreement, reversal, ties, unrelated recap periods, insufficient pools, and source-row immutability. The Music Draft API suite confirmed a rotation-restricted board and showdown and rejected unknown artist IDs. Physical-device and production checks remain pending.

### Aux DNA flagship stage 3

Local Chrome at 390 px with reduced motion and external traffic blocked imported the six original Replay screenshots, advanced through all ten reveal chapters, and rendered square (1080 × 1080) and portrait (1080 × 1920) previews. The exported share text excluded the profile nickname. The saved profile reopened with all 20 artists and 99 songs. Physical-device and production checks remain pending.

### Aux DNA flagship stage 4

The local API suite verified symmetric friend scoring, shared albums and subgenres, exclusion of absent comparison categories, and catalog-backed discovery picks outside the submitted artist list. Self comparison was 100, the partial fixture 40, and the distant fixture 10. At 390 px in local Chrome, two synthetic saved profiles went through period history, alternate discovery routes, sanitized JSON download, friend comparison, and a personalized face-off. The downloaded JSON used a generic nickname and omitted play and minute counts. Production and physical-device checks remain pending.

### Aux DNA social cards and roast

Local Chrome at 390 px verified the identity card, portrait preview, explicit nickname and listening-detail sharing, and a context-based roast with switchable intensity and visible receipts. Native sharing remains device-dependent and was not exercised.

### Aux DNA social rooms

Local Chrome at 390 px with reduced motion and external requests blocked opened three fictional sample profiles without uploading music. The browser completed a 15-question Replay quiz with answers revealed after each choice and confirmed the saved score. It completed Aux Court with a separate split jury, the three-profile award ceremony, and friend compatibility. This was viewport emulation. Physical-device and deployed checks remain pending.

The Node social fixture verified quiz evidence and recap boundaries, roast counts, exclusion of limited-evidence Court metrics, and shared group trophies for tied scores. The existing Aux DNA API suite also passed.

Production follow-up: The same 390 px Chrome smoke test passed on Vercel with the three fictional demo profiles. It covered the 15-question quiz and stored score, a split Aux Court jury, the group award ceremony, and friend compatibility. Native sharing and a physical phone remain unverified.

### Aux DNA presentation rehearsal

Local Chrome at 390 px and reduced motion processed all six original Replay images on-device, retaining 20 artists and 99 songs. Two recognition entries remained flagged, with no missing song ranks. The browser completed all six reveal chapters, answered an optional guess, opened song-level storytelling receipts, revealed the score, submitted a confession, completed Impossible Cut, and saved and reopened the profile. It previewed both share formats with the nickname omitted. A separate fixture downloaded and checked a 1080 × 1920 PNG, and repeated friend compatibility and the social demo. API, challenge, and social fixtures passed locally. Physical-phone, native sharing, production presentation, and human pacing remain unverified.

### Aux DNA evidence and artist recognition

The local API fixtures passed mainstream pop, melodic Southern rap, underground rap, R&B, Afrobeats, Haitian Kompa, mixed listening, and small and 200-song profiles. They checked coexisting mainstream and dedicated-fanbase scores, P-Square as an established genre star, and unknown entries excluded from underground evidence. The social fixtures also passed.

Local Chrome at 390 px reimported the six private Replay screenshots and retained 20 artists and 99 songs through reopening. Across 49 fingerprint evidence rows the analysis cited 32 distinct songs. The most-played song appeared in four evidence rows. Lil Poppa led Beyond the Charts at #2 with 2,775 minutes, and the roster also featured PARTYNEXTDOOR, NoCap, Rylo Rodriguez, and Lil Zay Osama. The evidence-weighted scores were 59 for mainstream familiarity, 23 for dedicated-fanbase appreciation, and 17 for scene and regional appreciation. Underground appreciation was unavailable with the curated evidence. The entertainment score remained 87. Physical-device and production verification remain pending.

### Aux DNA discoveries

The local discovery fixtures passed same-period arithmetic, play-count ratios, genre contrasts, sparse profiles, and unknown-artist safeguards. The existing Aux DNA API suite passed. In phone-width Chrome, six original Replay screenshots retained 20 artists and 99 songs through import and reopen. The browser answered an interactive discovery and opened the additional discoveries from the full profile. The replay generated six discoveries, including a genre estimate for the #3 song at 44 plays, a verified 97-to-46 play-count comparison, and a combined-minute comparison of 2,775 versus 2,764. Track hit/deep-cut comparisons are skipped without verified hit status. Physical-phone and deployment checks remain pending.

### Aux DNA artist surprise spotlights

Local API and artist spotlight fixtures passed. They covered a meaningful artist at rank 50, genre contrast, unknown recognition, separate recap periods, and the evidence requirement for deep-cut labels. Phone-width Chrome processed the six original Replay screenshots with external traffic blocked and revealed five different artists, including Lil Poppa, Lil Kee, and Yani Martelly. The original 20 artists and 99 tracks survived saving and reopening. Physical-phone and deployment checks remain pending.

### Aux DNA recognition audit

Local API fixtures verified all 1,510 catalog records against the Aux DNA recognition allowlist, the named tier calibrations, low-coverage suppression, and a Replay-style fixture featuring Lil Poppa at #2 and Lil Kee at #20. Artist spotlight and discovery regressions passed. Production verification is pending.

### Aux DNA recommendation fit

Local fixtures passed for melodic rap, R&B, Kompa, Afrobeats, underground rap, rock, and pop. They checked imported-artist exclusions, duplicate recommendations, previously heard cuts, and low-evidence suppression. The existing Aux DNA API suite passed. Phone-width Chrome processed the original six Replay images locally and returned Hunxho, Yungeen Ace, Drake’s “Fireworks,” Bryson Tiller, and Morray’s “Quicksand.” The benchmark returned Usher, Fridayy, and Jeezy in Alternate Universe. All 20 artists and 99 songs survived saving and reopening. Production and physical-phone checks remain pending.

### Aux DNA identity poster and editorial results

Local Chrome at 390 and 1440 px downloaded square 1080 × 1080 and portrait 1080 × 1920 PNGs. Each download matched the preview bytes. The phone-width fixture checked missing artwork and a long artist name. The desktop fixture checked a long signature song and verified cross-origin artwork pixels using a synthetic image. Nickname and detailed listening evidence required opt-in. Physical-phone, native sharing, and production verification remain pending.

### Aux DNA final results polish

Local Chrome at 390 and 1440 px checked that the taste rating circle stayed square and both text boxes cleared its inner edge. A fixture put a genre surprise in the spotlight, checked a rank-20 artist flag, and verified that technical evidence stayed collapsed. The square and portrait PNGs matched their previews byte for byte, including long names, missing artwork, and a synthetic cross-origin portrait. Physical phones and production remain unverified.

### Blind Rankings genre eligibility

Local generation tested every nonempty selection of the 11 supported genres for artists, songs, and albums, across all five Blind Rankings variants. Each of the 6,141 genre and content combinations produced at least 100 eligible selections. The matrix generated 214,935 artist, 214,932 song, and 214,914 album selections with zero genre leaks or in-game duplicates. Two album variant draws had no eligible entries and returned no results. Short draws stayed within their filters. Additional checks covered aliases, Roody Roodboy's artist and release classifications, discography restrictions, popularity balancing and recent-item avoidance. No deployed test result is recorded for this change.

Run `node scripts/check-blind-genres.js Artists`, then repeat with `Songs` and `Albums` for the full local matrix.

### Default Blind Rankings artist playback

Locally verified that the setup defaults to its playback-only artist pool. Generated 100 Chaos Mode games each for all 11 single genres, Hip-Hop/Rap plus R&B, and all genres. All 10,400 selections and reserves returned a linked first clip. This checks catalog eligibility and response data. Live YouTube playback and production were not tested.

### Blind Rankings rotation and playback

`node scripts/check-blind-rotation.js` tested every rotation chip and two multi-chip combinations across artists, songs, and albums with all four popularity choices. The run produced 1,790 nonempty draws and checked 9,990 selections and reserves for linked clips, genre eligibility, and in-game uniqueness. It also exercised 100 Urban / Street Rap games, saw 35 unique artists, and verified that an immediately previous draw did not repeat while alternatives existed. Jersey results included the curated New Jersey artists and excluded Bronx artists Sha EK and Sha Gz. The shared catalog and Head-to-Head checks passed.

Local HTTP returned 200 for a matching rotation, 400 for an invalid chip, and 422 for an empty playback pool. Local Chrome at 390 and 1440 pixels checked that the picker appeared only with Hip-Hop/Rap, accepted a Jersey selection, and fit without horizontal overflow. YouTube oEmbed returned embed metadata for 17 curated additions. Live playback and Vercel were not tested.

### Embedded preview recovery

Local Chrome with simulated YouTube events verified that a playback error retries the same clip from the beginning, an embed restriction advances to a linked alternative, stale errors from an earlier clip do not disqualify the current clip, and blocked autoplay leaves the player visible. When all clips failed, the player showed a fallback and Retry Preview restarted the list. The test verified one iframe at a time. Live YouTube playback and Vercel were not tested.

### Blind Rankings curated sessions and debrief

Local simulation completed 110 two-player games across all curated session and genre combinations. It verified identical reveal order, linked clips, valid locked placements, sparse commentary, disagreement detection, Ranking Regret, and saved-pool request validation. Local Chrome completed a two-player Jersey Stand Up session at phone width and a solo saved Aux DNA artist rotation at desktop width. The test exercised reveals, placements, editing an ideal order, private handoff, comparison, saving a defense, imported chart comparisons, and starting a new challenge. Chrome blocked external YouTube requests for the fixture. Live playback, production, and enjoyment ratings from human players were not tested.

### Head-to-Head session pools and debate recap

`node scripts/check-head-sessions.js` completed 110 shared-card simulations across the 11 curated genre and session combinations. It checked identical challenger order across different decisions, embedded clip coverage in the curated pool, debate evidence, personalized eligibility, custom questions, and Cross-Genre Clash validation. The existing Championship and Blind Rankings session checks passed. Local Chrome completed a two-player Jersey card at phone width and a solo saved-profile artist card at desktop width, including identical challenger order, mismatched votes, saved matchup defense, and imported rank comparison. The browser fixture blocked external YouTube requests. Live playback and production were not tested.

### Head-to-Head competition and championship recap

`node scripts/check-head-competition.js` completed 120 cards across six Head-to-Head formats using solo and shared-device sessions with up to six modeled players. It checked scene and popularity constraints, curated playback metadata, repeat prevention, fixed-card pairing symmetry, changing criteria, and result totals. Example live catalog pairs sampled locally were Tsu Surf vs. Albee Al in Jersey, Rylo Rodriguez vs. NoCap in Pain Music Only, and King Von vs. G Herbo in Chicago. Existing championship, curated-session, Blind Rankings session, and Blind Rankings rotation tests passed.

Local Chrome completed a three-player No Easy Answers Jersey game at phone width and a Quick Fire saved-rotation game at laptop width. It verified matching pairs and questions across all three players, private handoff, standings, split decisions, matchup defense persistence, Run It Back, and the personal chart recap. The fixture blocked external YouTube URLs. Live playback, production, and human enjoyment were not verified.
