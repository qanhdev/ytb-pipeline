import React from 'react';
import {
	AbsoluteFill,
	Audio,
	Img,
	OffthreadVideo,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {
	BackdropKind,
	ChibiCharacter,
	ChibiMood,
	ChibiRole,
	ComicBackdrop,
	ComicIcon,
	ComicIconName,
	MascotHost,
	MascotPose,
	MascotThemeContext,
	MouthLevelContext,
	SpeechBubble,
} from './comic/ComicAssets';

export type ComicGridItem = {
	icon: ComicIconName;
	label: string;
	sublabel?: string;
	crossedOut?: boolean;
	arrowToNext?: boolean;
	highlight?: boolean;
	cueFrame?: number;
};

export type ComicActor = {
	role: ChibiRole;
	mood?: ChibiMood;
	label?: string;
	speech?: string;
	flipX?: boolean;
	cueFrame?: number;
	speechCueFrame?: number;
};

export type ComicBullet = string | { text: string; cueFrame?: number };

export type ComicChartPoint = {
	label: string;
	value: number;
	display?: string;
	note?: string;
	highlight?: boolean;
};

export type ComicScene = {
	kind:
	| 'comic_skit'
	| 'stock_cutaway'
	| 'grid_explainer'
	| 'concept_card'
	| 'source_receipt'
	| 'bullet_breakdown'
	| 'recap_cards'
	| 'mascot_commentary'
	| 'animated_chart';
	from: number;
	duration: number;
	backdrop?: BackdropKind;
	backdropSrc?: string;
	headline?: string;
	subline?: string;
	eyebrow?: string;
	mascot?: MascotPose;
	mascotFocus?: boolean;
	actors?: ComicActor[];
	items?: ComicGridItem[];
	bullets?: ComicBullet[];
	source?: string;
	articleTitle?: string;
	leadParagraph?: string;
	excerpt?: string;
	trailingParagraph?: string;
	highlight?: string;
	media?: {
		type: 'image' | 'video';
		src: string;
		credit?: string;
	};
	sfx?: string;
	interaction?: 'phish' | 'swap' | 'beg';
	interactionLabel?: string;
	interactionIcon?: ComicIconName;
	interactionColor?: 'red' | 'yellow' | 'green' | 'blue';
	interactionCueFrame?: number;
	cueFrame?: number;
	headlineCueFrame?: number;
	sublineCueFrame?: number;
	mascotCueFrame?: number;
	beats?: number[];
	chartPoints?: ComicChartPoint[];
	chartPrefix?: string;
	chartSuffix?: string;
	chartColor?: 'red' | 'green' | 'yellow';
};

export type ComicManifest = {
	title: string;
	brand?: string;
	theme?: 'default' | 'forensic';
	fps: number;
	durationInFrames: number;
	audio: string;
	mouth?: string;
	bgm?: string;
	thumbnail?: {
		brand?: string;
		headline: string;
		subline?: string;
		mascot?: MascotPose;
		mediaSrc?: string;
		heroPhotoSrc?: string;
		tag?: string;
		theme?: 'disaster' | 'gold' | 'forensic';
	};
	scenes: ComicScene[];
};

const SANS = "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const INK = '#141418';

const SFX_FILE: Record<string, string> = {
	pop: 'sfx/pop.wav',
	whoosh: 'sfx/whoosh.wav',
	paper: 'sfx/paper_flip.wav',
	cash: 'sfx/cash.wav',
	coin: 'sfx/coin.wav',
	thud: 'sfx/thud.wav',
	boom: 'sfx/boom.wav',
	alarm: 'sfx/alarm.wav',
	buzzer: 'sfx/buzzer.wav',
	glitch: 'sfx/glitch.wav',
};

const useSceneFade = (duration: number) => {
	const frame = useCurrentFrame();
	const fadeIn = interpolate(frame, [0, 5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	const fadeOut = interpolate(frame, [Math.max(0, duration - 5), duration], [1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return Math.min(fadeIn, fadeOut);
};

// 1. Comic Skit (Clean Lóng-style: large characters facing each other + back-and-forth speech + interaction prop)
const ComicSkitScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const actors = scene.actors ?? [];
	const focusBlur = scene.mascotFocus
		? interpolate(frame, [Math.floor(scene.duration * 0.55), Math.floor(scene.duration * 0.55) + 14], [0, 9], {
			extrapolateLeft: 'clamp',
			extrapolateRight: 'clamp',
		})
		: 0;

	const interactAt = scene.interactionCueFrame ?? actors[1]?.speechCueFrame ?? actors[0]?.speechCueFrame ?? 90;
	const interactProgress = spring({ frame: frame - interactAt, fps, config: { damping: 14, stiffness: 120 } });

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'candlestick_chart')} customSrc={scene.backdropSrc} blur={focusBlur} />

			<div
				style={{
					position: 'absolute',
					inset: 0,
					display: 'flex',
					alignItems: 'flex-end',
					justifyContent: 'center',
					gap: 140,
					paddingBottom: 0,
					paddingLeft: 80,
					paddingRight: 80,
					filter: focusBlur > 0 ? `blur(${focusBlur}px)` : undefined,
				}}
			>
				{actors.map((act, idx) => {
					const actorDelay = act.cueFrame ?? 0;
					const speechDelay = act.speechCueFrame ?? act.cueFrame ?? 12 + idx * 24;
					const enterSlide =
						actorDelay > 0
							? interpolate(
								spring({ frame: frame - actorDelay, fps, config: { damping: 15, stiffness: 130 } }),
								[0, 1],
								[idx === 0 ? -120 : 120, 0]
							)
							: 0;
					return (
						<div
							key={idx}
							style={{
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								gap: 10,
								transform: `translateX(${enterSlide}px)`,
							}}
						>
							{act.speech && (
								<SpeechBubble
									text={act.speech}
									tail="bottom"
									delay={speechDelay}
									maxWidth={500}
								/>
							)}
							<ChibiCharacter
								role={act.role}
								mood={act.mood}
								size={560}
								delay={actorDelay}
								flipX={act.flipX}
								speaking={Boolean(act.speech) && frame >= speechDelay}
							/>
						</div>
					);
				})}
			</div>

			{/* Animated Interaction Prop (custom label+icon OR preset — inline SVG only!) */}
			{(scene.interactionLabel || scene.interaction) && frame >= interactAt && (
				<div
					style={{
						position: 'absolute',
						bottom: 300,
						left: '50%',
						transform: `translateX(calc(-50% + ${interpolate(interactProgress, [0, 1], [-130, 0])}px)) translateY(${Math.sin(interactProgress * Math.PI) * -55}px) scale(${0.75 + 0.25 * interactProgress})`,
						opacity: interactProgress,
						zIndex: 15,
						pointerEvents: 'none',
					}}
				>
					{scene.interactionLabel ? (
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 12,
								backgroundColor:
									scene.interactionColor === 'green'
										? '#22c55e'
										: scene.interactionColor === 'yellow'
											? '#facc15'
											: scene.interactionColor === 'blue'
												? '#2563eb'
												: '#ef4444',
								color: scene.interactionColor === 'yellow' ? INK : '#ffffff',
								border: `5px solid ${INK}`,
								borderRadius: 16,
								padding: '10px 22px',
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 28,
								boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
								whiteSpace: 'nowrap',
							}}
						>
							{scene.interactionIcon && <ComicIcon name={scene.interactionIcon} size={34} />}
							<span>{scene.interactionLabel}</span>
						</div>
					) : scene.interaction === 'phish' ? (
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 12,
								backgroundColor: '#ef4444',
								color: '#ffffff',
								border: `5px solid ${INK}`,
								borderRadius: 16,
								padding: '10px 20px',
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 28,
								boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
							}}
						>
							<ComicIcon name="warning" size={34} />
							<span>SIGN_TX.EXE</span>
						</div>
					) : scene.interaction === 'swap' ? (
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 12,
								backgroundColor: '#facc15',
								color: INK,
								border: `5px solid ${INK}`,
								borderRadius: 16,
								padding: '10px 22px',
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 28,
								boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
							}}
						>
							<svg width="32" height="32" viewBox="0 0 32 32">
								<rect x="11" y="2" width="10" height="6" rx="2" fill="#94a3b8" stroke={INK} strokeWidth="2.5" />
								<rect x="11" y="24" width="10" height="6" rx="2" fill="#94a3b8" stroke={INK} strokeWidth="2.5" />
								<circle cx="16" cy="16" r="9.5" fill="#fef08a" stroke={INK} strokeWidth="3" />
								<line x1="16" y1="16" x2="16" y2="11" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
								<line x1="16" y1="16" x2="20" y2="16" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
							</svg>
							<span>ROLEX</span>
							<svg width="26" height="20" viewBox="0 0 26 20">
								<line x1="2" y1="10" x2="18" y2="10" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
								<polygon points="16,4 25,10 16,16" fill={INK} />
							</svg>
							<ComicIcon name="eth" size={32} />
							<span>ETH</span>
						</div>
					) : (
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 12,
								backgroundColor: '#22c55e',
								color: '#ffffff',
								border: `5px solid ${INK}`,
								borderRadius: 16,
								padding: '10px 22px',
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 30,
								boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
							}}
						>
							<ComicIcon name="cash" size={36} />
							<span>$20 GAS?</span>
						</div>
					)}
				</div>
			)}

			{scene.mascot && (
				<div
					style={{
						position: 'absolute',
						bottom: -14,
						left: scene.mascotFocus ? '50%' : 56,
						transform: scene.mascotFocus ? 'translateX(-50%)' : undefined,
						opacity: scene.mascotFocus
							? interpolate(frame, [Math.floor(scene.duration * 0.55), Math.floor(scene.duration * 0.55) + 12], [0, 1], {
								extrapolateLeft: 'clamp',
								extrapolateRight: 'clamp',
							})
							: 1,
					}}
				>
					<MascotHost pose={scene.mascot} size={580} />
				</div>
			)}
		</AbsoluteFill>
	);
};

