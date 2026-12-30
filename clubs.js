/* PitchLab | Browser loader for the four-league club index and squad files. */
(function (root) {
  'use strict';
  const PitchSquads =
    typeof module !== 'undefined' && module.exports ? require('./squads.js') : root.PitchSquads;
  const DEFAULT_BASE = 'data/';
  const indexCache = new Map();
  const teamCache = new Map();

  function getFetch(fetchImpl) {
    if (fetchImpl) return fetchImpl;
    if (typeof fetch === 'function') return fetch.bind(root);
    throw new Error('Fetch is unavailable');
  }

  async function fetchJSON(url, fetchImpl) {
    const response = await getFetch(fetchImpl)(url);
    if (!response || !response.ok) throw new Error('Could not load ' + url);
    return response.json();
  }

  function loadIndex(options = {}) {
    const base = options.base ?? DEFAULT_BASE;
    if (indexCache.has(base)) return indexCache.get(base);
    const request = fetchJSON(base + 'clubs.json', options.fetch).then((raw) => {
      if (
        !raw ||
        raw.schema !== 'pitchlab-clubs/v1' ||
        !Array.isArray(raw.leagues) ||
        !raw.leagues.every(
          (league) =>
            league &&
            typeof league.id === 'string' &&
            typeof league.name === 'string' &&
            Array.isArray(league.clubs) &&
            league.clubs.every((club) => club && Number.isInteger(club.id) && typeof club.name === 'string'),
        )
      )
        throw new Error('Unexpected club index format');
      return raw;
    });
    indexCache.set(base, request);
    request.catch(() => indexCache.delete(base));
    return request;
  }

  function teamFromJSON(raw) {
    if (
      !raw ||
      raw.schema !== 'pitchlab-squad/v1' ||
      !Number.isInteger(raw.id) ||
      typeof raw.name !== 'string' ||
      !Array.isArray(raw.players) ||
      raw.players.length < 11
    )
      throw new Error('Unexpected squad format');
    return {
      id: raw.id,
      name: raw.name,
      formation: '4-2-3-1',
      squad: raw.players,
      roles: PitchSquads.templates.roles.slice(),
      defRoles: PitchSquads.templates.defRoles.slice(),
      tactics: null,
    };
  }

  function curatedTeam(id) {
    const team = PitchSquads.curatedTeam(id);
    if (!team) return null;
    return {
      id: team.id,
      name: team.name,
      formation: team.formation,
      squad: team.squad,
      roles: team.roles.slice(),
      defRoles: team.defRoles.slice(),
      tactics: team.tactics,
    };
  }

  function loadTeam(id, options = {}) {
    const numeric = Number(id);
    if (!Number.isInteger(numeric)) return Promise.reject(new Error('Invalid club id'));
    const curated = curatedTeam(numeric);
    if (curated) return Promise.resolve(curated);
    const base = options.base ?? DEFAULT_BASE;
    const key = base + numeric;
    if (teamCache.has(key)) return teamCache.get(key);
    const request = fetchJSON(base + 'squads/' + numeric + '.json', options.fetch).then((raw) => {
      const team = teamFromJSON(raw);
      if (team.id !== numeric) throw new Error('Squad file does not match club ' + numeric);
      return team;
    });
    teamCache.set(key, request);
    request.catch(() => teamCache.delete(key));
    return request;
  }

  async function useTeams(ids, options = {}) {
    if (!Array.isArray(ids) || ids.length !== 2) throw new Error('Choose two teams');
    const home = Number(ids[0]);
    const away = Number(ids[1]);
    if (!Number.isInteger(home) || !Number.isInteger(away) || home === away)
      throw new Error('Choose two different teams');
    const teams = await Promise.all([loadTeam(home, options), loadTeam(away, options)]);
    PitchSquads.setTeams(teams);
    return teams;
  }

  function clearCache() {
    indexCache.clear();
    teamCache.clear();
  }

  const api = {
    loadIndex,
    loadTeam,
    useTeams,
    teamFromJSON,
    curatedTeam,
    clearCache,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchClubs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
