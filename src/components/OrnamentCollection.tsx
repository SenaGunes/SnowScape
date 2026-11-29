import { useEffect, useRef } from 'react';
import { ORNAMENT_COUNT, ORNAMENT_LABELS, type OrnamentCollection as Collection } from '../../shared/ornaments';
import { drawOrnament } from '../engine/ornamentArt';

function OrnamentPreview({ id }: { id: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 34, 30);
    drawOrnament(ctx, id, 17, 15, 1.6);
  }, [id]);
  return <canvas ref={ref} width={34} height={30} aria-hidden="true" />;
}

interface Props {
  collection: Collection;
  selected: number | null;
  onSelect: (id: number | null) => void;
  onDrag: (item: { id: number; x: number; y: number } | null) => void;
  onClose: () => void;
}

export function OrnamentCollection({ collection, selected, onSelect, onDrag, onClose }: Props) {
  const placed = collection.placed.filter((id) => id !== null).length;
  return (
    <section className="glass-panel interactive-ui ornament-panel" aria-label="Ağaç süsleri">
      <header className="panel-header">
        <h2 className="panel-title">Ağaç süsleri · {placed}/{ORNAMENT_COUNT}</h2>
        <button className="icon-close-btn" aria-label="Koleksiyonu kapat" onClick={onClose}>×</button>
      </header>
      {collection.unlocked.length ? (
        <div className="ornament-grid">
          {collection.unlocked.map((id) => {
            const installed = collection.placed.includes(id);
            const label = ORNAMENT_LABELS[id % ORNAMENT_LABELS.length];
            return <button key={id} type="button" className="chip-btn" disabled={installed}
              aria-pressed={selected === id} aria-label={label + (installed ? ' · Ağaçta' : '')}
              onClick={() => { if (!installed) onSelect(id); }}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                onSelect(id);
                onDrag({ id, x: event.clientX, y: event.clientY });
                if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
              }}>
              <OrnamentPreview id={id} />
              <span>{label}</span>
            </button>;
          })}
        </div>
      ) : <p>Noel Baba’nın bıraktığı hediyeleri açarak süs topla.</p>}
      {selected !== null && <p role="status">Süsü ağacın üzerindeki işaretli bir dala bırak veya dala tıkla.</p>}
    </section>
  );
}
