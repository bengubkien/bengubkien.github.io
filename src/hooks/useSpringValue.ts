import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';

export interface SpringConfig {
  /** Spring stiffness (higher = snappier). Default: 115 */
  stiffness?: number;
  /** Spring damping. Omit for automatic critical damping (2 * sqrt(stiffness * mass)). */
  damping?: number;
  /** Oscillator mass. Default: 1 */
  mass?: number;
  /** Snap threshold for displacement & velocity. Default: 0.0005 */
  precision?: number;
}

export interface SpringState {
  value: number;
  velocity: number;
  target: number;
}

export interface SpringRefHandle {
  stateRef: RefObject<SpringState>;
  step: (dtSeconds: number) => number;
  snapTo: (value: number) => void;
}

const DEFAULT_STIFFNESS = 115;
const DEFAULT_MASS = 1;
const DEFAULT_PRECISION = 0.0005;
const MAX_DT_SECONDS = 0.05;

export function createSpring(initialValue: number): SpringState {
  return {
    value: initialValue,
    velocity: 0,
    target: initialValue,
  };
}

/**
 * Exact closed-form analytical harmonic oscillator step.
 * Unconditionally stable across 30Hz–240Hz displays and tab switches.
 * Defaults to critical damping (smooth Apple-style settling without bounce).
 */
export function stepSpring(
  state: SpringState,
  dtSeconds: number,
  config?: SpringConfig,
): number {
  const dt = Math.min(Math.max(dtSeconds, 0), MAX_DT_SECONDS);
  const stiffness = config?.stiffness ?? DEFAULT_STIFFNESS;
  const mass = config?.mass ?? DEFAULT_MASS;
  const precision = config?.precision ?? DEFAULT_PRECISION;
  const criticalDamping = 2 * Math.sqrt(stiffness * mass);
  const damping = config?.damping ?? criticalDamping;

  const x0 = state.value - state.target;
  const v0 = state.velocity;

  if (Math.abs(x0) < precision && Math.abs(v0) < precision) {
    state.value = state.target;
    state.velocity = 0;
    return state.value;
  }

  if (dt === 0) {
    return state.value;
  }

  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / criticalDamping;

  let newX: number;
  let newV: number;

  if (Math.abs(zeta - 1) < 1e-4) {
    // Critically damped
    const expTerm = Math.exp(-omega * dt);
    const c2 = v0 + omega * x0;
    newX = (x0 + c2 * dt) * expTerm;
    newV = (v0 - c2 * omega * dt) * expTerm;
  } else if (zeta < 1) {
    // Underdamped
    const omegaD = omega * Math.sqrt(1 - zeta * zeta);
    const expTerm = Math.exp(-zeta * omega * dt);
    const c1 = x0;
    const c2 = (v0 + zeta * omega * x0) / omegaD;
    const cosTerm = Math.cos(omegaD * dt);
    const sinTerm = Math.sin(omegaD * dt);
    newX = expTerm * (c1 * cosTerm + c2 * sinTerm);
    newV =
      expTerm *
      ((c2 * omegaD - c1 * zeta * omega) * cosTerm -
        (c1 * omegaD + c2 * zeta * omega) * sinTerm);
  } else {
    // Overdamped
    const gamma = omega * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * omega + gamma;
    const r2 = -zeta * omega - gamma;
    const c1 = (v0 - r2 * x0) / (r1 - r2);
    const c2 = x0 - c1;
    const e1 = Math.exp(r1 * dt);
    const e2 = Math.exp(r2 * dt);
    newX = c1 * e1 + c2 * e2;
    newV = c1 * r1 * e1 + c2 * r2 * e2;
  }

  if (Math.abs(newX) < precision && Math.abs(newV) < precision) {
    state.value = state.target;
    state.velocity = 0;
  } else {
    state.value = state.target + newX;
    state.velocity = newV;
  }

  return state.value;
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
  mql.addEventListener('change', onStoreChange);
  return () => mql.removeEventListener('change', onStoreChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

/**
 * Allocation-free spring ref for 60/120fps WebGL requestAnimationFrame loops.
 * Updates target via effect without triggering React re-renders per frame.
 */
export function useSpringRef(target: number, config?: SpringConfig): SpringRefHandle {
  const stateRef = useRef<SpringState>(createSpring(target));
  const configRef = useRef<SpringConfig | undefined>(config);
  const reducedMotion = usePrefersReducedMotion();
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    if (reducedMotion) {
      stateRef.current.value = stateRef.current.target;
      stateRef.current.velocity = 0;
    }
  }, [reducedMotion]);

  useEffect(() => {
    stateRef.current.target = target;
    if (reducedMotionRef.current) {
      stateRef.current.value = target;
      stateRef.current.velocity = 0;
    }
  }, [target]);

  return useMemo<SpringRefHandle>(
    () => ({
      stateRef,
      step: (dtSeconds: number) => {
        if (reducedMotionRef.current) {
          stateRef.current.value = stateRef.current.target;
          stateRef.current.velocity = 0;
          return stateRef.current.value;
        }
        return stepSpring(stateRef.current, dtSeconds, configRef.current);
      },
      snapTo: (value: number) => {
        stateRef.current.value = value;
        stateRef.current.target = value;
        stateRef.current.velocity = 0;
      },
    }),
    [],
  );
}

/**
 * Reactive React hook returning a spring-interpolated numeric value.
 * Snaps immediately when the user prefers reduced motion.
 */
export function useSpringValue(target: number, config?: SpringConfig): number {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const springRef = useRef<SpringState>(createSpring(target));
  const configRef = useRef<SpringConfig | undefined>(config);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    springRef.current.target = target;

    if (reducedMotion) {
      springRef.current.value = target;
      springRef.current.velocity = 0;
      const frame = requestAnimationFrame(() => setDisplayValue(target));
      return () => cancelAnimationFrame(frame);
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const next = stepSpring(springRef.current, dt, configRef.current);
      setDisplayValue(next);

      if (
        springRef.current.value !== springRef.current.target ||
        springRef.current.velocity !== 0
      ) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, reducedMotion]);

  return displayValue;
}
