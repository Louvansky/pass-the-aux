# Aux DNA recognition audit

The old recognition logic turned shared game catalog labels into popularity classifications. Most artists tagged “Very mainstream” became Major Mainstream. Afrobeats, Haitian Kompa, dancehall, and reggae used a different fallback, turning the same label into Established Genre Star. Global Superstar was assigned explicitly. Name normalization selected the artist record. Popular collaborations supplied additional credits for the listener’s weighted mix without changing any artist’s tier. Music Draft and Dream Album ratings were outside the recognition path.

The revised classifier uses explicit Aux DNA records. Origin, scene, primary genres, global reach, genre recognition, regional recognition, fanbase, influence, commercial prominence, and confidence are separate fields. Unknown values stay empty. Genre and scene metadata can still support musical observations. The recognition tier is an editorial assessment, with the requested calibration used for the named examples.

## Entire catalog coverage

The audit checked the old and new classifier outcomes for all 1,510 catalog records. 40 catalog artists have an explicit classification and 1470 remain unclassified. The recognition file also supports 8 imported artist identities outside the catalog. This coverage check is computational. Individual source review was concentrated on selected artists across the requested scenes.

| Primary genre | Catalog | Previously classified | Now classified | Unclassified |
| --- | ---: | ---: | ---: | ---: |
| Hip-Hop/Rap | 350 | 350 | 23 | 327 |
| Rock | 150 | 150 | 0 | 150 |
| R&B | 200 | 200 | 6 | 194 |
| Afrobeats | 100 | 100 | 3 | 97 |
| Pop | 175 | 175 | 3 | 172 |
| Dancehall | 75 | 75 | 1 | 74 |
| Haitian Kompa | 60 | 60 | 3 | 57 |
| Reggae | 75 | 75 | 0 | 75 |
| Jazz | 75 | 75 | 0 | 75 |
| Latin | 150 | 150 | 1 | 149 |
| Gospel | 100 | 100 | 0 | 100 |

## Before and after

