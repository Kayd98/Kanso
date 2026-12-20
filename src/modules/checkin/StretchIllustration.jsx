export function StretchIllustration({ exerciseId }) {
  return (
    <div className="stretch-illustration-card" aria-hidden="true">
      <svg
        viewBox="0 0 100 100"
        className="stretch-illustration-svg"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {exerciseId === 'reach-up' && (
          <>
            {/* Flechas suaves de movimiento lateral */}
            <path d="M24 44 C20 50, 20 58, 24 64" strokeWidth="2" opacity="0.45" />
            <path d="M76 44 C80 50, 80 58, 76 64" strokeWidth="2" opacity="0.45" />
            {/* Cabeza y brazos arriba */}
            <circle cx="50" cy="30" r="6.5" />
            <path d="M35 16 L43 34 L50 39 L57 34 L65 16" />
            {/* Torso y piernas */}
            <path d="M50 39 L50 61" />
            <path d="M50 61 L42 84" />
            <path d="M50 61 L58 84" />
          </>
        )}

        {exerciseId === 'shoulders' && (
          <>
            {/* Arcos suaves sobre los hombros */}
            <path d="M25 36 A 12 12 0 0 1 39 30" strokeWidth="2" opacity="0.45" />
            <path d="M75 36 A 12 12 0 0 0 61 30" strokeWidth="2" opacity="0.45" />
            {/* Cabeza ligeramente inclinada */}
            <circle cx="53" cy="28" r="6.5" />
            {/* Hombros y brazos sueltos */}
            <path d="M32 45 Q50 40 68 45" />
            <path d="M32 45 L30 62" />
            <path d="M68 45 L70 62" />
            {/* Torso y piernas */}
            <path d="M50 42 L50 63" />
            <path d="M50 63 L43 84" />
            <path d="M50 63 L57 84" />
          </>
        )}

        {exerciseId === 'torso-twist' && (
          <>
            {/* Arco de giro suave */}
            <path d="M26 52 Q50 60 74 52" strokeWidth="2" opacity="0.45" />
            {/* Cabeza */}
            <circle cx="50" cy="27" r="6.5" />
            {/* Brazos abiertos girando */}
            <path d="M26 42 L50 44 L72 48" />
            {/* Torso y piernas */}
            <path d="M50 36 L50 62" />
            <path d="M50 62 L41 84" />
            <path d="M50 62 L59 84" />
          </>
        )}

        {exerciseId === 'shake-breathe' && (
          <>
            {/* Onditas de sacudida suave */}
            <path d="M24 54 L20 58 L24 62" strokeWidth="2" opacity="0.45" />
            <path d="M76 54 L80 58 L76 62" strokeWidth="2" opacity="0.45" />
            {/* Cabeza */}
            <circle cx="50" cy="27" r="6.5" />
            {/* Brazos relajados */}
            <path d="M50 40 L31 54" />
            <path d="M50 40 L69 54" />
            {/* Torso y paso ligero */}
            <path d="M50 36 L50 61" />
            <path d="M50 61 L39 83" />
            <path d="M50 61 L62 81" />
          </>
        )}
      </svg>
    </div>
  );
}
