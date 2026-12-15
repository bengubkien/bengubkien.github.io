export function IntroSlide() {
    return (
        <div className="relative w-full h-full overflow-hidden">
            <div className="relative z-10 w-full h-full flex flex-col justify-center p-[6%] overflow-y-auto pb-[20%] md:pb-[6%]">
                <div className="flex flex-col items-start w-full max-w-[65%] md:max-w-[55%] mt-auto md:mt-0">
                    <h2 className="text-[clamp(32px,7vw,72px)] md:text-[clamp(32px,4vw,72px)] tracking-[-0.03em] leading-[1.05] font-bold">
                        Engineering the Future<br />of Electric Vehicles
                    </h2>

                    <div className="relative overflow-hidden bg-black/25 backdrop-blur-3xl rounded-2xl border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_36px_rgba(0,0,0,0.35)] p-[clamp(18px,2.4vw,30px)] mt-[18px] md:mt-[clamp(18px,2.2vw,32px)] max-w-full md:max-w-[92%]">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.07] via-white/[0.015] to-transparent"
                        />
                        <p className="relative z-10 text-[clamp(14px,3vw,19px)] md:text-[clamp(14px,1.08vw,19px)] text-white/85 leading-[1.65]">
                            I research and engineer advanced control systems for electric vehicle powertrains, hybrid energy storage, and battery management. My work bridges nonlinear control theory, robust optimization, model order reduction, and machine learning, including reduced-order thermal models that make battery management practical in real time, to solve real-world energy and mobility challenges.
                        </p>
                    </div>

                    <div className="flex items-center gap-[clamp(16px,4vw,48px)] md:gap-[clamp(24px,3vw,48px)] mt-[24px] md:mt-[clamp(24px,2.5vw,38px)]">
                        <div className="flex flex-col">
                            <span className="text-[clamp(32px,8vw,72px)] md:text-[clamp(36px,4vw,72px)] font-bold tracking-tight leading-none">2</span>
                            <span className="text-[clamp(10px,2vw,14px)] md:text-[clamp(11px,0.8vw,14px)] text-white/75 font-medium tracking-widest uppercase mt-1">Publications</span>
                        </div>
                        <div className="w-[1px] h-[clamp(28px,6vw,56px)] md:h-[clamp(32px,3vw,56px)] bg-white/20" />
                        <div className="flex flex-col">
                            <span className="text-[clamp(16px,4vw,28px)] md:text-[clamp(18px,1.5vw,28px)] font-bold tracking-tight leading-tight">HESS &amp; BMS</span>
                            <span className="text-[clamp(10px,2vw,14px)] md:text-[clamp(11px,0.8vw,14px)] text-white/75 font-medium tracking-widest uppercase mt-1">Focus Areas</span>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
