const express = require('express');
const path = require('node:path');
const { categories, validateSettings, generate } = require('./music');

const app = express();
const publicDirectory = path.join(__dirname, 'public');

app.disable('x-powered-by');

app.get('/api/categories', (request, response) => {
  if (request.originalUrl.includes('?') || request.headers['transfer-encoding'] ||
      Number(request.headers['content-length']) > 0) {
    return response.status(400).json({ error: 'This endpoint accepts no input.' });
  }
  response.json(categories);
});

function requireJson(request, response, next) {
  if (request.originalUrl.includes('?')) {
    return response.status(400).json({ error: 'Send game settings in the JSON body only.' });
  }
  if (!request.headers['transfer-encoding'] && !Number(request.headers['content-length'])) {
    return response.status(400).json({ error: 'Provide a JSON body with game settings.' });
  }
  if (!request.is('application/json')) {
    return response.status(415).json({ error: 'Use Content-Type: application/json.' });
  }
  next();
}

app.post('/api/generate', requireJson, express.json({ limit: '4kb', inflate: false }), (request, response) => {
  const error = validateSettings(request.body);
  if (error) return response.status(400).json({ error });

  const result = generate(request.body);
  if (!result) {
    return response.status(422).json({ error: 'No catalog items match all selected filters. Try any subgenre, a broader era, or clear the mood, situation, or popularity filter.' });
  }
  response.json(result);
});

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});

app.use('/api', (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (error.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Game settings must be 4 KB or smaller.' });
  }
  if (error.status === 415) {
    return response.status(415).json({ error: 'Send uncompressed JSON with a supported charset.' });
  }
  if (error.status === 400) {
    return response.status(400).json({ error: 'Invalid JSON body. Send a JSON object with game settings.' });
  }
  console.error(error);
  response.status(500).json({ error: 'The server could not generate a preview.' });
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