| Artist | Previous Aux DNA tier | Current Aux DNA tier | Basis |
| --- | --- | --- | --- |
| Drake | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Taylor Swift | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Beyoncé | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Bad Bunny | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| The Weeknd | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Rihanna | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Adele | Global Superstar | Global Superstar | Existing Aux DNA editorial classification |
| Future | Major Mainstream | Major Mainstream | Existing Aux DNA editorial classification |
| Lil Baby | Major Mainstream | Major Mainstream | Existing Aux DNA editorial classification |
| Lil Durk | Major Mainstream | Major Mainstream | Existing Aux DNA editorial classification |
| YoungBoy Never Broke Again | Major Mainstream | Major Mainstream | Existing Aux DNA editorial classification |
| P-Square | Established Genre Star | Established Genre Star | Long-running Afropop act with standing across the Afrobeats scene [Source](https://www.lemonde.fr/afrique/article/2024/07/19/entre-hip-hop-et-rythmes-yoruba-l-irresistible-succes-de-l-afrobeats_6252775_3212.html) |
| Carimi | Established Genre Star | Established Genre Star | Established Haitian compas band with scene and diaspora recognition [Source](https://apnews.com/article/b2c4b29eff99984598c96c35461c1edb) |
| Klass | Established Genre Star | Established Genre Star | Existing Aux DNA editorial classification [Source](https://hmimusic.com/klass-14-years-in-the-hmi-1-07-million-digital-followers-and-57-dated-concert-bookings-in-2026/) |
| T-Vice | Established Genre Star | Established Genre Star | Existing Aux DNA editorial classification [Source](https://hmimusic.com/t-vice-34-years-in-the-hmi-five-years-after-majestic-and-58-dated-concert-bookings-in-2026/) |
| Lil Poppa | Dedicated Fanbase | Dedicated Fanbase | Jacksonville melodic rap catalog with repeat solo releases [Source](https://www.allmusic.com/artist/mn0003822809) |
| NoCap | Dedicated Fanbase | Dedicated Fanbase | Recurring solo albums and a dedicated Southern melodic rap audience [Source](https://music.apple.com/us/artist/nocap/1237732480) |
| Rylo Rodriguez | Dedicated Fanbase | Dedicated Fanbase | Established following around his own Southern rap releases [Source](https://www.musicchartsarchive.com/albums/rylo-rodriguez/been-one) |
| Lil Zay Osama | Regional or Niche Recognition | Regional or Niche Recognition | Chicago pain-music and drill recognition [Source](https://www.allmusic.com/artist/lil-zay-osama-mn0003822073/biography) |
| Lil Kee | Regional or Niche Recognition | Regional or Niche Recognition | Specialized rap recognition through his own releases and label catalog [Source](https://www.allmusic.com/artist/lil-kee-mn0002802082) |
| billy woods | Underground or Independent Discovery | Underground or Independent Discovery | Existing Aux DNA editorial classification [Source](https://rhymesayers.com/blogs/news/backwoodz-studioz-is-now-available-through-rhymesayers) |
| Armand Hammer | Underground or Independent Discovery | Underground or Independent Discovery | Existing Aux DNA editorial classification [Source](https://rhymesayers.com/blogs/news/backwoodz-studioz-is-now-available-through-rhymesayers) |
| Michael Jackson | Major Mainstream | Global Superstar | Global pop career across multiple decades [Source](https://www.grammy.com/artists/michael-jackson/13202/) |
| Travis Scott | Major Mainstream | Major Mainstream | Sustained lead-artist album and singles chart presence |
| 21 Savage | Major Mainstream | Major Mainstream | Recurring national lead-artist releases and crossover singles |
| Gunna | Major Mainstream | Established Genre Star | Established melodic trap catalog and chart-leading projects [Source](https://www.allmusic.com/artist/mn0002117807) |
| G Herbo | Dedicated Fanbase | Established Genre Star | Prominent Chicago drill catalog with multiple top-ten albums [Source](https://www.allmusic.com/artist/g-herbo-mn0003507406) |
| A Boogie wit da Hoodie | Major Mainstream | Established Genre Star | Established melodic New York rap catalog and multiple charting projects |
| Polo G | Unknown or Insufficient Metadata | Established Genre Star | Established Chicago melodic drill artist with a crossover catalog [Source](https://pitchfork.com/features/article/2010s-drill-rap-songs/) |
| Chief Keef | Major Mainstream | Established Genre Star | Foundational influence in Chicago drill and an enduring solo catalog [Source](https://www.allmusic.com/artist/chief-keef-mn0002937107) |
| Hotboii | Emerging Artist | Dedicated Fanbase | Multiple projects established a following around his melodic Florida rap catalog [Source](https://www.allmusic.com/artist/mn0003934738) |
| OMB Peezy | Unknown or Insufficient Metadata | Regional or Niche Recognition | A catalog rooted in Southern and West Coast rap scenes [Source](https://www.allmusic.com/artist/omb-peezy-mn0003625975) |
| Babyface Ray | Dedicated Fanbase | Established Genre Star | Established Detroit rap catalog and sustained scene standing [Source](https://www.allmusic.com/artist/babyface-ray-mn0003404572/biography) |
| 42 Dugg | Dedicated Fanbase | Dedicated Fanbase | Detroit mixtape and solo catalog supports recognition beyond guest credits [Source](https://www.allmusic.com/artist/42-dugg-mn0003829631) |
| Burna Boy | Established Genre Star | Major Mainstream | Sustained Afrobeats crossover and stadium headlining in multiple markets [Source](https://www.grammy.com/artists/burna-boy/251682/) |
| Wizkid | Established Genre Star | Established Genre Star | Established Afrobeats catalog and international reach beyond one collaboration [Source](https://www.grammy.com/artists/wizkid/20080/) |
| Sean Paul | Established Genre Star | Major Mainstream | Dancehall crossover supported by multiple lead singles and albums [Source](https://www.fifa.com/en/articles/sean-paul) |
| Pooh Shiesty | Unknown or Insufficient Metadata | Dedicated Fanbase | Lead releases built a Memphis rap following [Source](https://www.allmusic.com/artist/pooh-shiesty-mn0003910323) |
| Moneybagg Yo | Dedicated Fanbase | Established Genre Star | Sustained Memphis rap catalog and crossover album success [Source](https://www.allmusic.com/artist/moneybagg-yo-mn0003604916/biography) |
| Kevin Gates | Unknown or Insufficient Metadata | Established Genre Star | Long-running Baton Rouge mixtape catalog and multiple high-charting albums [Source](https://www.allmusic.com/artist/kevin-gates-mn0001036630) |
| Lil Reese | Regional or Niche Recognition | Regional or Niche Recognition | Documented role within the original Chicago drill scene [Source](https://pitchfork.com/features/article/2010s-drill-rap-songs/) |
| Fredo Santana | Regional or Niche Recognition | Regional or Niche Recognition | Documented standing within Chicago drill [Source](https://pitchfork.com/features/article/2010s-drill-rap-songs/) |
| Foolio | Regional or Niche Recognition | Regional or Niche Recognition | Documented standing within Jacksonville rap [Source](https://www.complex.com/music/a/erictheyounggawd/jacksonville-rap-explosive-rise) |
| Yungeen Ace | Dedicated Fanbase | Dedicated Fanbase | Lead releases built an audience beyond the local Jacksonville scene [Source](https://www.complex.com/music/a/erictheyounggawd/jacksonville-rap-explosive-rise) |
| Sheff G | Unknown or Insufficient Metadata | Established Genre Star | Established Brooklyn drill catalog and role in the scene [Source](https://www.allmusic.com/artist/mn0003873916) |
| SZA | Major Mainstream | Major Mainstream | Sustained all-genre chart and lead-album success [Source](https://www.grammy.com/news/female-rnb-singers-essential-women-sza-aretha-franklin-mary-j-blige/) |
| Mary J. Blige | Major Mainstream | Major Mainstream | Career-spanning R&B influence and crossover reach [Source](https://www.grammy.com/news/female-rnb-singers-essential-women-sza-aretha-franklin-mary-j-blige/) |
| Usher | Major Mainstream | Major Mainstream | Sustained lead-artist crossover catalog across multiple album cycles [Source](https://www.grammy.com/artists/usher/16167/) |
| Yani Martelly | Regional or Niche Recognition | Unknown or Insufficient Metadata | Genre and scene metadata alone leave audience reach unclassified |

## Effect on analysis

Recognition percentages use classified credit weight. A profile needs three assessed rows and 30% classified credit weight for a recognition score. Unknown credits don't earn underground credit. Recognized niche and dedicated artists can still qualify for artist spotlights when individual evidence supports the reaction. Hidden Gems and related discovery recommendations use Aux DNA recognition. Fingerprint traits, awards, popularity-related archetypes, comparison scores, and profile commentary consume the same corrected evidence. The overall entertainment rating uses its existing variety, catalog exploration, and genre breadth formula.