// 2. Stock Cutaway (Dramatic real photo + punchy centered italic uppercase chapter title — exact Lóng 03:34 motif)
const StockCutawayScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const zoom = interpolate(frame, [0, Math.max(30, scene.duration)], [1.02, 1.11], { extrapolateRight: 'clamp' });
	const headDelay = scene.headlineCueFrame ?? 4;
	const subDelay = scene.sublineCueFrame ?? headDelay;
	const mascotDelay = scene.mascotCueFrame ?? 0;
	const titlePop = spring({ frame: frame - headDelay, fps, config: { damping: 15, stiffness: 145 } });
	const subPop = spring({ frame: frame - subDelay, fps, config: { damping: 15, stiffness: 145 } });
	const mascotPop = spring({ frame: frame - mascotDelay, fps, config: { damping: 14, stiffness: 150 } });

	return (
		<AbsoluteFill style={{ backgroundColor: '#090b10', overflow: 'hidden' }}>
			{scene.media?.type === 'video' ? (
				<OffthreadVideo
					src={staticFile(scene.media.src)}
					muted
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						transform: `scale(${zoom})`,
						filter: 'brightness(0.55) contrast(1.16)',
					}}
				/>
			) : (
				<Img
					src={staticFile(scene.media?.src || 'comic/art/bg_thumbnail.jpg')}
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						transform: `scale(${zoom})`,
						filter: 'brightness(0.58) contrast(1.14)',
					}}
				/>
			)}
			<AbsoluteFill
				style={{
					background: 'radial-gradient(circle at center, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.70) 100%)',
				}}
			/>

			<AbsoluteFill
				style={{
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'center',
					padding: '0 120px',
					textAlign: 'center',
				}}
			>
				{scene.headline && (
					<div
						style={{
							fontFamily: SANS,
							fontWeight: 900,
							fontSize: 96,
							fontStyle: 'italic',
							color: '#ffffff',
							textTransform: 'uppercase',
							lineHeight: 1.04,
							WebkitTextStroke: '4px rgba(0,0,0,0.82)',
							paintOrder: 'stroke fill',
							textShadow: '0 8px 34px rgba(0,0,0,0.92)',
							transform: `scale(${interpolate(titlePop, [0, 1], [0.88, 1])})`,
							opacity: titlePop,
						}}
					>
						{scene.headline}
					</div>
				)}
				{scene.subline && (
					<div
						style={{
							marginTop: 18,
							fontFamily: SANS,
							fontWeight: 800,
							fontSize: 34,
							color: '#ffe600',
							backgroundColor: 'rgba(9, 11, 16, 0.78)',
							border: '2px solid rgba(255, 230, 0, 0.45)',
							borderRadius: 12,
							padding: '10px 26px',
							letterSpacing: 1.5,
							textTransform: 'uppercase',
							boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
							transform: `scale(${interpolate(subPop, [0, 1], [0.92, 1])})`,
							opacity: subPop,
						}}
					>
						{scene.subline}
					</div>
				)}
			</AbsoluteFill>

			{scene.mascot && (
				<div style={{ position: 'absolute', bottom: -16, right: 64, opacity: mascotPop, transform: `translateY(${interpolate(mascotPop, [0, 1], [40, 0])}px)` }}>
					<MascotHost pose={scene.mascot} size={560} flipX />
				</div>
			)}

			{scene.media?.credit && (
				<div
					style={{
						position: 'absolute',
						bottom: 18,
						left: 28,
						fontFamily: SANS,
						fontWeight: 600,
						fontSize: 18,
						color: 'rgba(226, 232, 240, 0.78)',
						backgroundColor: 'rgba(0, 0, 0, 0.45)',
						padding: '4px 10px',
						borderRadius: 4,
					}}
				>
					Credit: {scene.media.credit}
				</div>
			)}
		</AbsoluteFill>
	);
};

