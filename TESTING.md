# Testing Pass the Aux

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
| T09 | 1 | Inspect the history, profile, and gallery panels. | Examples are labeled and gallery copy explains future saved results. | | | Pending |
| T10 | 2 | POST an empty body and malformed JSON to /api/generate. | Both return 400 with a JSON error message. | | | Pending |
| T11 | 3 | Complete a blind ranking with valid settings. | The app displays the calculated ranking. | | | Pending |
| T12 | 4 | Complete a ranking and reload on the same device. | The ranking persists and listener statistics reflect completed selections. | | | Pending |
| T13 | 2 | GET /api/categories and check each options array. | Returns 200 with supported settings and no query needed. | | | Pending |
| T14 | 2 | POST the sample request from README.md. | Returns 200 with five unique Hip-Hop artists from both popularity groups. | | | Pending |
| T15 | 2 | Choose Aux Battle and set Mood to Heartbreak with all genres and eras. Preview the setup. | Song content is selected automatically and the preview shows heartbreak challenges. | | | Pending |
| T16 | 2 | POST the sample request with an extra field, an unsupported genre, or a string for players. | Each variation returns 400 with a JSON error. | | | Pending |
| T17 | 2 | POST a JSON document larger than 4096 bytes. | Returns 413 with a size limit message. | | | Pending |
| T18 | 2 | POST the sample request using text/plain. | Returns 415 with a content type message. | | | Pending |
| T19 | 2 | Start Blind Rankings for 2010s & 2020s Rock artists with Very mainstream popularity. | The API returns 422 and the setup panel suggests broader filters. | | | Pending |
| T20 | 2 | Start Blind Rankings for ten Jazz albums across all eras. | The game explains the shorter draw and shows four ranking spots. | | | Pending |
| T21 | 3 | Start a solo artist game, place the first pick at rank 3, and finish. | Only the current pick is presented, rank 3 stays locked, and the result lists all picks in assigned order. | | | Pending |
| T22 | 3 | Start a two-player album game. Record the reveal order and rank each turn differently. | Both players receive the same reveal order and the comparison preserves each ranking independently. | | | Pending |
| T23 | 3 | Start a Songs game with Pop and 2010s & 2020s. Advance until Levitating is shown and inspect the other pick. | Levitating offers a YouTube link and a song without a catalog video has no link. | | | Pending |
| T24 | 3 | Start with Rock, 80s & 90s, Very mainstream, and Artists, or disconnect the network before starting. | The setup displays a clear error and allows a retry. | | | Pending |
| T25 | 3 | After finishing, select Play Again, then finish the replay and select Return Home. | Replay fetches a new draw with the same settings. Return Home restores setup and clears the finished game. | | | Pending |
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
| T31 | Start Head-to-Head with Pop songs from the 2010s & 2020s. | The shorter draw gives a clear notice and the linked song offers a new-tab YouTube link. | Pending |
| T32 | Start Album Rankings with Different artists and choose Production. Move an album down, move it up, then submit. | Albums have distinct artists. The final numbered cards follow the submitted order and show Production. | Pending |
| T33 | Select one artist’s discography, choose Kendrick Lamar, and use two players. Rank in opposite orders and submit each turn. | Both turns start with the same distinct albums by Kendrick Lamar. The comparison shows both submitted orders. | Pending |
| T34 | Filter an artist’s discography to an era with no matching albums, then choose All Time and try again. | The setup shows the API error, then starts successfully with broader filters. | Pending |
| T35 | Enter nicknames for Blind Rankings and play on a phone. | Locked ranks and the reveal order work as before, and the handoff and numbered results use the nicknames. | Pending |

## Stage 4 local verification

Local API checks passed for all three Head-to-Head content types, unique selections, cross-artist and single-artist album draws, and malformed or unsupported artist filters.

Local Chrome checks passed at 1440, 390, and 320 pixels for two-player Head-to-Head, song links and short draws, solo cross-artist album ordering, shared-device discography rankings, and retrying after an empty draw. The existing Blind Rankings checks also passed at all three widths. Deployed manual checks remain pending.
