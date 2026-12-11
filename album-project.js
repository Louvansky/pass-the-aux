'use strict';

const studio = require('./dream-album');
const rules = require('./public/album-rules');
const { allowed, int, name, known, unique } = studio;
const projectFields = Object.keys(rules.newProject());

function validList(values, min, max, lookup) {
  return Array.isArray(values) && int(values.length, min, max) && unique(values) &&
    values.every(id => typeof id === 'string' && lookup.has(id));
}

function validateProject(project, settings, catalog, maxTracks = 30) {
  if (!allowed(project, projectFields) || !name(project.title, 72) || !catalog.artists.has(project.lead)) {
    return 'Enter an album title and sign an eligible lead artist.';
  }
  if (!validList(project.producers, 1, 3, catalog.producers) || !project.producers.includes(project.executive) ||
      !validList(project.features, 0, 6, catalog.artists) || project.features.includes(project.lead)) {
    return 'Choose 1–3 producers and an executive from that team. Features must be distinct and cannot include the lead.';
  }
  const contracts = (contractMap, selection, choices) => allowed(contractMap, selection) &&
    Object.values(contractMap).every(value => known(choices, value));
  if ((project.producerContracts !== undefined && !contracts(project.producerContracts, project.producers, rules.producerPlans)) ||
      (project.featureContracts !== undefined && !contracts(project.featureContracts, project.features, rules.featurePlans))) {
    return 'Choose valid contracts for signed producers and features.';
  }
  if (!known(rules.audiences, project.audience) ||
      (project.secondaryAudience !== '' && (!known(rules.audiences, project.secondaryAudience) || project.secondaryAudience === project.audience)) ||
      !known(rules.directions, project.direction) ||
      (project.secondaryDirection !== '' && (!known(rules.directions, project.secondaryDirection) || project.secondaryDirection === project.direction))) {
    return 'Choose a primary audience and direction. Secondary choices must be different.';
  }
  if (!Array.isArray(project.tracks) || !int(project.tracks.length, 5, maxTracks) ||
      project.tracks.some(track => !allowed(track, ['title', 'purpose', 'mood', 'producer', 'feature', 'investment']) ||
        !name(track.title, 72) || !known(rules.purposes, track.purpose) || !known(rules.directions, track.mood) ||
        !project.producers.includes(track.producer) || (track.feature !== '' && !project.features.includes(track.feature)) ||
        !int(track.investment, 0, 12))) {
    return 'Complete the tracklist using valid titles, signed talent, and recording investments.';
  }
  if (project.producers.some(id => !rules.canUse(project, 'producer', id)) ||
      project.features.some(id => !rules.canUse(project, 'feature', id))) return 'Track assignments exceed a signed contract.';
  const extra = project.extraSingles ?? [];
  if (!Array.isArray(extra) || extra.length > 3 || !unique([project.single, ...(project.secondSingle === null ? [] : [project.secondSingle]), ...extra]) ||
      extra.some(index => !int(index, 0, project.tracks.length - 1)) ||
      (project.discBreak != null && (project.tracks.length < 23 || !int(project.discBreak, 5, project.tracks.length - 5)))) {
    return 'Choose up to five distinct singles and split double albums into discs of at least five tracks.';
  }
  if (!int(project.single, 0, project.tracks.length - 1) ||
      (project.secondSingle !== null && (!int(project.secondSingle, 0, project.tracks.length - 1) || project.secondSingle === project.single)) ||
      !['marketing', 'video', 'artwork', 'campaignSpend'].every(key => int(project[key], 0, 150)) ||
      !known(rules.campaigns, project.campaign) || !known(rules.releases, project.release) ||
      !rules.expansions.includes(project.expansion) || !known(rules.palettes, project.cover)) {
    return 'Choose valid singles, campaign, rollout, cover, and release spending.';
  }
  if (project.event !== '' && (!settings.events || project.event !== 'Studio package' || project.producers.length < 2)) {
    return 'This producer package is unavailable.';
  }
  if (rules.totalCost(project, catalog) > rules.budgetFor(settings.budget)) return 'The album exceeds its production budget.';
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
  return { projection: rules.projectAlbum(project, catalog, settings), spending: rules.spending(project, catalog), budget: rules.budgetStatus(project, catalog, settings) };
}

module.exports = { validateProject, projectCatalog, previewAlbum };