// 3. Grid Explainer (Minimalist Lóng Dark Grid / Warm Paper + progressive left-to-right icons, dashed arrows, crisp white/dark text)
const GridExplainerScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const isLight = scene.backdrop === 'light_paper' || scene.backdrop === 'forensic_paper' || (isForensic && scene.backdrop !== 'dark_grid');
	const items = scene.items ?? [];
	const stepFrames = Math.max(18, Math.floor((scene.duration * 0.62) / Math.max(1, items.length)));

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'dark_grid')} />

			<div
				style={{
					position: 'absolute',
					inset: 0,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					gap: 64,
					padding: '0 120px',
					paddingBottom: scene.mascot ? 140 : 0,
				}}
			>
				{items.map((item, idx) => {
					const startAt = item.cueFrame ?? idx * stepFrames + 6;
					const pop = spring({ frame: frame - startAt, fps, config: { damping: 13, stiffness: 175 } });
					const nextStart = items[idx + 1]?.cueFrame ?? (idx + 1) * stepFrames + 6;
					const arrowPop = spring({ frame: frame - nextStart, fps, config: { damping: 13, stiffness: 175 } });
					const isHi = Boolean(item.highlight);
					return (
						<React.Fragment key={idx}>
							{isHi && idx > 0 && (
								<div
									style={{
										fontFamily: SANS,
										fontWeight: 900,
										fontSize: 64,
										color: isLight ? '#B91C1C' : '#ffe600',
										opacity: pop,
										transform: `scale(${pop})`,
										marginRight: -16,
									}}
								>
									=
								</div>
							)}
							<div
								style={{
									display: 'flex',
									flexDirection: 'column',
									alignItems: 'center',
									gap: 16,
									transform: `scale(${pop})`,
									opacity: pop,
									maxWidth: isHi ? 380 : 310,
									...(isHi
										? {
											padding: '28px 34px',
											borderRadius: 24,
											backgroundColor: isLight ? 'rgba(250, 204, 21, 0.18)' : 'rgba(239, 68, 68, 0.22)',
											border: `5px solid ${isLight ? '#dc2626' : '#ffe600'}`,
											boxShadow: '0 14px 36px rgba(239, 68, 68, 0.35)',
										}
										: {}),
								}}
							>
								<ComicIcon name={item.icon} size={isHi ? 160 : 146} crossedOut={item.crossedOut} />
								<div
									style={{
										fontFamily: SANS,
										fontWeight: 900,
										fontSize: isHi ? 42 : 36,
										color: isHi ? (isLight ? '#dc2626' : '#ffe600') : isLight ? INK : '#ffffff',
										textAlign: 'center',
										lineHeight: 1.15,
										letterSpacing: 0.5,
									}}
								>
									{item.label}
								</div>
								{item.sublabel && (
									<div
										style={{
											fontFamily: SANS,
											fontWeight: 700,
											fontSize: 23,
											color: isHi ? (isLight ? INK : '#fef08a') : isLight ? '#475569' : '#9ca3af',
											textAlign: 'center',
											lineHeight: 1.25,
										}}
									>
										{item.sublabel}
									</div>
								)}
							</div>
							{item.arrowToNext && idx < items.length - 1 && (
								<svg width="108" height="36" viewBox="0 0 108 36" style={{ opacity: arrowPop, transform: 'translateY(-28px)' }}>
									<line
										x1="4"
										y1="18"
										x2="86"
										y2="18"
										stroke={isLight ? INK : '#e5e7eb'}
										strokeWidth="4.5"
										strokeDasharray="10 8"
									/>
									<polygon points="84,8 104,18 84,28" fill={isLight ? INK : '#e5e7eb'} />
								</svg>
							)}
						</React.Fragment>
					);
				})}
			</div>

			{scene.mascot && (
				<div style={{ position: 'absolute', bottom: -18, left: '50%', transform: 'translateX(-50%)' }}>
					<MascotHost pose={scene.mascot} size={520} />
				</div>
			)}
		</AbsoluteFill>
	);
};

