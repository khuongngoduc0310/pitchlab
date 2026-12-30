/* PitchLab | Curated men's squads from the local player save. No external data is read at kickoff. */
(function (root) {
  'use strict';
  const names = ['Real Madrid', 'Barcelona'];
  const formations = ['4-2-3-1', '4-2-3-1'];
  // Each row holds the save ID, display names, illustrative trait, positions, feet (L/R)
  // and 1–20 ratings. Only keepers use the last four columns.
  const keys =
    'vision decisions passing pace finishing endurance dribbling technique firstTouch composure offTheBall acceleration crossing heading jumpingReach positioning anticipation marking tackling agility strength aggression teamwork concentration bravery workRate balance reflexes handling reach oneOnOnes'.split(
      ' ',
    );
  function profile([playerId, name, last, trait, positions, left, right, values]) {
    const ratings = Object.fromEntries(values.split(' ').map((v, i) => [keys[i], Number(v)]));
    const control =
      positions === 'GK' ? ratings.firstTouch : Math.round((ratings.firstTouch + ratings.dribbling) / 2);
    return Object.freeze({
      playerId,
      name,
      last,
      trait,
      positions: Object.freeze(positions.split(' ')),
      foot: right === left ? 'Either' : right > left ? 'Right' : 'Left',
      weakFoot: Math.min(left, right),
      control,
      defending: Math.round((ratings.marking + ratings.tackling + ratings.positioning) / 3),
      ...ratings,
    });
  }
  // The first eleven per club are ordered by PitchLab slot, independent of real shirt numbers.
  // prettier-ignore
  const squads = [
    [ // Real Madrid
      [18026085, 'Thibaut Courtois', 'Courtois', 'Distributes short', 'GK', 20, 9, '9 16 13 11 2 8 10 12 10 12 3 12 3 10 18 16 15 1 1 13 14 8 14 16 15 11 14 19 16 20 18'],
      [78074592, 'Federico Valverde', 'Valverde', 'Tries long shots', 'CM DM RM RW RB RWB', 12, 20, '13 13 15 17 13 18 12 14 14 13 14 17 12 12 12 13 15 13 15 15 14 12 18 14 17 18 15'],
      [67215283, 'Marc Cucurella', 'Cucurella', 'Loves overlaps', 'LB LWB CB LM', 20, 8, '14 15 13 14 12 16 11 14 14 12 15 16 13 6 8 8 16 12 14 15 12 18 15 14 16 18 14'],
      [48037819, 'Ibrahima Konaté', 'Konaté', 'Holds the line', 'CB DM', 9, 20, '9 14 14 15 5 14 13 14 14 14 8 14 5 16 16 15 14 16 16 14 18 16 15 13 16 15 14'],
      [2000109236, 'Dean Huijsen', 'Huijsen', 'Tries through balls', 'CB', 14, 20, '14 14 15 13 8 13 11 14 13 17 10 12 7 15 17 14 14 14 14 13 12 11 12 14 13 14 12'],
      [48042325, 'Aurélien Tchouaméni', 'Tchouaméni', 'Screens the back line', 'DM CB CM', 10, 20, '13 14 15 16 9 17 12 14 13 15 12 14 10 13 14 14 16 16 16 14 18 15 15 13 16 17 15'],
      [2000077171, 'Arda Güler', 'Güler', 'Tries through balls', 'AM CM RW RM', 20, 8, '17 14 16 12 14 11 14 18 17 13 12 14 15 11 6 7 14 7 7 15 11 14 16 11 13 13 13'],
      [49056207, 'Eduardo Camavinga', 'Camavinga', 'Comes deep', 'DM CM LB LWB LM', 20, 10, '14 14 15 17 10 17 13 15 15 14 14 16 13 13 13 14 16 14 16 15 16 15 17 15 16 17 15'],
      [85138874, 'Kylian Mbappé', 'Mbappé', 'Runs in behind', 'LW ST RW LM', 12, 20, '16 16 15 19 18 15 18 17 18 17 17 19 13 9 8 4 17 4 4 16 12 6 10 16 12 13 16'],
      [29232921, 'Jude Bellingham', 'Bellingham', 'Finds pockets', 'CM AM LM RM LW DM RW', 12, 20, '16 15 17 15 17 16 17 17 17 17 17 16 12 14 12 12 16 12 15 15 14 17 16 14 17 18 14'],
      [900000001, 'Yan Diomande', 'Diomande', 'Takes on defenders', 'LW LM RW RM ST', 10, 20, '13 13 13 18 14 14 17 16 15 13 15 18 14 11 12 9 12 7 8 17 12 16 12 12 12 18 15'],
      // Reserves
      [71099020, 'Andriy Lunin', 'Lunin', 'Distributes short', 'GK', 10, 20, '11 14 10 12 2 14 2 10 12 13 2 14 1 9 15 14 13 1 3 16 14 5 13 13 13 14 12 16 14 15 15'],
      [28104123, 'Trent Alexander-Arnold', 'Alexander-Arnold', 'Tries through balls', 'RB RWB DM CM RM LWB', 14, 20, '17 14 19 14 8 14 11 17 17 16 15 14 17 11 11 11 14 10 12 14 13 13 15 12 11 14 15'],
      [2000032704, 'Álvaro Carreras', 'Carreras', 'Loves overlaps', 'LB LWB CB DM', 20, 10, '14 15 15 14 11 15 14 15 14 16 14 14 10 11 13 13 14 11 16 14 13 14 15 14 13 14 15'],
      [19270959, 'Éder Militão', 'Militão', 'Steps up', 'CB RB', 8, 20, '12 14 14 15 8 16 12 12 12 12 12 15 10 16 14 16 15 15 16 14 16 15 13 12 16 16 15'],
      [92023407, 'Antonio Rüdiger', 'Rüdiger', 'Holds the line', 'CB RB', 10, 20, '12 16 12 16 7 16 10 11 10 13 8 16 10 15 15 14 14 15 17 10 18 18 13 15 18 15 16'],
      [19303768, 'Rodrygo', 'Rodrygo', 'Cuts inside', 'RW LW ST RM AM LM', 10, 20, '14 14 15 16 17 15 17 15 15 14 17 15 12 12 7 10 14 5 6 16 13 11 13 13 14 14 16'],
      [19297055, 'Vinícius Júnior', 'Vinícius Jr.', 'Takes on defenders', 'LW ST LM RW', 12, 20, '14 15 15 18 16 16 19 16 15 15 16 19 13 12 8 9 16 3 6 17 12 17 13 11 17 13 17'],
      [2000126403, 'Raúl Asencio', 'Asencio', 'Steps up', 'CB', 12, 20, '9 12 13 14 7 14 10 13 12 13 8 14 8 13 13 13 13 14 14 13 14 16 15 14 16 16 10'],
      [67245234, 'Fran García', 'Fran García', 'Loves overlaps', 'LB LWB LM LW', 20, 8, '12 12 12 17 8 16 13 13 10 12 14 16 13 5 5 12 13 12 13 15 12 14 16 13 16 17 17'],
      [67202349, 'Dani Ceballos', 'Ceballos', 'Dictates tempo', 'CM AM LW RW', 11, 20, '16 13 16 13 12 13 16 16 16 13 14 14 13 7 8 12 12 8 12 15 10 13 13 14 15 11 15'],
      [28106947, 'Brahim Díaz', 'Brahim', 'Finds pockets', 'AM RW LW CM RM', 16, 20, '14 12 15 14 13 12 16 16 16 13 15 16 13 6 6 9 14 7 8 16 7 9 14 13 15 13 14'],
      [2000183162, 'Franco Mastantuono', 'Mastantuono', 'Cuts inside', 'AM RW ST LW', 20, 10, '14 10 13 14 12 12 17 16 14 12 13 13 13 7 9 11 13 5 7 14 8 13 10 12 10 12 13'],
      [2000220937, 'Endrick', 'Endrick', 'Runs in behind', 'ST RW LW', 20, 14, '13 12 13 15 15 14 14 15 14 14 14 16 10 11 7 6 13 6 6 14 15 16 11 12 15 13 14'],
      [2000143020, 'Gonzalo García', 'Gonzalo', 'Finds pockets', 'RW ST RM LW LM', 14, 20, '14 12 11 13 14 12 13 13 12 13 13 14 8 13 12 7 13 5 6 12 11 11 12 13 12 13 13'],
    ],
    [ // Barcelona
      [67277674, 'Joan García', 'Joan García', 'Distributes short', 'GK', 8, 20, '9 14 12 12 2 13 3 12 13 14 9 13 3 9 14 15 14 1 3 15 13 11 12 16 14 12 12 18 14 14 15'],
      [48036267, 'Jules Koundé', 'Koundé', 'Loves overlaps', 'RB RWB CB', 13, 20, '14 14 14 15 13 16 14 14 14 13 16 15 13 13 11 13 15 14 15 16 14 15 15 12 15 16 16'],
      [67296582, 'Alejandro Balde', 'Balde', 'Stays wide', 'LB LWB LM LW', 20, 10, '14 12 14 17 10 15 15 14 14 12 15 17 13 7 8 12 14 11 11 17 11 13 14 13 13 14 12'],
      [2000296491, 'Pau Cubarsí', 'Cubarsí', 'Holds the line', 'CB', 12, 20, '15 15 16 14 8 13 11 15 15 16 10 13 9 13 13 15 16 14 14 14 14 13 14 16 14 14 14'],
      [28116414, 'Eric García', 'Eric García', 'Steps up', 'CB RB DM RWB', 12, 20, '14 13 15 14 8 15 12 14 14 15 11 13 11 13 13 15 14 14 14 12 14 13 16 14 13 15 12'],
      [67217522, 'Rodri', 'Rodri', 'Screens the back line', 'DM CB CM', 13, 20, '16 18 16 13 13 17 13 14 15 20 14 14 8 13 17 17 17 13 17 13 16 13 16 17 15 16 12'],
      [2000256212, 'Lamine Yamal', 'Yamal', 'Takes on defenders', 'RW RM AM ST CM LW', 20, 10, '18 16 17 15 14 12 18 18 18 15 15 16 17 7 9 7 13 5 6 18 10 9 13 14 11 11 14'],
      [67293309, 'Pedri', 'Pedri', 'Dictates tempo', 'CM DM AM LM RM LW RW', 14, 20, '18 16 18 13 12 16 17 18 18 16 14 14 15 6 8 12 16 9 11 17 10 12 16 15 12 16 13'],
      [19242094, 'Raphinha', 'Raphinha', 'Runs in behind', 'LW RW LM AM RM ST', 20, 14, '14 15 15 15 15 16 15 15 15 15 19 16 15 10 8 8 15 8 11 15 11 16 14 14 17 16 15'],
      [24048099, 'Dani Olmo', 'Olmo', 'Finds pockets', 'AM CM ST LW RW LM RM', 12, 20, '17 14 17 12 13 14 17 18 18 16 14 13 13 9 10 10 16 9 10 16 10 11 14 11 12 14 15'],
      [28116350, 'Anthony Gordon', 'Gordon', 'Runs in behind', 'LW RW LM AM ST RM', 8, 20, '14 13 13 17 13 15 17 14 14 15 16 17 15 7 11 9 14 8 11 14 10 13 15 12 13 16 15'],
      // Reserves
      [78084541, 'Ronald Araújo', 'Araújo', 'Steps up', 'CB RB', 10, 20, '11 11 11 16 11 15 10 12 10 11 10 14 7 16 16 13 13 16 17 13 18 16 16 12 18 17 12'],
      [37047597, 'Frenkie de Jong', 'de Jong', 'Comes deep', 'CM DM CB LM RM AM', 12, 20, '18 16 17 13 11 15 17 17 17 16 14 13 14 9 9 14 16 9 12 16 11 10 17 13 11 13 15'],
      [719130, 'Robert Lewandowski', 'Lewandowski', 'Finds pockets', 'ST AM', 14, 20, '14 17 13 13 18 14 13 16 16 17 18 12 9 17 13 7 17 7 7 12 15 14 14 17 15 14 17'],
      [35017427, 'Marc-André ter Stegen', 'ter Stegen', 'Distributes short', 'GK', 15, 20, '9 14 17 10 2 13 3 14 13 16 3 12 1 6 14 13 15 3 2 12 14 11 14 15 14 10 16 18 13 12 12'],
      [27064826, 'Andreas Christensen', 'Christensen', 'Holds the line', 'CB DM RB', 12, 20, '13 16 13 15 9 13 11 13 13 17 9 12 9 14 13 16 16 15 14 12 13 11 15 16 11 13 12'],
      [2000101058, 'Gerard Martín', 'Martín', 'Loves overlaps', 'LB LWB CB LM', 20, 8, '12 13 12 14 7 16 11 12 13 13 12 14 13 13 13 14 13 13 14 13 15 14 14 13 14 15 14'],
      [2000058172, 'Marc Casadó', 'Casadó', 'Screens the back line', 'DM CM RB RWB', 12, 20, '14 16 15 12 8 14 12 14 14 14 11 12 9 7 6 15 16 12 15 15 9 16 18 16 16 18 12'],
      [2000295595, 'Marc Bernal', 'Bernal', 'Comes deep', 'DM CM AM', 20, 10, '14 14 14 12 10 13 12 14 14 15 12 11 7 11 14 13 12 10 11 12 14 11 14 12 11 12 13'],
      [2000049220, 'Gavi', 'Gavi', 'Plays one-twos', 'CM DM AM LM LW', 12, 20, '15 14 15 12 11 14 14 15 14 12 16 13 13 6 7 12 15 12 14 15 14 19 16 15 19 18 15'],
      [2000141741, 'Fermín López', 'Fermín', 'Runs in behind', 'AM CM LW RW LM RM', 15, 20, '14 14 14 13 13 14 14 15 14 12 16 14 12 11 9 8 13 7 10 16 11 14 15 13 15 16 14'],
      [2000351875, 'Guille Fernández', 'Guille', 'Finds pockets', 'CM AM DM LW ST', 12, 20, '14 13 13 11 9 10 14 15 14 12 11 12 7 9 10 9 9 7 8 13 10 12 11 9 11 11 13'],
      [2000088444, 'Roony Bardghji', 'Bardghji', 'Cuts inside', 'RW RM ST LW', 20, 13, '12 12 14 13 13 12 14 15 14 13 13 13 11 5 5 6 13 3 3 15 8 10 12 10 13 10 14'],
      [28100242, 'Marcus Rashford', 'Rashford', 'Runs in behind', 'LW RW ST LM AM RM', 11, 20, '13 12 14 17 15 14 15 15 14 13 16 16 13 12 13 4 13 2 4 15 15 10 11 12 8 10 15'],
      [89056602, 'Ferran Torres', 'Ferran', 'Runs in behind', 'ST LW RW LM RM AM', 12, 20, '13 13 13 16 14 14 14 15 13 12 18 15 13 14 12 7 14 6 8 14 12 11 14 13 13 14 14'],
    ],
  ].map((rows) => Object.freeze(rows.map(profile)));
  const roles = [
    [
      'Goalkeeper',
      'Overlapping full-back',
      'Overlapping full-back',
      'Central defender',
      'Ball-playing defender',
      'Holding midfielder',
      'Wide playmaker',
      'Box-to-box playmaker',
      'Channel forward',
      'Shadow striker',
      'Winger',
    ],
    [
      'Sweeper keeper',
      'Inverted full-back',
      'Wing-back',
      'Ball-playing defender',
      'Ball-playing defender',
      'Deep-lying playmaker',
      'Wide playmaker',
      'Box-to-box playmaker',
      'False nine',
      'Advanced playmaker',
      'Inside forward',
    ],
  ];
  const defRoles = [
    [
      'Goalkeeper',
      'Full-back',
      'Pressing full-back',
      'Covering centre-back',
      'Stopping centre-back',
      'Screening midfielder',
      'Tracking winger',
      'Pressing defensive midfielder',
      'Central outlet',
      'Pressing midfielder',
      'Tracking winger',
    ],
    [
      'Sweeper keeper',
      'Full-back',
      'Pressing full-back',
      'Covering centre-back',
      'Stopping centre-back',
      'Screening midfielder',
      'Tracking winger',
      'Pressing defensive midfielder',
      'Pressing forward',
      'Pressing midfielder',
      'Pressing winger',
    ],
  ];
  const tactics = [
    {
      mentality: 'Positive',
      directness: 'More direct',
      tempo: 'Higher',
      build: 'Play out of defence',
      focus: 'Balanced',
      leftRun: 'Overlap',
      rightRun: 'Overlap',
      space: 'Into space',
      finalThird: 'Balanced',
      delivery: 'Mixed',
      freedom: 'Balanced',
      regain: 'Counterattack',
      keeperSpeed: 'Release quickly',
      distribute: 'Centre-backs',
      keeperLength: 'Mixed',
      cover: 'Balanced',
      width: 65,
      line: 55,
      press: 68,
      risk: 66,
      defWidth: 48,
      engagement: 'Mid block',
      lineMode: 'Balanced',
      transition: 'Balanced',
      trap: 'Outside',
      tackling: 'Balanced',
      crosses: 'Balanced',
      corners: 'Mixed',
      freeKicks: 'Automatic',
      cornerDefence: 'Mixed',
      cornerTaker: 7,
      freeKickTaker: 7,
      penaltyTaker: 9,
      aerialTarget: 5,
    },
    {
      mentality: 'Attacking',
      directness: 'Shorter',
      tempo: 'Higher',
      build: 'Play out of defence',
      focus: 'Both flanks',
      leftRun: 'Overlap',
      rightRun: 'Underlap',
      space: 'To feet',
      finalThird: 'Work into box',
      delivery: 'Low',
      freedom: 'Expressive',
      regain: 'Secure possession',
      keeperSpeed: 'Slow down',
      distribute: 'Centre-backs',
      keeperLength: 'Short',
      cover: 'Balanced',
      width: 58,
      line: 62,
      press: 82,
      risk: 68,
      defWidth: 48,
      engagement: 'High press',
      lineMode: 'Step up',
      transition: 'Counterpress',
      trap: 'Outside',
      tackling: 'Balanced',
      crosses: 'Balanced',
      corners: 'Mixed',
      freeKicks: 'Automatic',
      cornerDefence: 'Mixed',
      cornerTaker: 7,
      freeKickTaker: 10,
      penaltyTaker: 9,
      aerialTarget: 4,
    },
  ];
  // Snapshot the curated 2026 defaults before a selected club pair replaces the active arrays.
  const curated = Object.freeze({
    1734: Object.freeze({
      id: 1734,
      name: 'Real Madrid',
      formation: formations[0],
      squad: squads[0],
      roles: roles[0],
      defRoles: defRoles[0],
      tactics: tactics[0],
    }),
    1708: Object.freeze({
      id: 1708,
      name: 'Barcelona',
      formation: formations[1],
      squad: squads[1],
      roles: roles[1],
      defRoles: defRoles[1],
      tactics: tactics[1],
    }),
  });
  const templates = Object.freeze({
    roles: Object.freeze(roles[0].slice()),
    defRoles: Object.freeze(defRoles[0].slice()),
  });
  const teamIds = [1734, 1708];
  function curatedTeam(id) {
    return curated[Number(id)] || null;
  }
  // Replace the active pair in place so engine references such as TEAM_NAMES stay live.
  function setTeams(teams) {
    if (!Array.isArray(teams) || teams.length !== 2) throw new Error('Choose two teams');
    const clean = teams.map((team) => {
      if (
        !team ||
        !Number.isInteger(Number(team.id)) ||
        !String(team.name || '').trim() ||
        !Array.isArray(team.squad) ||
        team.squad.length < 11 ||
        !team.squad.some((p) => p && Array.isArray(p.positions) && p.positions.includes('GK'))
      )
        throw new Error('Invalid team data');
      return {
        id: Number(team.id),
        name: String(team.name).trim(),
        formation: team.formation || '4-2-3-1',
        squad: team.squad,
        roles:
          Array.isArray(team.roles) && team.roles.length === 11
            ? team.roles.slice()
            : templates.roles.slice(),
        defRoles:
          Array.isArray(team.defRoles) && team.defRoles.length === 11
            ? team.defRoles.slice()
            : templates.defRoles.slice(),
        tactics: team.tactics || null,
      };
    });
    if (clean[0].id === clean[1].id) throw new Error('Choose two different teams');
    names.length = 0;
    names.push(clean[0].name, clean[1].name);
    formations[0] = clean[0].formation;
    formations[1] = clean[1].formation;
    squads.length = 0;
    squads.push(clean[0].squad, clean[1].squad);
    roles.length = 0;
    roles.push(clean[0].roles, clean[1].roles);
    defRoles.length = 0;
    defRoles.push(clean[0].defRoles, clean[1].defRoles);
    tactics.length = 0;
    tactics.push(clean[0].tactics, clean[1].tactics);
    teamIds[0] = clean[0].id;
    teamIds[1] = clean[1].id;
  }
  function startingXI(side, ids) {
    const squad = squads[side];
    if (ids === undefined) return squad.slice(0, 11);
    if (!Array.isArray(ids) || ids.length !== 11 || new Set(ids).size !== 11)
      throw new Error('Select eleven different players for ' + names[side]);
    return Array.from(ids, (id, i) => {
      const player = squad.find((p) => p.playerId === id);
      if (!player || (i === 0) !== player.positions.includes('GK'))
        throw new Error('Invalid selection for ' + names[side] + ' in slot ' + (i + 1));
      return player;
    });
  }
  const api = {
    names,
    formations,
    squads,
    roles,
    defRoles,
    tactics,
    startingXI,
    teamIds,
    curatedTeam,
    templates,
    setTeams,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchSquads = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
