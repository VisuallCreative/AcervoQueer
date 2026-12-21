import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, SkipForward, Volume2, VolumeX } from 'lucide-react';
import {
  CUTSCENE_DURATION_MS,
  CutsceneAct,
  getCutsceneAct,
  getCutsceneProgress,
} from '../utils/launchCutscene';
import {
  CutsceneAudioEngine,
  CutsceneAudioStatus,
  createCutsceneAudioEngine,
} from '../utils/cutsceneAudio';

interface LaunchCutsceneProps {
  onComplete: () => void;
  isPreview?: boolean;
}

const SPECTRUM_COLORS = [
  '#f43f5e',
  '#fb923c',
  '#facc15',
  '#34d399',
  '#38bdf8',
  '#60a5fa',
  '#a855f7',
];

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
  phase: number;
}

export function LaunchCutscene({ onComplete, isPreview = false }: LaunchCutsceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<CutsceneAudioEngine | null>(null);
  const completedRef = useRef(false);
  const [act, setAct] = useState<CutsceneAct>('awakening');
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [audioStatus, setAudioStatus] = useState<CutsceneAudioStatus>('blocked');

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    audioRef.current?.playConfirm();
    audioRef.current?.dispose(420);
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 520);
  }, [onComplete]);

  // Initialize cinematic Web Audio soundtrack
  useEffect(() => {
    const engine = createCutsceneAudioEngine((nextStatus) => {
      setAudioStatus(nextStatus);
    });
    audioRef.current = engine;
    setAudioStatus(engine.getStatus());
    void engine.startOrResume();

    return () => {
      engine.dispose(260);
      if (audioRef.current === engine) {
        audioRef.current = null;
      }
    };
  }, []);

  // Trigger musical cue on each act transition
  useEffect(() => {
    audioRef.current?.playAct(act);
  }, [act]);

  // Unlock audio automatically on first user gesture when browser blocks autoplay
  useEffect(() => {
    if (audioStatus !== 'blocked') return;

    const handleGesture = (event: Event) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-audio-toggle="true"]')
      ) {
        return;
      }
      void audioRef.current?.startOrResume();
    };

    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture);
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, [audioStatus]);

  const handleToggleAudio = useCallback(() => {
    void audioRef.current?.toggleMute();
  }, []);

  // Timeline driver (honors prefers-reduced-motion)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setAct('welcome');
      setProgress(100);
      return;
    }

    const startMs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (completedRef.current) return;
      const elapsed = now - startMs;
      setAct(getCutsceneAct(elapsed));
      setProgress(getCutsceneProgress(elapsed, CUTSCENE_DURATION_MS));

      if (elapsed >= CUTSCENE_DURATION_MS) {
        finish();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [finish]);

  // Escape key to skip cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finish]);

  // Subtle GPU-friendly pride starfield / bokeh canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = width < 640 ? 42 : 76;
    const sparkles: Sparkle[] = Array.from({ length: count }, (_, idx) => {
      const tinted = idx % 3 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.18 - Math.random() * 0.42,
        radius: tinted ? 1.8 + Math.random() * 2.4 : 0.8 + Math.random() * 1.4,
        alpha: tinted ? 0.25 + Math.random() * 0.45 : 0.2 + Math.random() * 0.4,
        color: tinted ? SPECTRUM_COLORS[idx % SPECTRUM_COLORS.length] : '#e0f2fe',
        phase: Math.random() * Math.PI * 2,
      };
    });

    let rafId = 0;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const s of sparkles) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -16) {
          s.y = height + 16;
          s.x = Math.random() * width;
        }
        if (s.x < -16) s.x = width + 16;
        if (s.x > width + 16) s.x = -16;

        const twinkle = 0.65 + 0.35 * Math.sin(t * 0.002 + s.phase);
        const a = s.alpha * twinkle;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = a;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = s.radius > 1.7 ? 14 : 4;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Abertura oficial do Acervo Queer"
      data-audio-status={audioStatus}
      data-act={act}
      className={`fixed inset-0 z-50 bg-[#03060f] text-[#f4f7fb] flex flex-col items-center justify-center overflow-hidden select-none transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Animated starfield & pride bokeh */}
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 pointer-events-none" />

      {/* Atmospheric aurora layers */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
          act === 'awakening' ? 'opacity-40' : 'opacity-90'
        }`}
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 45% at 50% 50%, rgba(56, 189, 248, 0.2), transparent 68%), radial-gradient(ellipse 50% 38% at 22% 78%, rgba(168, 85, 247, 0.16), transparent 68%), radial-gradient(ellipse 46% 36% at 80% 24%, rgba(244, 63, 94, 0.12), transparent 68%)',
        }}
      />

      {/* Welcome bloom flash */}
      {act === 'welcome' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 cutscene-bloom"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(224, 242, 254, 0.26) 0%, rgba(56, 189, 248, 0.14) 26%, rgba(168, 85, 247, 0.08) 48%, transparent 72%)',
          }}
        />
      )}

      {/* Horizon spectrum beam */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 mx-auto top-1/2 -mt-[1px] w-[92vw] max-w-4xl h-[2px] rounded-full spectrum-rule origin-center cutscene-beam transition-opacity duration-700 ${
          act === 'awakening' ? 'opacity-95' : 'opacity-20'
        }`}
      />

      {/* Sound & Skip controls (always visible) */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        {isPreview && (
          <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-white/[0.08] border border-sky-200/20 text-[11px] font-medium text-[#bae6fd]">
            Prévia
          </span>
        )}
        {audioStatus !== 'unsupported' && (
          <button
            type="button"
            data-audio-toggle="true"
            onClick={handleToggleAudio}
            aria-pressed={audioStatus === 'active'}
            aria-label={
              audioStatus === 'active'
                ? 'Silenciar som da abertura'
                : 'Ativar som da abertura'
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium backdrop-blur-md transition-all ${
              audioStatus === 'blocked'
                ? 'bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 border-[#38bdf8]/45 text-[#e0f2fe]'
                : 'bg-white/[0.08] hover:bg-white/[0.16] border-white/15 text-[#dbeafe] hover:text-white'
            }`}
          >
            {audioStatus === 'active' ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#7dd3fc]" aria-hidden="true" />
                <span>Som</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ativar som</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={finish}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs font-medium text-[#dbeafe] hover:text-white backdrop-blur-md transition-all"
        >
          <span>Pular</span>
          <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Center stage */}
      <div className="relative z-10 w-full max-w-3xl px-6 text-center min-h-[260px] flex flex-col items-center justify-center">
        {act === 'awakening' && (
          <div key="awakening" className="space-y-4 cutscene-reveal">
            <span
              aria-hidden="true"
              className="inline-block text-5xl sm:text-6xl text-[#38bdf8] drop-shadow-[0_0_28px_rgba(56,189,248,0.85)] cutscene-halo"
            >
              𖤐
            </span>
            <p className="text-xs sm:text-sm tracking-[0.28em] uppercase text-[#9db0cb]">
              Chegou a hora
            </p>
          </div>
        )}

        {act === 'brand' && (
          <div key="brand" className="space-y-4 cutscene-reveal">
            <p className="text-4xl sm:text-5xl text-[#38bdf8] drop-shadow-[0_0_32px_rgba(56,189,248,0.75)]" aria-hidden="true">
              𖤐
            </p>
            <h1 className="font-serif text-5xl sm:text-7xl font-semibold tracking-tight text-[#f4f7fb] drop-shadow-[0_12px_40px_rgba(2,6,23,0.9)]">
              Acervo Queer
            </h1>
            <div className="mx-auto w-28 h-[2px] rounded-full spectrum-rule opacity-95" aria-hidden="true" />
            <p className="text-xs sm:text-sm tracking-[0.24em] uppercase text-[#bae6fd]">
              Cinema e séries LGBTQIAPN+
            </p>
          </div>
        )}

        {act === 'manifesto' && (
          <div key="manifesto" className="space-y-5 cutscene-reveal">
            <h1 className="font-serif text-4xl sm:text-6xl font-medium leading-[1.12] tracking-tight text-[#f4f7fb]">
              As cortinas se abriram.
            </h1>
            <p className="text-base sm:text-xl text-[#c5d4e8] leading-relaxed max-w-xl mx-auto">
              Histórias feitas para ver, sentir e pertencer — reunidas em um só lugar.
            </p>
          </div>
        )}

        {act === 'welcome' && (
          <div key="welcome" className="space-y-6 cutscene-reveal">
            <p className="text-xs sm:text-sm tracking-[0.24em] uppercase text-[#7dd3fc]">
              Estreia oficial
            </p>
            <h1 className="font-serif text-4xl sm:text-6xl font-semibold leading-[1.08] tracking-tight text-[#f4f7fb]">
              Bem-vinde ao Acervo Queer <span aria-hidden="true">🏳️‍🌈</span>
            </h1>
            <p className="text-sm sm:text-base text-[#b8c9e0] max-w-md mx-auto leading-relaxed">
              Seu novo catálogo de filmes e séries está oficialmente aberto.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={finish}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-sm font-semibold shadow-[0_14px_40px_-8px_rgba(56,189,248,0.55)] hover:bg-white transition-all active:scale-[0.98]"
              >
                Entrar no Acervo
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom progress hairline */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 left-0 right-0 h-[3px] bg-white/[0.08]"
      >
        <div
          className="h-full spectrum-rule transition-[width] duration-75 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