// 4. Concept Card (Exact Lóng 07:58: Warm Light Paper + bold uppercase term + parenthetical plain-English subtitle + row of icons)
const ConceptCardScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const headPop = spring({ frame: frame - (scene.headlineCueFrame ?? 4), fps, config: { damping: 14, stiffness: 155 } });
	const items = scene.items ?? [];

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'light_paper')} />
			<AbsoluteFill
				style={{
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'center',
					justifyContent: 'center',
					padding: '60px 120px',
					gap: 14,
				}}
			>
				<div
					style={{
						fontFamily: SANS,
						fontWeight: 900,
						fontSize: 84,
						color: INK,
						letterSpacing: 2,
						textTransform: 'uppercase',
						transform: `scale(${headPop})`,
						opacity: headPop,
					}}
				>
					{scene.headline}
				</div>
				{scene.subline && (
					<div
						style={{
							fontFamily: SANS,
							fontWeight: 700,
							fontSize: 30,
							color: '#374151',
							textTransform: 'uppercase',
							letterSpacing: 1,
							textAlign: 'center',
							opacity: headPop,
						}}
					>
						({scene.subline})
					</div>
				)}
				<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 72, marginTop: 48 }}>
					{items.map((item, idx) => {
						const startAt = item.cueFrame ?? 16 + idx * 16;
						const pop = spring({ frame: frame - startAt, fps, config: { damping: 12, stiffness: 165 } });
						return (
							<div
								key={idx}
								style={{
									display: 'flex',
									flexDirection: 'column',
									alignItems: 'center',
									gap: 16,
									transform: `scale(${pop})`,
									opacity: pop,
								}}
							>
								<ComicIcon name={item.icon} size={172} crossedOut={item.crossedOut} />
								<div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 28, color: INK }}>{item.label}</div>
							</div>
						);
					})}
				</div>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

// 5. Source Receipt (Exact Lóng 06:52 & 10:10: FULL-SCREEN off-white editorial webpage + dense context paragraphs + yellow marker sweep + bottom-right SOURCE + Host foreground)
const SourceReceiptScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const hlStart = scene.cueFrame ?? 22;
	const hlProgress = interpolate(frame, [hlStart, hlStart + 28], [0, 100], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const excerpt = scene.excerpt ?? '';
	const hl = scene.highlight ?? '';
	const idx = hl ? excerpt.toLowerCase().indexOf(hl.toLowerCase()) : -1;

	return (
		<AbsoluteFill style={{ backgroundColor: isForensic ? '#F4EFE6' : '#f7f7f5' }}>
			<div
				style={{
					position: 'absolute',
					top: 64,
					left: 240,
					right: 220,
					display: 'flex',
					flexDirection: 'column',
					gap: 26,
				}}
			>
				<div
					style={{
						fontFamily: SANS,
						fontWeight: 800,
						fontSize: 44,
						color: '#111827',
						lineHeight: 1.2,
						letterSpacing: -0.5,
					}}
				>
					{scene.articleTitle ?? scene.headline}
				</div>

				{scene.leadParagraph && (
					<div
						style={{
							fontFamily: SANS,
							fontSize: 25,
							lineHeight: 1.55,
							color: '#4b5563',
						}}
					>
						{scene.leadParagraph}
					</div>
				)}

				<div
					style={{
						fontFamily: SANS,
						fontSize: 28,
						lineHeight: 1.62,
						color: '#1f2937',
					}}
				>
					{idx >= 0 ? (
						<>
							{excerpt.slice(0, idx)}
							<span
								style={{
									backgroundImage: `linear-gradient(120deg, #fde047 0%, #fde047 ${hlProgress}%, transparent ${hlProgress}%)`,
									padding: '3px 6px',
									borderRadius: 3,
									fontWeight: 700,
									color: '#111827',
								}}
							>
								{excerpt.slice(idx, idx + hl.length)}
							</span>
							{excerpt.slice(idx + hl.length)}
						</>
					) : (
						excerpt
					)}
				</div>

				{scene.trailingParagraph && (
					<div
						style={{
							fontFamily: SANS,
							fontSize: 24,
							lineHeight: 1.55,
							color: '#6b7280',
						}}
					>
						{scene.trailingParagraph}
					</div>
				)}
			</div>

			{scene.mascot && (
				<div style={{ position: 'absolute', bottom: -18, left: 96 }}>
					<MascotHost pose={scene.mascot} size={580} />
				</div>
			)}

			{scene.source && (
				<div
					style={{
						position: 'absolute',
						bottom: 28,
						right: 44,
						color: '#111827',
						fontFamily: SANS,
						fontWeight: 900,
						fontSize: 24,
						letterSpacing: 1.2,
						textTransform: 'uppercase',
					}}
				>
					SOURCE: {scene.source}
				</div>
			)}
		</AbsoluteFill>
	);
};

