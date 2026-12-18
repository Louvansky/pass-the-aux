const express = require('express');
const path = require('node:path');
const { categories, validateSettings, generate, searchSongs } = require('./music');
const { scoreAuxRound } = require('./aux-battle');
const { analyzeListener } = require('./listener-profile');
const { normalizeSongText } = require('./public/aux-ballot');

const { generateDraft, scoreDraft, searchDraftArtists } = require('./music-draft');

const album = require('./dream-album');
const { previewAlbum } = require('./album-project');
const { releaseAlbums, releaseDeluxe, scoutRivals } = require('./album-release');

const dna = require('./aux-dna');
const dnaAnalysis = require('./aux-dna-analysis');
const app = express();
const publicDirectory = path.join(__dirname, 'public');

app.disable('x-powered-by');

const ocrAssets = new Map([
  ['tesseract.min.js', require.resolve('tesseract.js/dist/tesseract.min.js')],
  ['worker.min.js', require.resolve('tesseract.js/dist/worker.min.js')],
  ['tesseract-core-lstm.wasm.js', require.resolve('tesseract.js-core/tesseract-core-lstm.wasm.js')],
  ['eng.traineddata.gz', require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')],
]);
app.get('/assets/aux-ocr/v7/:file', (request, response) => {
  const asset = ocrAssets.get(request.params.file);
  if (!asset) return response.sendStatus(404);
  if (request.params.file === 'worker.min.js') {
    response.set('Content-Security-Policy', "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'");
  }
  response.sendFile(asset, { maxAge: '7d' });
});

app.get('/api/categories', (request, response) => {
  if (request.originalUrl.includes('?') || request.headers['transfer-encoding'] ||
      Number(request.headers['content-length']) > 0) {
    return response.status(400).json({ error: 'This endpoint accepts no input.' });
  }
  response.json(categories);
});

app.get('/api/songs', (request, response) => {
  const { q } = request.query;
  if (Object.keys(request.query).length !== 1 || typeof q !== 'string' ||
      q.length > 100 || !normalizeSongText(q)) {
    return response.status(400).json({ error: 'Enter a song title or artist of up to 100 characters.' });
  }
  response.json({ songs: searchSongs(q) });
});

function requireJson(request, response, next) {
  if (request.originalUrl.includes('?')) {
    return response.status(400).json({ error: 'Send input in the JSON body only.' });
  }
  if (!request.headers['transfer-encoding'] && !Number(request.headers['content-length'])) {
    return response.status(400).json({ error: 'Provide a JSON request body.' });
  }
  if (!request.is('application/json')) {
    return response.status(415).json({ error: 'Use Content-Type: application/json.' });
  }
  next();
}

const parseJson = express.json({ limit: '4kb', inflate: false });

app.post('/api/generate', requireJson, parseJson, (request, response) => {
  const error = validateSettings(request.body);
  if (error) return response.status(400).json({ error });

  const result = generate(request.body);
  if (!result) {
    if (request.body.blindExperience || request.body.blindRotationIds) {
      return response.status(422).json({ error: 'No picks in this session pool match your filters. Try broader filters or choose a different session.' });
    }
    if (request.body.rotationTags?.length || (request.body.rotationPopularity && request.body.rotationPopularity !== 'Everybody')) {
      return response.status(422).json({ error: 'No picks with playback match this rotation. Try more styles, Everybody, or broader game filters.' });
    }
    if (request.body.previewOnly) {
      return response.status(422).json({ error: 'No picks with linked clips match these filters. Broaden your filters to find picks with playback.' });
    }
    return response.status(422).json({ error: 'No catalog items match all selected filters. Try any subgenre, a broader era, or clear the mood, situation, or popularity filter.' });
  }
  response.json(result);
});

app.post('/api/results', requireJson, parseJson, (request, response) => {
  const result = scoreAuxRound(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

app.post('/api/profile', requireJson, express.json({ limit: '28kb', inflate: false }), (request, response) => {
  const profile = analyzeListener(request.body);
  if (profile.error) return response.status(400).json(profile);
  response.json(profile);
});

const parseDraft = express.json({ limit: '28kb', inflate: false });

app.get('/api/draft/artists', (request, response) => {
  const { q, evaluation } = request.query;
  if (Object.keys(request.query).length !== 2 || typeof q !== 'string' || !q.trim() || q.length > 80 ||
      !['Career', 'Prime', 'Current'].includes(evaluation) || request.headers['transfer-encoding'] ||
      Number(request.headers['content-length']) > 0) {
    return response.status(400).json({ error: 'Enter an artist name and choose a draft evaluation.' });
  }
  response.json({ artists: searchDraftArtists(q, evaluation) });
});

app.post('/api/draft', requireJson, parseDraft, (request, response) => {
  const result = generateDraft(request.body);
  if (result.error) return response.status(result.status ?? 400).json({ error: result.error });
  response.json(result);
});

app.post('/api/draft/showdown', requireJson, parseDraft, (request, response) => {
  const result = scoreDraft(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

app.post('/api/album/setup', requireJson, parseDraft, (request, response) => {
  const result = album.studioSetup(request.body);
  if (result.error) return response.status(result.status ?? 400).json({ error: result.error });
  response.json({ ...result, rivals: scoutRivals(request.body, result.seed) });
});

app.post('/api/album/artists', requireJson, parseDraft, (request, response) => {
  const result = album.studioArtists(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

app.post('/api/album/preview', requireJson, parseDraft, (request, response) => {
  const result = previewAlbum(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

app.post('/api/album/release', requireJson, express.json({ limit: '64kb', inflate: false }), (request, response) => {
  const result = releaseAlbums(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

app.post('/api/album/deluxe', requireJson, parseDraft, (request, response) => {
  const result = releaseDeluxe(request.body);
  if (result.error) return response.status(400).json(result);
  response.json(result);
});

const dnaJson = express.json({ limit: '1mb', inflate: false });
app.post('/api/aux-dna/recognize', requireJson, dnaJson, (request, response) => {
  const result = dna.recognize(request.body);
  response.status(result.error ? 400 : 200).json(result);
});

for (const action of ['analyze', 'compare', 'match']) {
  app.post(`/api/aux-dna/${action}`, requireJson, dnaJson, (request, response) => {
    const result = dnaAnalysis[action](request.body);
    response.status(result.error ? 400 : 200).json(result);
  });
}

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});

app.use('/api', (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (error.type === 'entity.too.large') {
    const limit = error.limit / 1024;
    return response.status(413).json({ error: `The JSON body must be ${limit} KB or smaller.` });
  }
  if (error.status === 415) {
    return response.status(415).json({ error: 'Send uncompressed JSON with a supported charset.' });
  }
  if (error.status === 400) {
    return response.status(400).json({ error: 'Invalid JSON body. Send a JSON object.' });
  }
  console.error(error);
  response.status(500).json({ error: 'The server could not complete the request. Try again.' });
});

app.get('/', (_request, response) => {
  response.sendFile(path.join(publicDirectory, 'index.html'));
});
app.use(express.static(publicDirectory));

if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Pass the Aux is running at http://localhost:${port}`));
}

module.exports = app;
