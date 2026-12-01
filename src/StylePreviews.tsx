import React from 'react';
import {
	AbsoluteFill,
	Audio,
	Img,
	interpolate,
	Sequence,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

const FONT_SANS = '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", "Cascadia Code", Consolas, monospace';
const FONT_SERIF = '"Georgia", "Times New Roman", serif';

const DirectionPill: React.FC<{label: string; dark?: boolean}> = ({label, dark}) => (
	<div
		style={{
			position: 'absolute',
			top: 26,
			left: 34,
			zIndex: 30,
			padding: '7px 14px',
			borderRadius: 6,
			fontFamily: FONT_MONO,
			fontSize: 13,
			fontWeight: 700,
			letterSpacing: 1.4,
			background: dark ? 'rgba(18, 25, 38, 0.86)' : 'rgba(255, 255, 255, 0.92)',
			color: dark ? '#93C5FD' : '#1E293B',
			border: dark ? '1px solid rgba(147, 197, 253, 0.35)' : '1.5px solid #1E293B',
			boxShadow: dark ? '0 4px 16px rgba(0,0,0,0.4)' : '3px 3px 0 #1E293B',
		}}
	>
		{label}
	</div>
);

const KenBurnsBoard: React.FC<{src: string; startFrame: number}> = ({src, startFrame}) => {
	const frame = useCurrentFrame();
	const local = Math.max(0, frame - startFrame);
	const opacity = interpolate(local, [0, 12], [0, 1], {extrapolateRight: 'clamp'});
	const scale = interpolate(local, [0, 120], [1.0, 1.08], {extrapolateRight: 'clamp'});
	const tx = interpolate(local, [0, 120], [0, -10], {extrapolateRight: 'clamp'});

	return (
		<AbsoluteFill style={{opacity, overflow: 'hidden'}}>
			<Img
				src={staticFile(src)}
				style={{
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					transform: `scale(${scale}) translateX(${tx}px)`,
				}}
			/>
		</AbsoluteFill>
	);
};

const getImpactShake = (frame: number, triggerFrame: number, magnitude = 8): string => {
	const dt = frame - triggerFrame;
	if (dt < 0 || dt > 14) return 'translate(0px, 0px)';
	const decay = 1 - dt / 14;
	const x = Math.sin(dt * 2.7) * magnitude * decay;
	const y = Math.cos(dt * 3.3) * magnitude * 0.7 * decay;
	return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
};

/* -------------------------------------------------------------------------- */
/*  DIRECTION 1: FORENSIC AUTOPSY (Warm paper + highlighter + rubber stamp)   */
/* -------------------------------------------------------------------------- */
export const StylePreview1: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	const cardEnter = spring({frame, fps, config: {damping: 15, mass: 0.8}});
	const cardY = interpolate(cardEnter, [0, 1], [110, 0]);
	const highlightPct = interpolate(frame, [34, 82], [0, 100], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const stampProgress = spring({
		frame: Math.max(0, frame - 126),
		fps,
		config: {damping: 10, stiffness: 220, mass: 0.7},
	});
	const stampVisible = frame >= 126;
	const stampScale = interpolate(stampProgress, [0, 1], [2.5, 1]);
	const stampOpacity = interpolate(stampProgress, [0, 0.25], [0, 1], {extrapolateRight: 'clamp'});
	const shake = getImpactShake(frame, 126, 9);

	const showBoard = frame >= 240;
	const tabSlide = spring({
		frame: Math.max(0, frame - 252),
		fps,
		config: {damping: 14},
	});
	const counterPop = spring({
		frame: Math.max(0, frame - 270),
		fps,
		config: {damping: 12},
	});

	const beatText =
		frame < 120
			? '2006 Mortgage Form: No job, no income, no assets.'
			: 'Approved for $500,000 in 12 minutes.';

	return (
		<AbsoluteFill
			style={{
				backgroundColor: '#F4EFE6',
				backgroundImage: 'radial-gradient(#D5CCBC 1.4px, transparent 1.4px)',
				backgroundSize: '24px 24px',
				fontFamily: FONT_SANS,
				overflow: 'hidden',
			}}
		>
			{/* Audio cues */}
			<Sequence from={2} durationInFrames={40}>
				<Audio src={staticFile('sfx/paper_flip.wav')} volume={0.65} />
			</Sequence>
			<Sequence from={34} durationInFrames={45}>
				<Audio src={staticFile('sfx/scribble.wav')} volume={0.45} />
			</Sequence>
			<Sequence from={126} durationInFrames={45}>
				<Audio src={staticFile('sfx/thud.wav')} volume={0.9} />
			</Sequence>
			<Sequence from={248} durationInFrames={65}>
				<Audio src={staticFile('sfx/boom.wav')} volume={0.65} />
			</Sequence>

			<DirectionPill label="DIRECTION 01 · FORENSIC AUTOPSY" />

			{/* Document Card (Frames 0 - 245) */}
			{frame < 252 && (
				<AbsoluteFill
					style={{
						justifyContent: 'center',
						alignItems: 'center',
						transform: `${shake} translateY(${cardY}px)`,
					}}
				>
					<div
						style={{
							width: 780,
							background: '#FFFDF8',
							border: '3px solid #1F2421',
							borderRadius: 6,
							padding: '38px 46px 42px',
							boxShadow: '12px 12px 0 rgba(31, 36, 33, 0.16)',
							position: 'relative',
						}}
					>
						<div
							style={{
								display: 'flex',
								justifyContent: 'space-between',
								alignItems: 'center',
								borderBottom: '2.5px solid #1F2421',
								paddingBottom: 14,
								marginBottom: 26,
							}}
						>
							<div>
								<div style={{fontFamily: FONT_MONO, fontSize: 13, color: '#6B655B', fontWeight: 700}}>
									CASE EXHIBIT #04-A · SUBPRIME ORIGINATION
								</div>
								<div style={{fontFamily: FONT_SERIF, fontSize: 30, fontWeight: 700, color: '#1F2421', marginTop: 4}}>
									MORTGAGE LOAN APPLICATION
								</div>
							</div>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 14,
									fontWeight: 700,
									padding: '6px 12px',
									border: '2px solid #1F2421',
									background: '#EFE8DA',
									color: '#1F2421',
								}}
							>
								FORM 1003
							</div>
						</div>

						{/* Standard fields */}
						<div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 24}}>
							<div style={{borderBottom: '1.5px dashed #9CA3AF', paddingBottom: 8}}>
								<div style={{fontFamily: FONT_MONO, fontSize: 12, color: '#6B7280'}}>APPLICANT TYPE</div>
								<div style={{fontSize: 20, fontWeight: 700, color: '#1F2421', marginTop: 2}}>
									NINJA (No Verification)
								</div>
							</div>
							<div style={{borderBottom: '1.5px dashed #9CA3AF', paddingBottom: 8}}>
								<div style={{fontFamily: FONT_MONO, fontSize: 12, color: '#6B7280'}}>LOAN REQUESTED</div>
								<div style={{fontSize: 20, fontWeight: 700, color: '#1F2421', marginTop: 2}}>$500,000.00</div>
							</div>
						</div>

						{/* Highlighted Zero Income line */}
						<div
							style={{
								position: 'relative',
								padding: '16px 20px',
								border: '2px solid #1F2421',
								borderRadius: 4,
								background: '#FAF6ED',
								overflow: 'hidden',
							}}
						>
							<div
								style={{
									position: 'absolute',
									left: 0,
									top: 0,
									bottom: 0,
									width: `${highlightPct}%`,
									background: 'rgba(250, 204, 21, 0.72)',
									zIndex: 0,
								}}
							/>
							<div
								style={{
									position: 'relative',
									zIndex: 1,
									fontFamily: FONT_MONO,
									fontSize: 25,
									fontWeight: 800,
									color: '#111827',
									letterSpacing: 0.6,
								}}
							>
								INCOME: $0 &nbsp;|&nbsp; ASSETS: $0
							</div>
						</div>

						{/* Red Rubber Stamp */}
						{stampVisible && (
							<div
								style={{
									position: 'absolute',
									right: 38,
									bottom: 24,
									transform: `rotate(-8deg) scale(${stampScale})`,
									opacity: stampOpacity,
									border: '6px solid #B91C1C',
									color: '#B91C1C',
									padding: '10px 22px',
									borderRadius: 8,
									background: 'rgba(254, 242, 242, 0.92)',
									boxShadow: '0 6px 20px rgba(185, 28, 28, 0.2)',
								}}
							>
								<div style={{fontFamily: FONT_MONO, fontSize: 13, fontWeight: 800, letterSpacing: 2}}>
									12-MINUTE UNDERWRITING
								</div>
								<div style={{fontSize: 32, fontWeight: 900, letterSpacing: 1, lineHeight: 1.1}}>
									APPROVED: $500,000
								</div>
							</div>
						)}
					</div>

					{/* Bottom editorial strip */}
					<div
						style={{
							position: 'absolute',
							bottom: 34,
							padding: '12px 26px',
							background: '#1F2421',
							color: '#F4EFE6',
							borderRadius: 6,
							fontSize: 21,
							fontWeight: 600,
							letterSpacing: 0.2,
						}}
					>
						{beatText}
					</div>
				</AbsoluteFill>
			)}

			{/* Generated Style Board Reveal (Frames 240 - 360) */}
			{showBoard && (
				<>
					<KenBurnsBoard src="previews/style1_forensic.png" startFrame={240} />
					<DirectionPill label="DIRECTION 01 · FORENSIC AUTOPSY" />

					{/* Manila File Tab */}
					<div
						style={{
							position: 'absolute',
							top: 26,
							right: 36,
							transform: `translateY(${interpolate(tabSlide, [0, 1], [-80, 0])}px)`,
							background: '#E8D5A7',
							border: '2.5px solid #1F2421',
							borderRadius: '8px 8px 4px 4px',
							padding: '10px 20px',
							boxShadow: '4px 4px 0 #1F2421',
							fontFamily: FONT_MONO,
							fontSize: 17,
							fontWeight: 800,
							color: '#1F2421',
						}}
					>
						FILE #01: FOLLOW THE MONEY
					</div>

					{/* Red Impact Counter */}
					<div
						style={{
							position: 'absolute',
							right: 38,
							bottom: 34,
							transform: `scale(${counterPop})`,
							background: '#B91C1C',
							color: '#FFFFFF',
							padding: '14px 26px',
							borderRadius: 8,
							border: '3px solid #1F2421',
							boxShadow: '6px 6px 0 #1F2421',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, opacity: 0.9}}>
							HOUSEHOLD WEALTH WIPED
						</div>
						<div style={{fontSize: 34, fontWeight: 900, letterSpacing: 0.5}}>- $19 TRILLION</div>
					</div>
				</>
			)}
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  DIRECTION 2: SATIRE DUO (Boss Fox & Intern Bear Comic Cards)              */
/* -------------------------------------------------------------------------- */
export const StylePreview2: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	const bossPop = spring({frame: Math.max(0, frame - 4), fps, config: {damping: 12}});
	const internPop = spring({frame: Math.max(0, frame - 122), fps, config: {damping: 12}});
	const stickerPop = spring({
		frame: Math.max(0, frame - 168),
		fps,
		config: {damping: 10, stiffness: 240, mass: 0.65},
	});
	const showBoard = frame >= 240;
	const flashBanner = spring({frame: Math.max(0, frame - 276), fps, config: {damping: 11}});
	const shake = getImpactShake(frame, 276, 10);

	return (
		<AbsoluteFill
			style={{
				backgroundColor: '#EEF0F4',
				fontFamily: FONT_SANS,
				overflow: 'hidden',
			}}
		>
			<Sequence from={4} durationInFrames={25}>
				<Audio src={staticFile('sfx/pop.wav')} volume={0.75} />
			</Sequence>
			<Sequence from={122} durationInFrames={25}>
				<Audio src={staticFile('sfx/pop.wav')} volume={0.75} />
			</Sequence>
			<Sequence from={168} durationInFrames={45}>
				<Audio src={staticFile('sfx/cash.wav')} volume={0.85} />
			</Sequence>
			<Sequence from={276} durationInFrames={55}>
				<Audio src={staticFile('sfx/scratch.wav')} volume={0.85} />
			</Sequence>

			<DirectionPill label="DIRECTION 02 · SATIRE DUO (BOSS & INTERN)" />

			{frame < 252 && (
				<AbsoluteFill style={{padding: '95px 60px 55px'}}>
					<div
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							height: '100%',
							gap: 28,
						}}
					>
						{/* Left Card: Boss Fox */}
						<div
							style={{
								flex: 1,
								transform: `scale(${bossPop})`,
								background: '#FFFFFF',
								border: '3.5px solid #111827',
								borderRadius: 16,
								padding: 26,
								boxShadow: '8px 8px 0 #1E293B',
							}}
						>
							<div
								style={{
									display: 'inline-block',
									background: '#1E3A8A',
									color: '#FFFFFF',
									padding: '6px 14px',
									borderRadius: 8,
									fontWeight: 800,
									fontSize: 15,
									letterSpacing: 1,
									marginBottom: 18,
								}}
							>
								BOSS FOX · WALL STREET VP
							</div>
							<div
								style={{
									background: '#FEF3C7',
									border: '2.5px solid #111827',
									borderRadius: 14,
									padding: '22px 24px',
									fontSize: 27,
									fontWeight: 800,
									color: '#111827',
									lineHeight: 1.3,
								}}
							>
								&ldquo;Step 1: Turn trash debt into gold.&rdquo;
							</div>
							<div style={{marginTop: 18, fontSize: 16, fontWeight: 600, color: '#475569'}}>
								Confidence level: 100% · Risk owned: 0%
							</div>
						</div>

						{/* Center Prop: Debt Box + AAA Sticker */}
						<div
							style={{
								width: 240,
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								position: 'relative',
							}}
						>
							<div
								style={{
									width: 190,
									height: 170,
									background: '#FDE68A',
									border: '3.5px solid #111827',
									borderRadius: 12,
									display: 'flex',
									flexDirection: 'column',
									justifyContent: 'center',
									alignItems: 'center',
									boxShadow: '6px 6px 0 #111827',
								}}
							>
								<div style={{fontFamily: FONT_MONO, fontSize: 14, fontWeight: 800, color: '#991B1B'}}>
									SUBPRIME CRATES
								</div>
								<div style={{fontSize: 32, fontWeight: 900, color: '#111827'}}>DEBT</div>
							</div>

							{frame >= 168 && (
								<div
									style={{
										position: 'absolute',
										top: 38,
										transform: `scale(${interpolate(stickerPop, [0, 1], [2.4, 1])}) rotate(-8deg)`,
										background: 'linear-gradient(135deg, #FACC15, #EAB308)',
										border: '3px solid #111827',
										borderRadius: 999,
										padding: '14px 20px',
										textAlign: 'center',
										boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
									}}
								>
									<div style={{fontSize: 22, fontWeight: 900, color: '#111827', lineHeight: 1.05}}>
										AAA
									</div>
									<div style={{fontSize: 12, fontWeight: 800, color: '#111827', letterSpacing: 0.8}}>
										TOTALLY SAFE
									</div>
								</div>
							)}
						</div>

						{/* Right Card: Intern */}
						<div
							style={{
								flex: 1,
								opacity: frame >= 122 ? 1 : 0.12,
								transform: `scale(${frame >= 122 ? internPop : 0.94})`,
								background: '#FFFFFF',
								border: '3.5px solid #111827',
								borderRadius: 16,
								padding: 26,
								boxShadow: '8px 8px 0 #1E293B',
							}}
						>
							<div
								style={{
									display: 'inline-block',
									background: '#DC2626',
									color: '#FFFFFF',
									padding: '6px 14px',
									borderRadius: 8,
									fontWeight: 800,
									fontSize: 15,
									letterSpacing: 1,
									marginBottom: 18,
								}}
							>
								INTERN · DAY 1 ?!
							</div>
							<div
								style={{
									background: '#FEE2E2',
									border: '2.5px solid #111827',
									borderRadius: 14,
									padding: '22px 24px',
									fontSize: 27,
									fontWeight: 800,
									color: '#111827',
									lineHeight: 1.3,
								}}
							>
								&ldquo;Wait... what if they can&apos;t pay?&rdquo;
							</div>
							<div style={{marginTop: 18, fontSize: 16, fontWeight: 600, color: '#991B1B'}}>
								Status: Asking dangerous questions
							</div>
						</div>
					</div>
				</AbsoluteFill>
			)}

			{/* Generated Style Board Reveal (Frames 240 - 360) */}
			{showBoard && (
				<AbsoluteFill style={{transform: shake}}>
					<KenBurnsBoard src="previews/style2_duo.png" startFrame={240} />
					<DirectionPill label="DIRECTION 02 · SATIRE DUO (BOSS & INTERN)" />

					{frame >= 276 && (
						<div
							style={{
								position: 'absolute',
								left: '50%',
								bottom: 34,
								transform: `translateX(-50%) scale(${flashBanner})`,
								background: '#DC2626',
								color: '#FFFFFF',
								border: '4px solid #111827',
								borderRadius: 12,
								padding: '14px 34px',
								boxShadow: '8px 8px 0 #111827',
								fontSize: 32,
								fontWeight: 900,
								letterSpacing: 1.2,
								whiteSpace: 'nowrap',
							}}
						>
							2 YEARS LATER: GLOBAL CRASH
						</div>
					)}
				</AbsoluteFill>
			)}
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  DIRECTION 3: THE PLAYBOOK (Blueprint Grid + Timeline + Tactical Flow)     */
/* -------------------------------------------------------------------------- */
const PLAYBOOK_STEPS = ['01 CHEAP MONEY', '02 PACKAGING', '03 30X LEVERAGE', '04 THE TRAP'];

