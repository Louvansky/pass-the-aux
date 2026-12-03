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
| T06 | 1 | Preview the default setup. | The setup panel displays sample selections from the server. | | | Pending |
| T07 | 1 | Change a field after previewing. | The previous preview clears. | | | Pending |
| T08 | 1 | Use Tab, arrow keys, and Enter to preview a setup. | Focus is visible and keyboard access works. | | | Pending |
| T09 | 1 | Inspect the history, profile, and gallery panels. | Examples are labeled and gallery copy explains future saved results. | | | Pending |
| T10 | 2 | POST an empty body and malformed JSON to /api/generate. | Both return 400 with a JSON error message. | | | Pending |
| T11 | 3 | Complete a blind ranking with valid settings. | The app displays the calculated ranking. | | | Pending |
| T12 | 4 | Complete a ranking and reload on the same device. | The ranking persists and listener statistics reflect completed selections. | | | Pending |
| T13 | 2 | GET /api/categories and check each options array. | Returns 200 with supported settings and no query needed. | | | Pending |
| T14 | 2 | POST the sample request from README.md. | Returns 200 with five unique Hip-Hop artists from both popularity groups. | | | Pending |
| T15 | 2 | Choose Aux Battle and Heartbreak with all genres and eras. Preview the setup. | Song content is selected automatically and the preview shows heartbreak challenges. | | | Pending |
| T16 | 2 | POST the sample request with an extra field, an unsupported genre, or a string for players. | Each variation returns 400 with a JSON error. | | | Pending |
| T17 | 2 | POST a JSON document larger than 4096 bytes. | Returns 413 with a size limit message. | | | Pending |
| T18 | 2 | POST the sample request using text/plain. | Returns 415 with a content type message. | | | Pending |
| T19 | 2 | Preview Rock artists from the 1990s. | The API returns 422 and the setup panel suggests broader filters. | | | Pending |
| T20 | 2 | Preview ten Jazz albums across all eras. | Returns available unique matches and shows a count below ten. | | | Pending |
