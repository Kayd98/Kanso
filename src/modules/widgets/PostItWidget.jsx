import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useKansoStore } from '../../store/useKansoStore';
import './PostItWidget.css';

export function PostItWidget() {
  const showPostIt = useKansoStore((s) => s.showPostIt);
  const postItText = useKansoStore((s) => s.postItText);
  const setPostItText = useKansoStore((s) => s.setPostItText);
  const togglePostIt = useKansoStore((s) => s.togglePostIt);

  const noteRef = useRef(null);
  const dragStateRef = useRef(null);
  const [position, setPosition] = useState(null); // { left, top } tras arrastrar

  useEffect(() => {
    const handlePointerMove = (event) => {
      const drag = dragStateRef.current;
      if (!drag) return;

      const maxLeft = Math.max(16, window.innerWidth - drag.width - 16);
      const maxTop = Math.max(16, window.innerHeight - drag.height - 16);
      const nextLeft = Math.min(maxLeft, Math.max(16, event.clientX - drag.offsetX));
      const nextTop = Math.min(maxTop, Math.max(16, event.clientY - drag.offsetY));

      setPosition({ left: nextLeft, top: nextTop });
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  if (!showPostIt) return null;

  const handleHeaderPointerDown = (event) => {
    if (event.target.closest('button')) return;
    const rect = noteRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragStateRef.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  const inlineStyle = position
    ? { left: `${position.left}px`, top: `${position.top}px`, bottom: 'auto' }
    : undefined;

  return (
    <section
      ref={noteRef}
      className="postit-widget kanso-hud-interactive"
      style={inlineStyle}
      aria-label="Post-it de idea rápida"
    >
      <header
        className="postit-header"
        onPointerDown={handleHeaderPointerDown}
        title="Arrastra para mover"
      >
        <span className="postit-overline">IDEA RÁPIDA</span>
        <button
          type="button"
          className="postit-close-btn"
          onClick={togglePostIt}
          aria-label="Cerrar post-it"
          title="Ocultar post-it"
        >
          <X size={13} />
        </button>
      </header>

      <textarea
        className="postit-textarea kanso-scroll"
        placeholder="Escribe sin ordenar..."
        value={postItText}
        onChange={(e) => setPostItText(e.target.value)}
        aria-label="Nota rápida"
      />
    </section>
  );
}