// 6. Bullet Breakdown (Exact Lóng 12:00: Warm Paper + Host bottom-left + staggered red square bullets right)
const BulletBreakdownScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const isLight = scene.backdrop !== 'dark_grid';
	const bullets = scene.bullets ?? [];
	const step = Math.max(16, Math.floor((scene.duration * 0.62) / Math.max(1, bullets.length)));

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : isLight ? 'light_paper' : 'dark_grid')} />

			<div
				style={{
					position: 'absolute',
					top: 170,
					left: 620,
					right: 120,
					display: 'flex',
					flexDirection: 'column',
					gap: 42,
				}}
			>
				{bullets.map((b, idx) => {
					const text = typeof b === 'string' ? b : b.text;
					const startAt = (typeof b === 'string' ? undefined : b.cueFrame) ?? idx * step + 8;
					const pop = spring({ frame: frame - startAt, fps, config: { damping: 14, stiffness: 165 } });
					return (
						<div
							key={idx}
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 32,
								opacity: pop,
								transform: `translateX(${interpolate(pop, [0, 1], [40, 0])}px)`,
							}}
						>
							<div
								style={{
									width: 26,
									height: 26,
									minWidth: 26,
									backgroundColor: '#ef4444',
									borderRadius: 2,
								}}
							/>
							<div
								style={{
									fontFamily: SANS,
									fontWeight: 800,
									fontSize: 38,
									color: isLight ? INK : '#f8fafc',
									lineHeight: 1.25,
								}}
							>
								{text}
							</div>
						</div>
					);
				})}
			</div>

			<div style={{ position: 'absolute', bottom: -18, left: 56 }}>
				<MascotHost pose={scene.mascot ?? 'pointing'} size={600} />
			</div>
		</AbsoluteFill>
	);
};

// 7. Recap Cards (Exact Lóng 14:56-15:18: Clean Dark Grid + 3 icons popping in left-to-right with crisp white uppercase text)
const RecapCardsScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const items = scene.items ?? [];
	const step = Math.max(22, Math.floor((scene.duration * 0.58) / Math.max(1, items.length)));

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'dark_grid')} />
			<div
				style={{
					position: 'absolute',
					inset: 0,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					gap: isForensic ? 56 : 110,
					padding: '0 140px',
				}}
			>
				{items.map((item, idx) => {
					const startAt = item.cueFrame ?? idx * step + 10;
					const pop = spring({ frame: frame - startAt, fps, config: { damping: 13, stiffness: 155 } });
					return (
						<div
							key={idx}
							style={{
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								gap: 24,
								width: 390,
								padding: isForensic ? '32px 26px' : 0,
								backgroundColor: isForensic ? '#FFFDF8' : 'transparent',
								border: isForensic ? `4px solid ${INK}` : 'none',
								borderRadius: isForensic ? 18 : 0,
								boxShadow: isForensic ? '10px 10px 0 rgba(20,20,24,0.16)' : 'none',
								transform: `scale(${pop})`,
								opacity: pop,
							}}
						>
							<ComicIcon name={item.icon} size={156} />
							<div
								style={{
									fontFamily: SANS,
									fontWeight: 800,
									fontSize: 30,
									color: isForensic ? INK : '#f3f4f6',
									textAlign: 'center',
									textTransform: 'uppercase',
									lineHeight: 1.3,
								}}
							>
								{item.label}
							</div>
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

// 8. Mascot Commentary (Exact Lóng 00:33 / 09:26 / 12:22: Blurred background + floating keyword callout cards + big Host centered)
const MascotCommentaryScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const useLightCards = isForensic && !scene.media?.src && scene.backdrop !== 'dark_grid';
	const items = scene.items ?? [];
	const stepFrames = Math.max(18, Math.floor((scene.duration * 0.6) / Math.max(1, items.length)));

	return (
		<AbsoluteFill>
			{scene.media?.type === 'video' ? (
				<OffthreadVideo
					src={staticFile(scene.media.src)}
					muted
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						filter: 'blur(6px) brightness(0.52)',
						transform: 'scale(1.06)',
					}}
				/>
			) : scene.media?.src ? (
				<Img
					src={staticFile(scene.media.src)}
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						filter: 'blur(8px) brightness(0.58)',
						transform: 'scale(1.06)',
					}}
				/>
			) : (
				<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'hacker_room')} blur={isForensic && !scene.backdrop ? 0 : 8} />
			)}

			{items.length > 0 && (
				<div
					style={{
						position: 'absolute',
						top: 86,
						left: 80,
						right: 80,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						gap: 42,
						zIndex: 12,
					}}
				>
					{items.map((item, idx) => {
						const startAt = item.cueFrame ?? idx * stepFrames + 8;
						const pop = spring({ frame: frame - startAt, fps, config: { damping: 14, stiffness: 165 } });
						return (
							<div
								key={idx}
								style={{
									display: 'flex',
									flexDirection: 'column',
									alignItems: 'center',
									gap: 14,
									width: 380,
									padding: '22px 24px',
									backgroundColor: useLightCards ? '#FFFDF8' : 'rgba(15, 23, 42, 0.90)',
									border: `${useLightCards ? 4 : 5}px solid ${INK}`,
									borderRadius: useLightCards ? 16 : 24,
									boxShadow: useLightCards ? '8px 8px 0 rgba(20,20,24,0.18)' : '0 14px 32px rgba(0,0,0,0.52)',
									transform: `scale(${pop}) translateY(${interpolate(pop, [0, 1], [24, 0])}px)`,
									opacity: pop,
								}}
							>
								<ComicIcon name={item.icon} size={96} crossedOut={item.crossedOut} />
								<div
									style={{
										fontFamily: SANS,
										fontWeight: 900,
										fontSize: 28,
										color: useLightCards ? '#B91C1C' : '#ffe600',
										textAlign: 'center',
										textTransform: 'uppercase',
										lineHeight: 1.2,
										letterSpacing: 0.6,
									}}
								>
									{item.label}
								</div>
								{item.sublabel && (
									<div
										style={{
											fontFamily: SANS,
											fontWeight: 600,
											fontSize: 20,
											color: useLightCards ? '#374151' : '#e2e8f0',
											textAlign: 'center',
											lineHeight: 1.25,
										}}
									>
										{item.sublabel}
									</div>
								)}
							</div>
						);
					})}
				</div>
			)}

			<div style={{ position: 'absolute', bottom: -18, left: '50%', transform: 'translateX(-50%)', zIndex: 10 }}>
				<MascotHost pose={scene.mascot ?? 'deadpan'} size={620} />
			</div>
		</AbsoluteFill>
	);
};

