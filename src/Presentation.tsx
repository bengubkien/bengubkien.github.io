import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react';
import { FlutedGlassCanvas } from './components/FlutedGlassCanvas';

interface PresentationProps {
    children: React.ReactNode[];
}

const APPLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EXIT_EASE: [number, number, number, number] = [0.4, 0, 0.8, 1];
const GLIDE_SPRING_STIFFNESS = 64;

// Smooth per-slide readability scrim opacity (unified outside slides so zero dark edge glides across the glass)
const SLIDE_SCRIM_OPACITY = [0.12, 0.28, 0.44, 0.14];

export function Presentation({ children }: PresentationProps) {
    const [[currentSlide, direction], setSlideState] = useState<[number, number]>([0, 1]);
    const [hasNavigated, setHasNavigated] = useState(false);
    const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia('(pointer: coarse)').matches
            : false
    );
    const [controlsVisible, setControlsVisible] = useState(true);
    const prefersReducedMotion = useReducedMotion();

    const slides = React.Children.toArray(children);
    const totalSlides = slides.length;
    const containerRef = useRef<HTMLDivElement>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastWheelNavRef = useRef<number>(0);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
        const mq = window.matchMedia('(pointer: coarse)');
        const onChange = (e: MediaQueryListEvent) => setIsCoarsePointer(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const goToSlide = useCallback((target: number) => {
        setHasNavigated(true);
        setSlideState(([prev]) => {
            if (target === prev) return [prev, 1];
            return [target, target > prev ? 1 : -1];
        });
    }, []);

    const nextSlide = useCallback(() => {
        setHasNavigated(true);
        setSlideState(([prev]) => [(prev + 1) % totalSlides, 1]);
    }, [totalSlides]);

    const prevSlide = useCallback(() => {
        setHasNavigated(true);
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
            if (e.repeat) return;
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

    // Auto-hide controls on pointer devices; keep always visible on touch devices
    useEffect(() => {
        if (isCoarsePointer) return;

        const handleMouseMove = () => {
            setControlsVisible(true);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => {
                setControlsVisible(false);
            }, 3000);
        };

        window.addEventListener('mousemove', handleMouseMove);
        handleMouseMove();

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, [isCoarsePointer]);

    // Gentle, scroll-safe wheel / trackpad slide navigation
    const handleWheel = useCallback(
        (e: React.WheelEvent<HTMLDivElement>) => {
            const now = Date.now();
            if (now - lastWheelNavRef.current < 850) return;

            const absX = Math.abs(e.deltaX);
            const absY = Math.abs(e.deltaY);
            const isHorizontal = absX > absY;

            // Never hijack vertical scroll when inside a scrollable slide pane that still has room to scroll
            if (!isHorizontal) {
                let node = e.target as HTMLElement | null;
                while (node && node !== containerRef.current) {
                    const style = window.getComputedStyle(node);
                    const scrollableY =
                        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
                        node.scrollHeight > node.clientHeight + 2;
                    if (scrollableY) {
                        const atTop = node.scrollTop <= 1;
                        const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 2;
                        if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) {
                            return;
                        }
                    }
                    node = node.parentElement;
                }
            }

            const delta = isHorizontal ? e.deltaX : e.deltaY;
            const threshold = isHorizontal ? 36 : 48;
            if (Math.abs(delta) < threshold) return;

            lastWheelNavRef.current = now;
            if (delta > 0) {
                nextSlide();
            } else {
                prevSlide();
            }
        },
        [nextSlide, prevSlide]
    );

    const touchStartX = useRef<number | null>(null);
    const touchStartY = useRef<number | null>(null);

    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0].clientX;
        touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (touchStartX.current === null || touchStartY.current === null) return;
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        const diffX = touchStartX.current - touchEndX;
        const diffY = touchStartY.current - touchEndY;
        if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.2) {
            if (diffX > 0) {
                nextSlide();
            } else {
                prevSlide();
            }
        }
        touchStartX.current = null;
        touchStartY.current = null;
    };

    // Synchronized Horizontal Glide + Optical Focus Blur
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

    const scrimOpacity = SLIDE_SCRIM_OPACITY[currentSlide] ?? 0.2;
    const showNavBar = isCoarsePointer || controlsVisible;
    const showFirstVisitHint = !hasNavigated && currentSlide === 0;

    return (
        <div
            ref={containerRef}
            className="relative w-screen h-[100dvh] bg-black text-white overflow-hidden font-sans"
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            {/* Persistent Full-Bleed Pearlescent Fluted Glass Background */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                <FlutedGlassCanvas
                    slideIndex={currentSlide}
                    totalSlides={totalSlides}
                    slideSpringStiffness={GLIDE_SPRING_STIFFNESS}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/45" />
                <div
                    className="absolute inset-0 bg-black transition-opacity duration-700 ease-out"
                    style={{ opacity: scrimOpacity }}
                />
            </div>

            {/* Synchronized Horizontal Glide + Optical Blur Stage */}
            <div className="relative z-10 w-full h-full">
                <AnimatePresence initial={false} custom={direction} mode="sync">
                    <motion.div
                        key={currentSlide}
                        custom={direction}
                        variants={glideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="absolute inset-0 w-full h-full"
                    >
                        {slides[currentSlide]}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Subtle First-Visit Navigation Cue */}
            <div
                aria-hidden={!showFirstVisitHint}
                className={`pointer-events-none fixed bottom-[calc(4%+42px)] left-1/2 -translate-x-1/2 z-40 transition-opacity duration-700 ${
                    showFirstVisitHint ? 'opacity-100' : 'opacity-0'
                }`}
            >
                <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-white/40 whitespace-nowrap">
                    {isCoarsePointer ? 'Swipe to explore' : 'Use ← → or scroll'}
                </span>
            </div>

            {/* Bottom navigation bar */}
            <div
                className={`absolute bottom-[4%] left-[4%] right-[4%] flex items-center justify-between z-50 transition-opacity duration-300 ${showNavBar ? 'opacity-100' : 'opacity-0'}`}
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
                            aria-current={i === currentSlide ? 'step' : undefined}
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
