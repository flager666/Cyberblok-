import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeJoystickVector,
  HAPTIC_PATTERNS,
  isPointerWithinButtonBounds,
  markTouchActionExecuted,
  triggerTouchHaptic,
} from '../game/touchControls';
import { t } from '../i18n';

interface MobileTouchControlsProps {
  /** 'physical' = 3D exploration (Action + Sprint + Camera); 'cyberspace' = Act IV shooter (EMP Bomb) */
  mode: 'physical' | 'cyberspace';
  /** Called immediately on pointer move/release with normalized vector [-1, 1] */
  onMoveVector: (x: number, y: number) => void;
  /** Primary action button callback (returns false when no interactable/charge was triggered) */
  onPrimaryAction: () => boolean | void;
  /** Label shown above/on the primary action button when a nearby target or bomb is available */
  actionHint?: string | null;
  /** Show the hint as a bubble over the action button (off where a status bar shows the target). */
  showActionHint?: boolean;
  /** Whether the primary action button currently has an active target or charge */
  actionReady?: boolean;
  /** Optional sprint hold callback (physical exploration only) */
  onSprintChange?: (sprinting: boolean) => void;
  /** Optional secondary camera toggle button (physical exploration only) */
  onToggleCamera?: () => void;
  /** Current camera mode label for the toggle button */
  cameraMode?: 'tpp' | 'iso';
  /** Optional custom accent hex for nearby interactable */
  accentHex?: string;
}

const MAX_JOYSTICK_RADIUS = 42;

