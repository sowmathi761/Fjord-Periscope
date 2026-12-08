/**
 * G0921: Fjord Periscope - Core Project Configuration & Constants
 */
(function (FP) {
  FP.CONFIG = {
    TITLE: 'G0921: Fjord Periscope',
    LOGICAL_WIDTH: 1200,
    LOGICAL_HEIGHT: 720,
    MAX_LIGHT_BOUNCES: 12,
    FRICTION_STATES: {
      HIGH: 'HIGH',
      ZERO: 'ZERO',
    },
    LEVEL_COUNT: 4,
    COLORS: {
      BG_DEEP: '#061524',
      BG_MID: '#0c2740',
      ICE_LIGHT: '#dff4ff',
      ICE_MID: '#8fd0f2',
      ICE_DARK: '#3b7ea3',
      BEAM_CORE: '#e9ffff',
      BEAM_GLOW: '#38bdf8',
      SAFE_CORRIDOR: '#2dd4bf',
      DANGER: '#fb7185',
      AMBER: '#fbbf24',
    },
  };
})((window.FjordPeriscope = window.FjordPeriscope || {}));
