'use strict';

const studio = require('./dream-album');
const rules = require('./public/album-rules');
const { allowed, int, name, known, unique } = studio;
const projectFields = Object.keys(rules.newProject());

function validList(values, min, max, lookup) {
  return Array.isArray(values) && int(values.length, min, max) && unique(values) &&
    values.every(id => typeof id === 'string' && lookup.has(id));
}

function validateProject(project, settings, catalog) {
  if (!allowed(project, projectFields) || !name(project.title, 72) || !catalog.artists.has(project.lead)) {
    return 'Enter an album title and sign an eligible lead artist.';
  }
  if (!validList(project.producers, 1, 3, catalog.producers) || !project.producers.includes(project.executive) ||
      !validList(project.features, 0, 6, catalog.artists) || project.features.includes(project.lead)) {
    return 'Choose 1–3 producers and an executive from that team. Features must be distinct and cannot include the lead.';
  }
  if (!known(rules.audiences, project.audience) ||
      (project.secondaryAudience !== '' && (!known(rules.audiences, project.secondaryAudience) || project.secondaryAudience === project.audience)) ||
      !known(rules.directions, project.direction) ||
      (project.secondaryDirection !== '' && (!known(rules.directions, project.secondaryDirection) || project.secondaryDirection === project.direction))) {
    return 'Choose a primary audience and direction. Secondary choices must be different.';
  }
  if (!Array.isArray(project.tracks) || project.tracks.length !== settings.length ||
      project.tracks.some(track => !allowed(track, ['title', 'purpose', 'mood', 'producer', 'feature', 'investment']) ||
        !name(track.title, 72) || !known(rules.purposes, track.purpose) || !known(rules.directions, track.mood) ||
        !project.producers.includes(track.producer) || (track.feature !== '' && !project.features.includes(track.feature)) ||
        !int(track.investment, 0, 150))) {
    return 'Complete the tracklist using valid titles, signed talent, and recording investments.';
  }
  if (!int(project.single, 0, project.tracks.length - 1) ||
      (project.secondSingle !== null && (!int(project.secondSingle, 0, project.tracks.length - 1) || project.secondSingle === project.single)) ||
      !['marketing', 'video', 'artwork', 'campaignSpend'].every(key => int(project[key], 0, 1500)) ||
      !known(rules.campaigns, project.campaign) || !known(rules.releases, project.release) ||
      !rules.expansions.includes(project.expansion) || !known(rules.palettes, project.cover)) {
    return 'Choose valid singles, campaign, rollout, cover, and release spending.';
  }
  if (project.event !== '' && (!settings.events || project.event !== 'Studio package' || project.producers.length < 2)) {
    return 'This producer package is unavailable.';
  }
  if (rules.totalCost(project, catalog) > rules.budgets[settings.budget]) return 'The album exceeds its production budget.';
}

function projectCatalog(settings) {
  return { artists: new Map(studio.eligibleArtists(settings).map(artist => [artist.id, artist])), producers: studio.producerMap };
}

function previewAlbum(body) {
  if (!allowed(body, ['settings', 'project'])) return { error: 'Send the current setup and one album project.' };
  const { settings, project } = body;
  const error = studio.validateSetup(settings);
  if (error) return { error };
  const catalog = projectCatalog(settings);
  const badProject = validateProject(project, settings, catalog);
  if (badProject) return { error: badProject };
  return { projection: rules.projectAlbum(project, catalog, settings), spending: rules.spending(project, catalog) };
}

module.exports = { validateProject, projectCatalog, previewAlbum };
