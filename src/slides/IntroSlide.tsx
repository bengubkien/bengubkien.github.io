const ANCHORS = [
    {
        metric: 'HESS',
        label: 'Hybrid Energy Storage',
        detail: 'Battery & supercapacitor topologies with coordinated power split control.',
    },
    {
        metric: '97.4%',
        label: 'Thermal Order Reduction',
        detail: '192-state pack physics compressed to 5 states with < 0.1 °C tracking error.',
    },
    {
        metric: 'Real-Time',
        label: 'Embedded Control & ML',
        detail: 'Nonlinear control & robust optimization built for on-board MPC & ECMS.',
    },
] as const;

export function IntroSlide() {
    return (
        <div className="relative w-full h-full overflow-hidden">
            {/* Soft radial readability gradient — keeps editorial typography crisp over animated fluted glass */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[1]"
                style={{
                    background:
                        'radial-gradient(85% 75% at 32% 45%, rgba(0, 0, 0, 0.52) 0%, rgba(0, 0, 0, 0.24) 60%, rgba(0, 0, 0, 0.35) 100%)',
                }}
            />

            <div className="relative z-10 w-full h-full flex flex-col justify-start md:justify-center p-[6%] md:px-[8%] overflow-y-auto pt-[10%] md:pt-[6%] pb-[22%] md:pb-[6%] hide-scrollbar">
                <div className="w-full max-w-6xl mx-auto flex flex-col items-start my-auto">
                    <span className="text-[11px] font-bold tracking-[0.22em] text-white/55 uppercase mb-4">
                        Motivation
                    </span>

                    <h2 className="text-[clamp(30px,6.4vw,66px)] md:text-[clamp(36px,4.4vw,66px)] tracking-[-0.035em] leading-[1.06] font-bold max-w-4xl">
                        Turning complex battery &amp;<br />powertrain physics into<br />real-time control.
                    </h2>

                    <p className="text-[clamp(14.5px,3.2vw,20px)] md:text-[clamp(15px,1.35vw,20px)] text-white/78 leading-[1.65] mt-5 md:mt-6 max-w-2xl">
                        High-performance electric vehicles demand controllers that balance hybrid energy storage, prevent cell-level thermal stress, and run reliably within millisecond embedded budgets.
                    </p>

                    {/* Single Continuous Frosted Liquid Glass Anchor Bar */}
                    <div className="relative overflow-hidden w-full mt-[clamp(24px,4.5vh,56px)] bg-black/30 backdrop-blur-3xl rounded-2xl border border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_14px_40px_rgba(0,0,0,0.42)] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/[0.05] via-transparent to-white/[0.03]"
                        />
                        {ANCHORS.map((anchor) => (
                            <div
                                key={anchor.label}
                                className="relative z-10 p-[clamp(18px,2.2vw,28px)] flex flex-col justify-between"
                            >
                                <div className="flex items-baseline justify-between gap-3 mb-2">
                                    <span className="text-[clamp(20px,2vw,30px)] font-bold tracking-[-0.025em] text-white leading-none">
                                        {anchor.metric}
                                    </span>
                                    <span className="text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase text-right">
                                        {anchor.label}
                                    </span>
                                </div>
                                <p className="text-[clamp(12.5px,0.98vw,14px)] text-white/68 leading-[1.55] mt-1">
                                    {anchor.detail}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
