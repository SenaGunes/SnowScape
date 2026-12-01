import { useEffect, useRef } from 'react';
import { GUIDE_STEPS, type GuideStep } from '../../shared/onboarding';
import type { ThemePalette } from '../themes/themes';
import logoUrl from '../../build/icon.png';

const lessons: Record<GuideStep, readonly [string, string]> = {
  create: ['İlk kar topun', 'Sağ alttaki Kar Topu düğmesine bas.'],
  grow: ['Kar topunu büyüt', 'Kar topunu tutup karın üzerinde biraz sürükle ve bırak.'],
  delete: ['Kar topunu kaldır', 'Topa sağ tıkla, ardından Kar topunu sil’i seç. Karı zemine döner.'],
  stack: ['Bir kardan adam yap', 'Küçük topu kaldır. Büyük topun üstüne getirip hizalama halkasını görünce bırak.'],
  outfit: ['Bir kıyafet seç', 'Kıyafet sekmesinden atkı, kazak veya mont gibi bir parça seç.'],
  color: ['Renkleri değiştir', 'Renk ve desen sekmesinden kıyafet, düğme veya aksesuar rengini seç.'],
  accessory: ['Bir aksesuar ekle', 'Aksesuar sekmesinden kardan adamına bir eşya seç.'],
  settings: ['Ayarları aç', 'Sağ alttaki Ayarlar simgesine tıkla.'],
  'plow-on': ['Kar küreme aracını aç', 'Kar ve Fizik bölümünde Kar Küreme Aracı sayısını artır.'],
  'plow-off': ['Kar küreme aracını kapat', 'Aynı ayarı sıfıra indir.'],
  tree: ['Bir çamı salla', 'Halkanın gösterdiği çama tıkla veya kısa bir hareketle salla.'],
  roof: ['Çatı karını düşür', 'İşaretli evin karlı çatısına tıkla.'],
  gift: ['Hediyeyi aç', 'Meydandaki örnek hediyeye tıkla. Noel Baba normal oyunda hediyeleri buraya bırakır.'],
  ornament: ['Meydan ağacını süsle', 'Ağaç süsleri simgesinden bir süs seç. İşaretli dala tıkla veya süsü oraya sürükle.'],
  collection: ['Koleksiyondan bir öğe kullan', 'Kış koleksiyonunu aç, Köy sekmesine geç ve örnek sokak lambasını etkinleştir.'],
  weather: ['Sıcaklık ve konum', 'Sıcaklık simgesine tıkla ve bir hava modu seç. Konumunu rehberden sonra elle veya izin vererek ayarlayabilirsin.'],
  profile: ['Performans profilini seç', 'Ayarlar → Sistem bölümünde Düşük, Dengeli veya Yüksek profiline tıkla.'],
  pause: ['Sahneyi duraklat', 'Sağ alttaki Duraklat simgesine tıkla.'],
  resume: ['Sahneye dön', 'Sağ alttaki Devam Et simgesine tıkla.']
};

export type GuideBounds = { x: number; y: number; width: number; height: number };

export function Onboarding({ step, theme, getTarget, onStart, onSkip, onClose, onNavigate }: {
  step: GuideStep | 'welcome';
  theme: ThemePalette;
  getTarget: (step: GuideStep) => GuideBounds | undefined;
  onStart: () => void;
  onSkip: () => void;
  onClose: () => void;
  onNavigate: (direction: -1 | 1) => void;
}) {
  const highlight = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step === 'welcome') return;
    const ring = highlight.current;
    if (!ring) return;
    if (step === 'plow-on' || step === 'plow-off') {
      document.querySelector('.plow-count input')?.scrollIntoView({ block: 'nearest' });
    }
    const update = () => {
      const bounds = getTarget(step);
      ring.hidden = !bounds;
      if (!bounds) return;
      ring.style.left = `${bounds.x}px`;
      ring.style.top = `${bounds.y}px`;
      ring.style.width = `${bounds.width}px`;
      ring.style.height = `${bounds.height}px`;
    };
    update();
    const timer = window.setInterval(update, 100);
    return () => window.clearInterval(timer);
  }, [getTarget, step]);

  const number = step === 'welcome' ? 0 : GUIDE_STEPS.indexOf(step) + 1;
  const [title, instruction] = step === 'welcome' ? ["SnowScape'e hoş geldin!", 'Masaüstündeki kış dünyasını birkaç kısa adımda dene.'] : lessons[step];
  return <>
    {step !== 'welcome' && <div ref={highlight} className="guide-highlight" aria-hidden="true" hidden />}
    <section className="guide-card interactive-ui" aria-label="SnowScape kullanım rehberi" data-guide-step={step}
      onKeyDown={(event) => { if (event.key === 'Escape') (step === 'welcome' ? onSkip : onClose)(); }}
      style={{ '--guide-accent': theme.uiAccent, '--guide-text': theme.uiText } as React.CSSProperties}>
      {step !== 'welcome' && <button type="button" className="guide-close icon-close-btn" onClick={onClose}
        aria-label="Rehberi kapat" title="Rehberi kapat">×</button>}
      {step === 'welcome' && <img className="guide-logo" src={logoUrl} alt="" width={48} height={48} />}
      {step !== 'welcome' && <div className="guide-progress"><span>Deneme alanı</span><span>{number}/{GUIDE_STEPS.length}</span></div>}
      <div aria-live="polite">
        <h2>{title}</h2>
        <p>{instruction}</p>
      </div>
      <div className="guide-actions">
        {step === 'welcome' ? <>
          <button type="button" className="guide-primary" onClick={onStart}>Kış dünyasını keşfet</button>
          <button type="button" onClick={onSkip}>Şimdilik atla</button>
        </> : <>
          <button type="button" disabled={number === 1} onClick={() => onNavigate(-1)}>Geri</button>
          <button type="button" onClick={() => onNavigate(1)}>Adımı atla</button>
          <button type="button" className="guide-primary" onClick={() => onNavigate(1)}>
            {number === GUIDE_STEPS.length ? 'Bitir' : 'İleri'}
          </button>
        </>}
      </div>
    </section>
  </>;
}