// 9. Animated Chart (Vox / MagnatesMedia progressive line/area draw + live ticking numeric counter + milestone pins)
const CHART_ACCENT = {
	red: { line: '#ef4444', glow: 'rgba(239, 68, 68, 0.35)', fillTop: 'rgba(239, 68, 68, 0.36)' },
	green: { line: '#22c55e', glow: 'rgba(34, 197, 94, 0.35)', fillTop: 'rgba(34, 197, 94, 0.34)' },
	yellow: { line: '#facc15', glow: 'rgba(250, 204, 21, 0.35)', fillTop: 'rgba(250, 204, 21, 0.34)' },
};

const AnimatedChartScene: React.FC<{ scene: ComicScene }> = ({ scene }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const isForensic = React.useContext(MascotThemeContext) === 'forensic';
	const pts = scene.chartPoints ?? [
		{ label: '09:30', value: 0, display: '$0M' },
		{ label: '10:15', value: -440, display: '-$440M', highlight: true },
	];
	const isLight = scene.backdrop === 'light_paper' || scene.backdrop === 'forensic_paper' || (isForensic && scene.backdrop !== 'dark_grid');
	const accent = CHART_ACCENT[scene.chartColor ?? 'red'];
	const prefix = scene.chartPrefix ?? '$';
	const suffix = scene.chartSuffix ?? '';

	const headPop = spring({ frame: frame - (scene.headlineCueFrame ?? 4), fps, config: { damping: 14, stiffness: 155 } });
	const startF = 18;
	const endF = Math.max(startF + 30, scene.duration - 50);
	const progress = interpolate(frame, [startF, endF], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

	const vals = pts.map((p) => p.value);
	const rawMin = Math.min(...vals);
	const rawMax = Math.max(...vals);
	const span = Math.max(1e-6, rawMax - rawMin);
	const yMin = rawMin - span * 0.14;
	const yMax = rawMax + span * 0.14;

	const svgW = 1320;
	const svgH = 600;
	const padL = 115;
	const padR = 115;
	const padT = 95;
	const padB = 85;
	const plotW = svgW - padL - padR;
	const plotH = svgH - padT - padB;

	const toX = (i: number) => padL + (pts.length > 1 ? (i / (pts.length - 1)) * plotW : plotW / 2);
	const toY = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;

	const coords = pts.map((p, i) => ({ ...p, x: toX(i), y: toY(p.value) }));
	const exactIdx = progress * Math.max(0, coords.length - 1);
	const lo = Math.min(Math.floor(exactIdx), coords.length - 1);
	const hi = Math.min(lo + 1, coords.length - 1);
	const frac = exactIdx - lo;

	const tipX = coords[lo].x + (coords[hi].x - coords[lo].x) * frac;
	const tipY = coords[lo].y + (coords[hi].y - coords[lo].y) * frac;
	const liveVal = coords[lo].value + (coords[hi].value - coords[lo].value) * frac;

	const formatVal = (v: number) => {
		const sign = v < -0.5 ? '-' : '';
		const absV = Math.abs(v);
		const numStr = span < 20 ? absV.toFixed(1) : Math.round(absV).toLocaleString('en-US');
		return `${sign}${prefix}${numStr}${suffix}`;
	};

	const drawnCoords = coords.slice(0, lo + 1);
	if (frac > 0 || lo === coords.length - 1) {
		drawnCoords.push({ ...coords[hi], x: tipX, y: tipY, value: liveVal });
	}
	const polyPoints = drawnCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
	const baseLineY = padT + plotH;
	const areaPoints = drawnCoords.length
		? `${polyPoints} ${tipX.toFixed(1)},${baseLineY} ${coords[0].x.toFixed(1)},${baseLineY}`
		: '';

	const pulse = 1 + 0.16 * Math.sin(frame * 0.28);

	return (
		<AbsoluteFill>
			<ComicBackdrop kind={scene.backdrop ?? (isForensic ? 'forensic_paper' : 'dark_grid')} />

			{/* Top Header + Live Ticking Counter */}
			<div
				style={{
					position: 'absolute',
					top: 46,
					left: 84,
					right: 84,
					display: 'flex',
					alignItems: 'flex-start',
					justifyContent: 'space-between',
					gap: 32,
					opacity: headPop,
					transform: `translateY(${interpolate(headPop, [0, 1], [-14, 0])}px)`,
				}}
			>
				<div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
					{scene.eyebrow && (
						<div
							style={{
								alignSelf: 'flex-start',
								padding: '6px 16px',
								backgroundColor: '#facc15',
								border: `3.5px solid ${INK}`,
								borderRadius: 10,
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 18,
								letterSpacing: 1.4,
								color: INK,
								textTransform: 'uppercase',
							}}
						>
							{scene.eyebrow}
						</div>
					)}
					{scene.headline && (
						<div
							style={{
								fontFamily: SANS,
								fontWeight: 900,
								fontSize: 56,
								color: isLight ? INK : '#ffffff',
								letterSpacing: 0.8,
								lineHeight: 1.05,
								textTransform: 'uppercase',
							}}
						>
							{scene.headline}
						</div>
					)}
					{scene.subline && (
						<div
							style={{
								fontFamily: SANS,
								fontWeight: 800,
								fontSize: 25,
								color: isLight ? '#b91c1c' : '#fde047',
								letterSpacing: 0.6,
								textTransform: 'uppercase',
							}}
						>
							{scene.subline}
						</div>
					)}
				</div>

				<div
					style={{
						minWidth: 310,
						padding: '16px 32px',
						backgroundColor: '#0f172a',
						border: `5px solid ${INK}`,
						borderRadius: 22,
						boxShadow: `0 12px 28px ${accent.glow}`,
						display: 'flex',
						flexDirection: 'column',
						alignItems: 'flex-end',
					}}
				>
					<div
						style={{
							fontFamily: SANS,
							fontWeight: 800,
							fontSize: 16,
							letterSpacing: 1.5,
							color: '#94a3b8',
							textTransform: 'uppercase',
						}}
					>
						LIVE TRACKER
					</div>
					<div
						style={{
							fontFamily: SANS,
							fontWeight: 900,
							fontSize: 58,
							lineHeight: 1.1,
							color: accent.line,
							fontVariantNumeric: 'tabular-nums',
						}}
					>
						{formatVal(liveVal)}
					</div>
				</div>
			</div>

			{/* Main Animated Chart Card */}
			<div
				style={{
					position: 'absolute',
					top: 230,
					bottom: 72,
					left: 84,
					right: scene.mascot ? 410 : 84,
					backgroundColor: isLight ? '#fffdf8' : 'rgba(15, 23, 42, 0.90)',
					border: `5px solid ${INK}`,
					borderRadius: 28,
					boxShadow: '0 22px 48px rgba(0,0,0,0.45)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					padding: '18px 24px',
				}}
			>
				<svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
					<defs>
						<linearGradient id="comicChartArea" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0%" stopColor={accent.fillTop} />
							<stop offset="100%" stopColor="rgba(15,23,42,0.0)" />
						</linearGradient>
					</defs>

					{[0, 0.33, 0.66, 1].map((t, gi) => {
						const gy = padT + t * plotH;
						const gv = yMax - t * (yMax - yMin);
						return (
							<g key={gi}>
								<line
									x1={padL}
									y1={gy}
									x2={svgW - padR}
									y2={gy}
									stroke={isLight ? 'rgba(20,20,24,0.12)' : 'rgba(255,255,255,0.11)'}
									strokeWidth="2"
									strokeDasharray="8 8"
								/>
								<text
									x={padL - 16}
									y={gy + 6}
									textAnchor="end"
									fill={isLight ? '#4b5563' : '#94a3b8'}
									fontFamily={SANS}
									fontWeight="700"
									fontSize="20"
								>
									{formatVal(gv)}
								</text>
							</g>
						);
					})}

					{areaPoints && <polygon points={areaPoints} fill="url(#comicChartArea)" />}
					{polyPoints && (
						<>
							<polyline
								points={polyPoints}
								fill="none"
								stroke={accent.glow}
								strokeWidth="16"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
							<polyline
								points={polyPoints}
								fill="none"
								stroke={accent.line}
								strokeWidth="7"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</>
					)}

					{/* Glowing Head Dot */}
					<circle cx={tipX} cy={tipY} r={16 * pulse} fill={accent.glow} />
					<circle cx={tipX} cy={tipY} r={9} fill="#ffffff" stroke={accent.line} strokeWidth="4.5" />

					{/* X-axis Labels + Milestone Nodes & Callouts */}
					{coords.map((pt, i) => {
						const threshold = coords.length > 1 ? i / (coords.length - 1) : 0;
						const reachedFrame = startF + threshold * (endF - startF);
						const ptPop = spring({ frame: frame - reachedFrame, fps, config: { damping: 12, stiffness: 175 } });
						const isLow = pt.y > padT + plotH * 0.52;
						const boxY = isLow ? pt.y - 82 : pt.y + 22;
						const showCallout = Boolean(pt.display || pt.note || pt.highlight);

						return (
							<g key={i}>
								<text
									x={pt.x}
									y={baseLineY + 42}
									textAnchor="middle"
									fill={isLight ? '#374151' : '#cbd5e1'}
									fontFamily={SANS}
									fontWeight="800"
									fontSize="22"
									opacity={Math.max(0.35, ptPop)}
								>
									{pt.label}
								</text>

								{ptPop > 0.02 && (
									<g opacity={ptPop}>
										<circle
											cx={pt.x}
											cy={pt.y}
											r={pt.highlight ? 13 * pulse : 9}
											fill={pt.highlight ? '#ef4444' : '#ffffff'}
											stroke={INK}
											strokeWidth="4"
										/>
										{showCallout && (
											<g transform={`translate(${pt.x}, ${boxY}) scale(${ptPop})`}>
												<rect
													x={-98}
													y={0}
													width={196}
													height={pt.note ? 60 : 40}
													rx={12}
													fill={pt.highlight ? '#dc2626' : '#1e293b'}
													stroke={INK}
													strokeWidth="3.5"
												/>
												<text
													x={0}
													y={pt.note ? 26 : 27}
													textAnchor="middle"
													fill="#ffffff"
													fontFamily={SANS}
													fontWeight="900"
													fontSize="21"
												>
													{pt.display ?? formatVal(pt.value)}
												</text>
												{pt.note && (
													<text
														x={0}
														y={49}
														textAnchor="middle"
														fill="#fef08a"
														fontFamily={SANS}
														fontWeight="700"
														fontSize="15"
													>
														{pt.note}
													</text>
												)}
											</g>
										)}
									</g>
								)}
							</g>
						);
					})}
				</svg>
			</div>

			{scene.mascot && (
				<div style={{ position: 'absolute', bottom: -18, right: 14, zIndex: 12 }}>
					<MascotHost pose={scene.mascot} size={390} />
				</div>
			)}
		</AbsoluteFill>
	);
};

const SceneWrapper: React.FC<{ scene: ComicScene; mouth?: string }> = ({ scene, mouth }) => {
	const localFrame = useCurrentFrame();
	const opacity = useSceneFade(scene.duration);
	const sfxSrc = scene.sfx ? SFX_FILE[scene.sfx] : undefined;
	const globalFrame = scene.from + localFrame;
	const mouthLevel = mouth && globalFrame >= 0 && globalFrame < mouth.length ? Number(mouth[globalFrame]) || 0 : 0;

	// Subtle punch-in camera reset on auto-beats for long scenes (>12s)
	const beats = scene.beats ?? [];
	let beatScale = 1;
	let beatIdx = -1;
	for (let i = 0; i < beats.length; i++) {
		if (localFrame >= beats[i]) beatIdx = i;
	}
	if (beatIdx >= 0) {
		const isZoomed = beatIdx % 2 === 0;
		const dt = localFrame - beats[beatIdx];
		const fromScale = isZoomed ? 1 : 1.05;
		const toScale = isZoomed ? 1.05 : 1;
		beatScale = interpolate(dt, [0, 8], [fromScale, toScale], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
	}
	const beatOrigin = beatIdx % 2 === 0 ? '48% 42%' : '52% 48%';

	const renderBody = () => {
		switch (scene.kind) {
			case 'comic_skit':
				return <ComicSkitScene scene={scene} />;
			case 'stock_cutaway':
				return <StockCutawayScene scene={scene} />;
			case 'grid_explainer':
				return <GridExplainerScene scene={scene} />;
			case 'concept_card':
				return <ConceptCardScene scene={scene} />;
			case 'source_receipt':
				return <SourceReceiptScene scene={scene} />;
			case 'bullet_breakdown':
				return <BulletBreakdownScene scene={scene} />;
			case 'recap_cards':
				return <RecapCardsScene scene={scene} />;
			case 'mascot_commentary':
				return <MascotCommentaryScene scene={scene} />;
			case 'animated_chart':
				return <AnimatedChartScene scene={scene} />;
		}
	};

	return (
		<MouthLevelContext.Provider value={mouthLevel}>
			<AbsoluteFill
				style={{
					opacity,
					transform: beatScale !== 1 ? `scale(${beatScale})` : undefined,
					transformOrigin: beatOrigin,
				}}
			>
				{renderBody()}
				{sfxSrc && <Audio src={staticFile(sfxSrc)} volume={0.28} />}
				{beats.map((b, i) => (
					<Sequence key={`beat-${i}`} from={b} layout="none">
						<Audio src={staticFile('sfx/pop.wav')} volume={0.12} />
					</Sequence>
				))}
			</AbsoluteFill>
		</MouthLevelContext.Provider>
	);
};

export const ComicExplainer: React.FC<ComicManifest> = ({ audio, mouth, bgm, scenes, theme = 'default' }) => {
	return (
		<MascotThemeContext.Provider value={theme}>
			<AbsoluteFill style={{ backgroundColor: theme === 'forensic' ? '#F4EFE6' : '#1d1f23' }}>
				{scenes.map((scene, idx) => (
					<Sequence key={idx} from={scene.from} durationInFrames={scene.duration}>
						<SceneWrapper scene={scene} mouth={mouth} />
					</Sequence>
				))}

				{audio && <Audio src={staticFile(audio)} volume={1} />}
				{bgm && <Audio src={staticFile(bgm)} volume={0.055} loop />}
			</AbsoluteFill>
		</MascotThemeContext.Provider>
	);
};