export function MobileTouchControls({
  mode,
  onMoveVector,
  onPrimaryAction,
  actionHint = null,
  showActionHint = true,
  actionReady = true,
  onSprintChange,
  onToggleCamera,
  cameraMode = 'tpp',
  accentHex = '#38bdf8',
}: MobileTouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const actionBtnRef = useRef<HTMLButtonElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeActionPointerIdRef = useRef<number | null>(null);
  const activeSprintPointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);
  const [actionPressed, setActionPressed] = useState(false);
  const [sprintHeld, setSprintHeld] = useState(false);
  const [hapticPulse, setHapticPulse] = useState(false);
  const lastPointerActionAtRef = useRef<number>(0);
  const pressTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const resetJoystick = useCallback(() => {
    activePointerIdRef.current = null;
    activeActionPointerIdRef.current = null;
    activeSprintPointerIdRef.current = null;
    setJoystickActive(false);
    setActionPressed(false);
    setSprintHeld(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
    onSprintChange?.(false);
  }, [onMoveVector, onSprintChange]);

  useEffect(() => {
    window.addEventListener('blur', resetJoystick);
    return () => {
      window.removeEventListener('blur', resetJoystick);
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      onMoveVector(0, 0);
      onSprintChange?.(false);
    };
  }, [resetJoystick, onMoveVector, onSprintChange]);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const padW = padRef.current?.getBoundingClientRect().width ?? 124;
      const dynamicRadius = Math.max(34, Math.min(MAX_JOYSTICK_RADIUS, padW * 0.34));
      const vec = computeJoystickVector(dx, dy, dynamicRadius, 0.12);
      setKnobOffset({ x: vec.knobX, y: vec.knobY });
      onMoveVector(vec.x, vec.y);
    },
    [onMoveVector]
  );

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== null) return;
    const pad = padRef.current;
    if (!pad) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = pad.getBoundingClientRect();
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    activePointerIdRef.current = e.pointerId;
    setJoystickActive(true);
    try {
      pad.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleJoystickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      padRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
    resetJoystick();
  };

  const isCyber = mode === 'cyberspace';

  const executePrimaryAction = useCallback(
    (fromTouchPointer: boolean) => {
      if (fromTouchPointer && !isCyber) {
        // Arm ghost-click guard BEFORE mounting any dialogue or modal underneath the user's thumb
        markTouchActionExecuted();
      }

      const executed = onPrimaryAction();
      const didInteract = executed !== undefined ? Boolean(executed) : actionReady;

      if (didInteract) {
        triggerTouchHaptic(isCyber ? HAPTIC_PATTERNS.emp : HAPTIC_PATTERNS.interact);
        setHapticPulse(true);
        if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = window.setTimeout(() => {
          pulseTimerRef.current = null;
          setHapticPulse(false);
        }, 220);
      }
    },
    [onPrimaryAction, actionReady, isCyber]
  );

  const handlePrimaryPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (isCyber) {
      // Act IV arcade shooter: EMP triggers immediately on press (no modal opens under thumb)
      lastPointerActionAtRef.current = performance.now();
      setActionPressed(true);
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = window.setTimeout(() => {
        pressTimerRef.current = null;
        setActionPressed(false);
      }, 150);
      executePrimaryAction(true);
      return;
    }

    // Physical 3D exploration: visually depress on pointerdown, fire interaction on pointerup
    // so dialogues/modals never mount underneath an actively pressed finger.
    if (activeActionPointerIdRef.current !== null) return;
    activeActionPointerIdRef.current = e.pointerId;
    setActionPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
  };

  const handlePrimaryPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isCyber) return;
    if (activeActionPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    activeActionPointerIdRef.current = null;
    setActionPressed(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }

    const rect = actionBtnRef.current?.getBoundingClientRect();
    const hasCoords = e.clientX !== 0 || e.clientY !== 0;
    const insideButton =
      !rect || !hasCoords || isPointerWithinButtonBounds(e.clientX, e.clientY, rect, 18);

    lastPointerActionAtRef.current = performance.now();
    if (insideButton) {
      executePrimaryAction(true);
    }
  };

  const handlePrimaryPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeActionPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    activeActionPointerIdRef.current = null;
    setActionPressed(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
  };

  const handlePrimaryClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (performance.now() - lastPointerActionAtRef.current < 450) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    setActionPressed(true);
    if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      setActionPressed(false);
    }, 150);
    executePrimaryAction(e.detail !== 0);
  };

  const handleSprintPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activeSprintPointerIdRef.current !== null) return;
    activeSprintPointerIdRef.current = e.pointerId;
    setSprintHeld(true);
    triggerTouchHaptic(HAPTIC_PATTERNS.uiTap);
    onSprintChange?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
  };

  const handleSprintPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeSprintPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    activeSprintPointerIdRef.current = null;
    setSprintHeld(false);
    onSprintChange?.(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
  };

  return (
    <div
      data-testid="mobile-touch-controls"
      style={{
        paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
      }}
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none select-none flex items-end justify-between sm:px-6 sm:pb-6"
    >
      {/* Bottom-Left: Translucent Virtual Analog Joystick */}
      <div className="pointer-events-auto flex flex-col items-center gap-1">
        <div
          ref={padRef}
          data-testid="touch-joystick"
          role="application"
          aria-label={t('Wirtualny joystick ruchu')}
          onPointerDown={handleJoystickDown}
          onPointerMove={handleJoystickMove}
          onPointerUp={handleJoystickUp}
          onPointerCancel={handleJoystickUp}
          className={`relative w-[104px] h-[104px] sm:w-[124px] sm:h-[124px] rounded-full touch-none flex items-center justify-center transition-colors ${
            joystickActive
              ? 'bg-[#07131f]/65 border-2 border-[#38bdf8]/90 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
              : 'bg-[#070d14]/45 border border-[#38bdf8]/45'
          }`}
        >
          {/* Subtle inner deadzone ring & directional axis marks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3.5 sm:inset-4 rounded-full border border-dashed border-[#38bdf8]/25"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 124 124"
            className="pointer-events-none absolute inset-0 w-full h-full text-[#7dd3fc]/45"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M62 11l4 6h-8l4-6z" fill="currentColor" stroke="none" />
            <path d="M62 113l4-6h-8l4 6z" fill="currentColor" stroke="none" />
            <path d="M11 62l6-4v8l-6-4z" fill="currentColor" stroke="none" />
            <path d="M113 62l-6-4v8l6-4z" fill="currentColor" stroke="none" />
          </svg>

          {/* Movable translucent thumbstick puck (compositor transform only) */}
          <div
            data-testid="touch-joystick-knob"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`pointer-events-none w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 flex items-center justify-center transition-colors ${
              joystickActive
                ? 'bg-[#38bdf8]/55 border-[#e0f2fe] shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                : 'bg-[#38bdf8]/28 border-[#7dd3fc]/80'
            }`}
          >
            <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#e0f2fe]/80" />
          </div>
        </div>
        <span className="pointer-events-none text-[9px] sm:text-[10px] font-mono tracking-widest text-slate-300/80 uppercase">
          {t('RUCH')}
        </span>
      </div>

      {/* Bottom-Right: Translucent Action Button (+ Sprint + Camera Toggle in Physical 3D) */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
        {actionHint && showActionHint && (
          <div
            data-testid="touch-action-hint"
            className="pointer-events-none max-w-[200px] sm:max-w-[240px] line-clamp-2 phone-land:line-clamp-1 break-words px-2 py-1 sm:px-2.5 bg-[#070d14]/88 border border-[#38bdf8]/60 text-[11px] sm:text-xs leading-snug font-mono text-slate-100 text-right"
          >
            {t(actionHint)}
          </div>
        )}

        <div className="flex items-end gap-2 sm:gap-2.5">
          {!isCyber && onToggleCamera && (
            <button
              type="button"
              data-testid="touch-camera-btn"
              aria-label={t('Przełącz widok kamery')}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerTouchHaptic(HAPTIC_PATTERNS.uiTap);
                onToggleCamera();
              }}
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full touch-none bg-[#070d14]/55 hover:bg-[#0d1c2b]/75 active:scale-95 border border-slate-500/65 text-slate-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 text-[#7dd3fc]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M4 8h3l2-2h6l2 2h3v10H4V8z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
              <span className="text-[8px] font-mono tracking-wider text-slate-300 leading-none mt-0.5 uppercase">
                {cameraMode === 'tpp' ? 'TPP' : 'ISO'}
              </span>
            </button>
          )}

          {!isCyber && onSprintChange && (
            <button
              type="button"
              data-testid="touch-sprint-btn"
              aria-label={t('Przytrzymaj, aby biec')}
              aria-pressed={sprintHeld}
              onPointerDown={handleSprintPointerDown}
              onPointerUp={handleSprintPointerUp}
              onPointerCancel={handleSprintPointerUp}
              className={`w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full touch-none border-2 flex flex-col items-center justify-center transition-transform cursor-pointer ${
                sprintHeld
                  ? 'scale-95 bg-amber-500/40 border-amber-300 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.45)]'
                  : 'scale-100 bg-[#070d14]/55 border-slate-500/70 text-slate-200'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13 4l4 4-4 4" />
                <path d="M7 4l4 4-4 4" />
                <path d="M5 18h14" />
              </svg>
              <span className="text-[9px] font-mono font-bold tracking-wider leading-none mt-0.5">
                {t('BIEG')}
              </span>
            </button>
          )}

          <button
            ref={actionBtnRef}
            type="button"
            data-testid="touch-action-btn"
            data-haptic-pulse={hapticPulse ? 'true' : 'false'}
            aria-label={isCyber ? t('Użyj bomby EMP') : actionHint ? t('Interakcja: {0}', actionHint) : t('Przycisk akcji')}
            onPointerDown={handlePrimaryPointerDown}
            onPointerUp={handlePrimaryPointerUp}
            onPointerCancel={handlePrimaryPointerCancel}
            onClick={handlePrimaryClick}
            style={
              actionReady && !isCyber
                ? { borderColor: accentHex }
                : undefined
            }
            className={`relative w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-full touch-none border-2 flex flex-col items-center justify-center transition-transform cursor-pointer ${
              actionPressed ? 'scale-95' : 'scale-100'
            } ${
              isCyber
                ? actionReady
                  ? 'bg-amber-500/35 border-amber-400 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.38)]'
                  : 'bg-[#070d14]/45 border-slate-600/60 text-slate-400'
                : actionReady
                  ? 'bg-[#0b2336]/70 border-[#38bdf8] text-white shadow-[0_0_26px_rgba(56,189,248,0.42)]'
                  : 'bg-[#070d14]/45 border-slate-600/60 text-slate-400'
            }`}
          >
            {hapticPulse && (
              <span
                aria-hidden="true"
                className="pointer-events-none motion-reduce:hidden absolute inset-0 rounded-full border-2 border-[#7dd3fc]/80 animate-ping"
              />
            )}
            {isCyber ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="7" />
                  <path d="M12 5v4M12 15v4M5 12h4M15 12h4" />
                </svg>
                <span className="text-[10px] font-mono font-bold tracking-widest mt-0.5">
                  EMP
                </span>
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span className="text-[10px] font-mono font-bold tracking-widest mt-0.5">
                  {t('AKCJA')}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
