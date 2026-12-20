export const ENERGY_OPTIONS = [
  {
    id: 'very-low',
    label: 'Muy baja',
    note: 'Hoy toca ir con suavidad. Un bloque corto es más que suficiente.',
  },
  {
    id: 'low',
    label: 'Baja',
    note: 'Empezar despacio también cuenta como avanzar.',
  },
  {
    id: 'stable',
    label: 'Estable',
    note: 'Buen ritmo base para enfocarte en un paso cada vez.',
  },
  {
    id: 'high',
    label: 'Alta',
    note: 'Aprovecha la inercia sin sobrecargarte: mantén un solo bloque activo.',
  },
];

export const BODY_NEED_OPTIONS = [
  {
    id: 'water',
    label: 'Agua',
    hint: 'Si puedes, acércate un vaso de agua antes de empezar. Aquí te espero.',
  },
  {
    id: 'food',
    label: 'Comida',
    hint: 'Un bocado rápido ayuda mucho a sostener el foco.',
  },
  {
    id: 'rest',
    label: 'Descanso',
    hint: 'Aunque sea cerrar los ojos un minuto: descansar también es cuidar tu sesión.',
  },
  {
    id: 'fine',
    label: 'Estoy bien',
    hint: null,
  },
];

export const MOVEMENT_OPTIONS = [
  { id: 'active', label: 'Vengo activo' },
  { id: 'activate', label: 'Activar cuerpo (2 min)' },
];

export const STRETCH_EXERCISES = [
  {
    id: 'reach-up',
    duration: 30,
    title: 'Estirar al techo',
    instruction: 'Ponte de pie y estira los brazos al techo mientras respiras hondo.',
    speech: 'Ponte de pie y estira los brazos hacia el techo mientras respiras hondo.',
  },
  {
    id: 'shoulders',
    duration: 30,
    title: 'Soltar hombros y cuello',
    instruction:
      'Haz círculos suaves con los hombros hacia atrás e inclina la cabeza a cada lado.',
    speech:
      'Ahora haz círculos suaves con los hombros hacia atrás y suelta el cuello con calma.',
  },
  {
    id: 'torso-twist',
    duration: 30,
    title: 'Rotación suave',
    instruction:
      'Gira el torso despacio a izquierda y derecha dejando los brazos relajados.',
    speech:
      'Gira suavemente el torso de un lado a otro, dejando caer los brazos sin tensión.',
  },
  {
    id: 'shake-breathe',
    duration: 30,
    title: 'Activar y respirar',
    instruction:
      'Sacude suavemente manos y piernas y termina con una respiración profunda.',
    speech:
      'Por último, sacude suavemente manos y piernas y haz una última respiración profunda.',
  },
];

export const TOTAL_ACTIVATION_SECONDS = 120;
