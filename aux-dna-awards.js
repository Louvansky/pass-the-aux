'use strict';

function awards({ metrics, rows, lead, depth, deepArtist, leadShare, bestSong, songShare, genre, genreShare, genres, styles, regions, moods, repeated, pair, appearances }) {
  const result = [];
  const add = (id, name, glyph, condition, headline, evidence, rule) => {
    if (condition) result.push({ id, name, glyph, headline, evidence, rule });
  };
  const trait = (key, threshold) => metrics[key] != null && metrics[key] >= threshold;
  const mood = key => moods.find(item => item.name === key)?.value ?? 0;
  const kind = type => rows.filter(row => row.kind === type).length;
  const count = rows.length;
  const measured = (key, threshold) => trait(key, threshold);
  const quality = (id, name, glyph, key, threshold, headline) => add(id, name, glyph, trait(key, threshold), headline,
    `${key}: ${metrics[key]}/100.`, `Reach ${threshold} on the supported ${key.toLowerCase()} metric.`);
  add('franchise', 'Franchise Player', '♛', leadShare >= 30, `${lead} runs the franchise`, `${leadShare}% of reported artist minutes.`, 'One artist earns at least 30% of a chart with five or more reported minute counts.');
  add('catalog', 'Catalog Addict', '▤', depth >= 6, `${deepArtist} gets the full album treatment`, `${depth} distinct credits.`, 'Submit at least six tracks or albums credited to the same artist.');
  quality('underground', 'Underground Ambassador', '♦', 'Underground appreciation', 45, 'The charts can wait');
  quality('hitmaker', 'Certified Hitmaker Enjoyer', '★', 'Mainstream familiarity', 70, 'You know the hits');
  quality('emotion', 'Emotional Damage', '♥', 'Emotional rotation', 82, 'The rotation has feelings');
  add('night', 'Late-Night Curator', '☾', mood('Late-night drive') >= 20, 'Keep the night shift', `${mood('Late-night drive')}% of mood evidence.`, 'At least 20% late-night drive mood evidence.');
  quality('veteran', 'Aux Veteran', '⌛', 'Nostalgia', 60, 'The classics held up');
  add('outside', 'Outside the Algorithm', '✺', genres >= 5 && genreShare <= 45, 'The genre shuffle worked', `${genres} genres. ${genre} leads at ${genreShare}%.`, 'Span five genres with no genre above 45%.');
  add('crossover', 'Cultural Crossover', '⌘', regions >= 3 && genres >= 3 && measured('International rotation', 42), 'Three lanes and counting', `${regions} regions across ${genres} genres.`, 'Span at least three regions and three genres, with regional evenness of 42 or higher.');
  add('repeat', 'You Ran This Into the Ground', '↻', songShare >= 20, `“${bestSong?.title}” had the aux on repeat`, `${bestSong?.plays} reported plays, ${songShare}% of counted songs.`, 'One song earns at least 20% of plays across five or more counted songs.');
  add('feature', 'Feature Merchant', '➕', appearances >= 2, `${pair} keep linking up`, `${appearances} shared song credits.`, 'Find the same credited pair on two or more submitted songs.');
  quality('loyal', 'The Loyalist', '⚓', 'Artist loyalty', 70, `${repeated} picks bring a familiar credit back`);
  add('nomad', 'Genre Nomad', '✧', genres >= 7, 'Seven stops on this tour', `${genres} genres represented.`, 'Listen across at least seven catalog genres.');
  add('depth', 'Deep Cut Specialist', '◈', depth >= 10, `${deepArtist} has a permanent shelf`, `${depth} distinct credits, regardless of popularity.`, 'Submit ten distinct tracks or albums credited to one artist.');
  quality('merchant', 'Mainstream Merchant', '♜', 'Mainstream familiarity', 88, 'The biggest names stayed booked');
  add('heartbreak', 'Heartbreak Hall of Fame', '♡', mood('Heartbreak') >= 30, 'Heartbreak got the headline', `${mood('Heartbreak')}% of tagged mood evidence.`, 'At least 30% of mood evidence is tagged Heartbreak.');
  quality('passport', 'International Passport', '✈', 'International rotation', 55, 'The aux crossed borders');
  quality('story', 'Certified Storyteller', '✎', 'Storytelling appreciation', 78, 'You stayed for the whole story');
  quality('melody', 'Melody Magnet', '♫', 'Melodic preferences', 80, 'The hook has a reserved seat');
  quality('bars', 'Bar Collector', '❝', 'Lyrical preferences', 80, 'The verses got close attention');
  quality('energy', 'Full Volume', 'ϟ', 'Energy preference', 76, 'The speakers clocked in');
  quality('decades', 'Time Traveler', '◷', 'Era diversity', 53, 'The decades shared the aux');
  quality('style', 'Style Switcher', '⇄', 'Musical versatility', 72, 'The subgenres kept changing');
  quality('variety', 'Open Invitation', '✳', 'Artist variety', 86, 'There was room for more than one headliner');
  add('archive', 'Rotation Archivist', '▣', kind('song') >= 100, 'The library needed another shelf', `${kind('song')} submitted songs.`, 'Submit at least 100 distinct songs.');
  add('shelf', 'Album Shelf', '▥', kind('album') >= 10, 'Full projects get their flowers', `${kind('album')} submitted albums.`, 'Submit ten albums.');
  add('credits', 'Liner Notes', '≡', kind('artist') >= 20 && kind('album') >= 5, 'Artists and projects both made the cut', `${kind('artist')} artists and ${kind('album')} albums.`, 'Submit at least 20 artists and five albums.');
  add('solo', 'One-Artist Army', '♟', leadShare >= 55, `${lead} is the whole starting five`, `${leadShare}% of reported artist minutes.`, 'One artist earns at least 55% of measured artist minutes.');
  add('dual', 'Double Feature', 'Ⅱ', count >= 12 && kind('album') >= 4 && kind('song') >= 8, 'Tracks and projects split the bill', `${kind('album')} albums and ${kind('song')} songs.`, 'Submit four albums and eight songs.');
  add('styles', 'Subgenre Cartographer', '⌖', styles >= 8, 'The genre tags needed a map', `${styles} catalog subgenres.`, 'Represent eight subgenres.');
  add('focused', 'Scene Specialist', '◎', count >= 12 && genreShare >= 85, `${genre} owns this rotation`, `${genreShare}% of tagged genre weight.`, 'Submit 12 picks with at least 85% of tagged weight in one genre.');
  add('dash', 'Sprint Soundtrack', '➤', mood('Gym') + mood('Motivation') >= 26, 'The warm-up became a setlist', 'Gym and motivation tags recur.', 'At least 26% of tagged mood weight is Gym or Motivation.');
  for (const [id, name, glyph, moodName, threshold] of [
    ['party', 'First on the Dance Floor', '✹', 'Turn-up', 32], ['slow', 'Slow Jam Society', '♭', 'Romantic', 30],
    ['calm', 'After Hours Reset', '≈', 'Chill', 30], ['throwback', 'Throwback Thursday', '◀', 'Nostalgia', 34],
  ]) add(id, name, glyph, mood(moodName) >= threshold, `${moodName} took the night`, `${mood(moodName)}% of tagged mood evidence.`, `Reach ${threshold}% tagged ${moodName} weight.`);
  for (const [id, name, glyph, style, threshold] of [
    ['rap', 'Rap Rotation Captain', '♠', 'Hip-Hop/Rap', 82], ['soul', 'Silk Settings', '♩', 'R&B', 70],
    ['kompa', 'Kompa Corner', '❋', 'Haitian Kompa', 60], ['afro', 'Afrobeats Main Stage', '☀', 'Afrobeats', 60],
    ['rock', 'Guitar Stack', '▲', 'Rock', 65], ['pop', 'Pop Chorus Council', '✿', 'Pop', 70],
  ]) add(id, name, glyph, genre === style && genreShare >= threshold && count >= 8, `${style} gets the main stage`, `${genreShare}% of tagged genre evidence.`, `Submit eight picks with ${threshold}% of genre weight in ${style}.`);
  return result;
}
module.exports = awards;
