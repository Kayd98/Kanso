export const AMBIENCES = [
  {
    id: 'brown-noise',
    label: 'Ruido marrón',
    description: 'Grave y continuo',
  },
  {
    id: 'soft-rain',
    label: 'Lluvia suave',
    description: 'Textura ligera',
  },
  {
    id: 'subtle-wind',
    label: 'Viento sutil',
    description: 'Flujo pausado',
  },
  {
    id: 'silence',
    label: 'Silencio',
    description: 'Sin ambiente',
  },
];

export const AMBIENCE_MAP = Object.fromEntries(
  AMBIENCES.map((ambience) => [ambience.id, ambience])
);
