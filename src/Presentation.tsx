import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react';
import { FlutedGlassCanvas } from './components/FlutedGlassCanvas';

interface PresentationProps {
    children: React.ReactNode[];
}

type TransitionMode = 'glide' | 'focus' | 'carousel' | 'stagger';

const TRANSITION_OPTIONS: {
    id: TransitionMode;
    short: string;
    label: string;
    springStiffness: number;
}[] = [
    { id: 'glide', short: '1', label: 'Glide + Blur', springStiffness: 64 },
    { id: 'focus', short: '2', label: 'Focus Pull', springStiffness: 46 },
    { id: 'carousel', short: '3', label: 'Carousel Track', springStiffness: 96 },
    { id: 'stagger', short: '4', label: 'Staggered', springStiffness: 58 },
];

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EXIT_EASE: [number, number, number, number] = [0.4, 0, 0.8, 1];

function getInitialMode(): TransitionMode {
    if (typeof window === 'undefined') return 'glide';
    const param = new URLSearchParams(window.location.search).get('transition');
    if (param === '2' || param === 'focus') return 'focus';
    if (param === '3' || param === 'carousel') return 'carousel';
    if (param === '4' || param === 'stagger') return 'stagger';
    return 'glide';
}

export function Presentation({ children }: PresentationProps) {
    const [[currentSlide, direction], setSlideState] = useState<[number, number]>([0, 1]);
    const [transitionMode, setTransitionMode] = useState<TransitionMode>(getInitialMode);
    const [controlsVisible, setControlsVisible] = useState(true);
    const prefersReducedMotion = useReducedMotion();

    const slides = React.Children.toArray(children);
    const totalSlides = slides.length;
    const containerRef = useRef<HTMLDivElement>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeOption =
        TRANSITION_OPTIONS.find((opt) => opt.id === transitionMode) ?? TRANSITION_OPTIONS[0];

    const goToSlide = useCallback(
        (target: number) => {
            setSlideState(([prev]) => {
                if (target === prev) return [prev, 1];
                return [target, target > prev ? 1 : -1];
            });
        },
        [],
    );

    const nextSlide = useCallback(() => {
        setSlideState(([prev]) => [(prev + 1) % totalSlides, 1]);
    }, [totalSlides]);

    const prevSlide = useCallback(() => {
        setSlideState(([prev]) => [(prev - 1 + totalSlides) % totalSlides, -1]);
    }, [totalSlides]);

    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen().catch((err) => {
                console.error(`Error attempting to enable fullscreen: ${err.message}`);
            });
        } else {
            document.exitFullscreen();
        }
    }, []);

    // Keyboard Navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            switch (e.key) {
                case 'ArrowRight':
                case 'ArrowDown':
                case ' ':
                    e.preventDefault();
                    nextSlide();
                    break;
                case 'ArrowLeft':
                case 'ArrowUp':
                    e.preventDefault();
                    prevSlide();
                    break;
                case 'f':
                case 'F':
                    e.preventDefault();
                    toggleFullscreen();
                    break;
                case 'Escape':
                    if (document.fullscreenElement) {
                        document.exitFullscreen();
                    }
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [nextSlide, prevSlide, toggleFullscreen]);

    // Auto-hide controls
    useEffect(() => {
        const handleMouseMove = () => {
            setControlsVisible(true);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => {
                setControlsVisible(false);
            }, 3500);
        };

        window.addEventListener('mousemove', handleMouseMove);
        handleMouseMove();

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    const touchStartX = useRef<number | null>(null);

    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (touchStartX.current === null) return;
        const touchEndX = e.changedTouches[0].clientX;
        const diff = touchStartX.current - touchEndX;
        if (diff > 50) {
            nextSlide();
        } else if (diff < -50) {
            prevSlide();
        }
        touchStartX.current = null;
    };

    // Option 1: Synchronized Horizontal Glide + Optical Focus Blur
    const glideVariants = {
        enter: (dir: number) =>
            prefersReducedMotion
                ? { opacity: 0 }
                : {
                      opacity: 0,
                      x: dir > 0 ? 72 : -72,
                      filter: 'blur(10px)',
                  },
        center: {
            opacity: 1,
            x: 0,
            filter: 'blur(0px)',
            transition: {
                duration: prefersReducedMotion ? 0.2 : 0.72,
                delay: prefersReducedMotion ? 0 : 0.14,
                ease: APPLE_EASE,
            },
        },
        exit: (dir: number) =>
            prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.15 } }
                : {
                      opacity: 0,
                      x: dir > 0 ? -56 : 56,
                      filter: 'blur(8px)',
                      transition: {
                          duration: 0.3,
                          ease: EXIT_EASE,
                      },
                  },
    };

    // Option 2: Soft Focus Pull Cross-Dissolve (Apple Keynote minimal)
    const focusVariants = {
        enter: prefersReducedMotion
            ? { opacity: 0 }
            : {
                  opacity: 0,
                  y: 12,
                  scale: 1.01,
                  filter: 'blur(12px)',
              },
        center: {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: 'blur(0px)',
            transition: {
                duration: prefersReducedMotion ? 0.2 : 0.64,
                ease: APPLE_EASE,
            },
        },
        exit: prefersReducedMotion
            ? { opacity: 0, transition: { duration: 0.15 } }
            : {
                  opacity: 0,
                  y: -10,
                  scale: 0.99,
                  filter: 'blur(12px)',
                  transition: {
                      duration: 0.32,
                      ease: EXIT_EASE,
                  },
              },
    };

    // Option 4: Choreographed Staggered Editorial Reveal
    const staggerVariants = {
        enter: { opacity: 1 },
        center: {
            opacity: 1,
            transition: { duration: 0.1 },
        },
        exit: prefersReducedMotion
            ? { opacity: 0, transition: { duration: 0.15 } }
            : {
                  opacity: 0,
                  y: -12,
                  filter: 'blur(5px)',
                  transition: {
                      duration: 0.26,
                      ease: EXIT_EASE,
                  },
              },
    };

    return (
        <div
            ref={containerRef}
            className="relative w-screen h-screen bg-black text-white overflow-hidden font-sans"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            {/* Persistent Full-Bleed Pearlescent Fluted Glass Background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                <FlutedGlassCanvas
                    slideIndex={currentSlide}
                    totalSlides={totalSlides}
                    slideSpringStiffness={activeOption.springStiffness}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/20 to-black/45" />
            </div>

            {/* Temporary Live Transition Preview Switcher (remove once final style is chosen) */}
            <div
                className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'opacity-45 hover:opacity-100'}`}
            >
                <div className="flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-2xl border border-white/15 px-1.5 py-1 shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
                    {TRANSITION_OPTIONS.map((opt) => {
                        const isSelected = transitionMode === opt.id;
                        return (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setTransitionMode(opt.id)}
                                className={`px-3 py-1 rounded-full text-[11px] sm:text-[12px] font-medium whitespace-nowrap transition-all duration-200 cursor-pointer ${
                                    isSelected
                                        ? 'bg-white text-black shadow-sm'
                                        : 'text-white/65 hover:text-white hover:bg-white/10'
                                }`}
                            >
                                <span className="opacity-60 mr-1">{opt.short}.</span>
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Slides Stage */}
            {transitionMode === 'carousel' ? (
                /* Option 3: Continuous Physical Carousel Track (1:1 locked to shader spring) */
                <motion.div
                    className="relative z-10 flex w-full h-full"
                    animate={{ x: `${-currentSlide * 100}%` }}
                    transition={
                        prefersReducedMotion
                            ? { duration: 0.01 }
                            : {
                                  type: 'spring',
                                  stiffness: 96,
                                  damping: 19.6,
                                  mass: 1,
                              }
                    }
                >
                    {slides.map((child, index) => {
                        const isCurrent = index === currentSlide;
                        return (
                            <motion.div
                                key={index}
                                className="relative w-screen h-screen shrink-0"
                                animate={{
                                    opacity: isCurrent ? 1 : 0.3,
                                    scale: isCurrent ? 1 : 0.965,
                                }}
                                transition={{ duration: 0.55, ease: APPLE_EASE }}
                                style={{ pointerEvents: isCurrent ? 'auto' : 'none' }}
                            >
                                {child}
                            </motion.div>
                        );
                    })}
                </motion.div>
            ) : (
                <div className="relative z-10 w-full h-full">
                    <AnimatePresence
                        initial={false}
                        custom={direction}
                        mode={transitionMode === 'glide' ? 'sync' : 'wait'}
                    >
                        <motion.div
                            key={`${transitionMode}-${currentSlide}`}
                            custom={direction}
                            variants={
                                transitionMode === 'glide'
                                    ? glideVariants
                                    : transitionMode === 'focus'
                                      ? focusVariants
                                      : staggerVariants
                            }
                            initial="enter"
                            animate="center"
                            exit="exit"
                            className={`absolute inset-0 w-full h-full ${
                                transitionMode === 'stagger' ? 'stagger-reveal' : ''
                            }`}
                        >
                            {slides[currentSlide]}
                        </motion.div>
                    </AnimatePresence>
                </div>
            )}

            {/* Bottom navigation bar */}
            <div
                className={`absolute bottom-[4%] left-[4%] right-[4%] flex items-center justify-between z-50 transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'opacity-0'}`}
            >
                {/* Left: Counter */}
                <div className="text-[13px] text-white/50 tabular-nums font-medium tracking-wide">
                    {(currentSlide + 1).toString().padStart(2, '0')} / {totalSlides.toString().padStart(2, '0')}
                </div>

                {/* Center: Clickable Progress Dots */}
                <div className="flex items-center gap-2">
                    {Array.from({ length: totalSlides }).map((_, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => goToSlide(i)}
                            aria-label={`Go to slide ${i + 1}`}
                            className={`h-[6px] rounded-full transition-all duration-300 cursor-pointer ${
                                i === currentSlide
                                    ? 'w-[24px] bg-white/90'
                                    : 'w-[6px] bg-white/30 hover:bg-white/60'
                            }`}
                        />
                    ))}
                </div>

                {/* Right: Controls */}
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={prevSlide}
                        aria-label="Previous slide"
                        className="p-2 text-white/50 hover:text-white/90 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <button
                        type="button"
                        onClick={nextSlide}
                        aria-label="Next slide"
                        className="p-2 text-white/50 hover:text-white/90 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                    >
                        <ChevronRight size={20} />
                    </button>

                    <div className="w-[1px] h-4 bg-white/20 mx-2" />

                    <button
                        type="button"
                        onClick={toggleFullscreen}
                        aria-label="Toggle fullscreen"
                        className="p-2 text-white/50 hover:text-white/90 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                    >
                        <Maximize size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