export const StylePreview3: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	const activeStep = Math.min(3, Math.floor(frame / 28));
	const crashDash = interpolate(frame, [16, 92], [560, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const arrowOffset = -(frame * 2.4) % 36;
	const flowFade = interpolate(frame, [118, 134], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const showBoard = frame >= 240;
	const titleSlide = spring({frame: Math.max(0, frame - 252), fps, config: {damping: 14}});

	return (
		<AbsoluteFill
			style={{
				backgroundColor: '#121926',
				backgroundImage:
					'linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px)',
				backgroundSize: '40px 40px',
				fontFamily: FONT_SANS,
				color: '#F8FAFC',
				overflow: 'hidden',
			}}
		>
			<Sequence from={85} durationInFrames={65}>
				<Audio src={staticFile('sfx/boom.wav')} volume={0.65} />
			</Sequence>
			<Sequence from={124} durationInFrames={45}>
				<Audio src={staticFile('sfx/whoosh.wav')} volume={0.55} />
			</Sequence>
			<Sequence from={155} durationInFrames={25}>
				<Audio src={staticFile('sfx/pop.wav')} volume={0.65} />
			</Sequence>
			<Sequence from={185} durationInFrames={25}>
				<Audio src={staticFile('sfx/pop.wav')} volume={0.65} />
			</Sequence>

			<DirectionPill label="DIRECTION 03 · THE PLAYBOOK" dark />

			{/* Phase 1: Tactical 4-Step Timeline + Crash Line (Frames 0 - 125) */}
			{frame < 126 && (
				<AbsoluteFill style={{padding: '92px 64px 48px'}}>
					{/* Timeline Strip */}
					<div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14}}>
						{PLAYBOOK_STEPS.map((step, i) => {
							const active = i <= activeStep;
							const current = i === activeStep;
							return (
								<div
									key={step}
									style={{
										padding: '14px 16px',
										borderRadius: 8,
										background: current ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.85)',
										border: current
											? '2px solid #F87171'
											: active
												? '1.5px solid #38BDF8'
												: '1.5px solid #334155',
										fontFamily: FONT_MONO,
										fontSize: 16,
										fontWeight: 700,
										color: active ? '#F8FAFC' : '#64748B',
									}}
								>
									{step}
								</div>
							);
						})}
					</div>

					{/* Crash Chart Card */}
					<div
						style={{
							marginTop: 28,
							flex: 1,
							background: 'rgba(15, 23, 42, 0.86)',
							border: '1.5px solid rgba(148, 163, 184, 0.25)',
							borderRadius: 12,
							padding: '28px 36px',
							display: 'flex',
							flexDirection: 'column',
							justifyContent: 'space-between',
						}}
					>
						<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
							<div>
								<div style={{fontFamily: FONT_MONO, fontSize: 13, color: '#94A3B8', letterSpacing: 1.5}}>
									TACTICAL COLLAPSE TRACE
								</div>
								<div style={{fontSize: 30, fontWeight: 800, marginTop: 4}}>
									LEHMAN BROTHERS · $600B → $0
								</div>
							</div>
							<div style={{fontFamily: FONT_MONO, fontSize: 28, fontWeight: 800, color: '#F87171'}}>
								{frame > 85 ? '$0 (BANKRUPT)' : '$600B'}
							</div>
						</div>

						<svg width="1080" height="300" viewBox="0 0 1080 300" style={{marginTop: 10}}>
							<line x1="40" y1="260" x2="1040" y2="260" stroke="#334155" strokeWidth="2" />
							<line x1="40" y1="50" x2="1040" y2="50" stroke="#1E293B" strokeDasharray="6 6" strokeWidth="1.5" />
							<path
								d="M 50 75 L 320 68 L 580 95 L 740 165 L 980 255"
								fill="none"
								stroke="#EF4444"
								strokeWidth="7"
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeDasharray="560"
								strokeDashoffset={crashDash}
							/>
							{frame >= 85 && (
								<g>
									<circle cx="980" cy="255" r="14" fill="rgba(239, 68, 68, 0.3)" />
									<circle cx="980" cy="255" r="7" fill="#EF4444" />
								</g>
							)}
						</svg>
					</div>
				</AbsoluteFill>
			)}

			{/* Phase 2: Tactical Flow Diagram (Frames 120 - 245) */}
			{frame >= 118 && frame < 252 && (
				<AbsoluteFill
					style={{
						opacity: flowFade,
						justifyContent: 'center',
						alignItems: 'center',
						padding: '60px 70px',
					}}
				>
					<div style={{fontFamily: FONT_MONO, fontSize: 16, color: '#38BDF8', letterSpacing: 2, marginBottom: 34}}>
						MOVE 01 · CAPITAL FLOW CHAIN
					</div>

					<div style={{display: 'flex', alignItems: 'center', gap: 18}}>
						{[
							{title: 'FED', sub: '0% INTEREST', at: 124, accent: '#38BDF8'},
							{title: 'BANKS', sub: 'CHEAP CREDIT', at: 155, accent: '#FBBF24'},
							{title: 'HOUSING', sub: 'BUBBLE PEAK', at: 185, accent: '#F87171'},
						].map((node, idx) => {
							const active = frame >= node.at;
							const scale = active
								? spring({frame: frame - node.at, fps, config: {damping: 13}})
								: 0.92;
							return (
								<React.Fragment key={node.title}>
									<div
										style={{
											width: 265,
											padding: '32px 24px',
											borderRadius: 12,
											background: '#1E293B',
											border: `2.5px solid ${active ? node.accent : '#334155'}`,
											textAlign: 'center',
											transform: `scale(${scale})`,
											boxShadow: active ? `0 0 28px ${node.accent}33` : 'none',
										}}
									>
										<div style={{fontFamily: FONT_MONO, fontSize: 13, color: node.accent, fontWeight: 700}}>
											NODE 0{idx + 1}
										</div>
										<div style={{fontSize: 34, fontWeight: 900, marginTop: 6}}>{node.title}</div>
										<div style={{fontFamily: FONT_MONO, fontSize: 16, color: '#CBD5E1', marginTop: 8}}>
											{node.sub}
										</div>
									</div>

									{idx < 2 && (
										<svg width="110" height="40" viewBox="0 0 110 40">
											<line
												x1="6"
												y1="20"
												x2="86"
												y2="20"
												stroke="#F87171"
												strokeWidth="4"
												strokeDasharray="10 8"
												strokeDashoffset={arrowOffset}
											/>
											<polygon points="84,10 104,20 84,30" fill="#F87171" />
										</svg>
									)}
								</React.Fragment>
							);
						})}
					</div>
				</AbsoluteFill>
			)}

			{/* Phase 3: Generated Style Board Reveal (Frames 240 - 360) */}
			{showBoard && (
				<>
					<KenBurnsBoard src="previews/style3_playbook.png" startFrame={240} />
					<div
						style={{
							position: 'absolute',
							inset: 0,
							background: 'linear-gradient(to top, rgba(12, 18, 30, 0.88) 0%, transparent 45%)',
						}}
					/>
					<DirectionPill label="DIRECTION 03 · THE PLAYBOOK" dark />

					<div
						style={{
							position: 'absolute',
							left: 56,
							bottom: 42,
							transform: `translateY(${interpolate(titleSlide, [0, 1], [60, 0])}px)`,
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 15, color: '#F87171', fontWeight: 700, letterSpacing: 2}}>
							THE 2008 PLAYBOOK
						</div>
						<div style={{fontSize: 54, fontWeight: 900, letterSpacing: 1.5, color: '#FFFFFF', lineHeight: 1.05}}>
							4 MOVES TO ZERO
						</div>
					</div>
				</>
			)}
		</AbsoluteFill>
	);
};
