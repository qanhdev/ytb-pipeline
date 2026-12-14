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
import rough from 'roughjs';
import type {Drawable} from 'roughjs/bin/core';
import {evolvePath} from '@remotion/paths';
import {noise2D} from '@remotion/noise';
import {loadFont as loadNewsreader} from '@remotion/google-fonts/Newsreader';
import {loadFont as loadIBMPlexMono} from '@remotion/google-fonts/IBMPlexMono';
import type {DocuManifest, DocuMedia, DocuScene} from './DocuEngine';

const {fontFamily: FONT_SERIF} = loadNewsreader('normal', {
	weights: ['400', '600', '700'],
	subsets: ['latin'],
});

loadNewsreader('italic', {
	weights: ['400'],
	subsets: ['latin'],
});

const {fontFamily: FONT_MONO} = loadIBMPlexMono('normal', {
	weights: ['400', '600'],
	subsets: ['latin'],
});

const PALETTE = {
	paper: '#F4EFE6',
	paperCard: '#FAF7F0',
	paperWarm: '#EDE5D6',
	ink: '#171614',
	inkMuted: '#4A5568',
	crimson: '#B83227',
	ochre: '#F3D34A',
	amber: '#B7791F',
	sage: '#276749',
	rule: '#CFC6B4',
};

const FADE_FRAMES = 8;
const generator = rough.generator();

const isSingleSubpath = (d: string): boolean => !d.slice(1).includes('M');

type RoughShapeProps = {
	drawable: Drawable;
	progress?: number;
	strokeWidthOverride?: number;
	strokeDasharray?: string;
	opacity?: number;
};

const RoughShape: React.FC<RoughShapeProps> = ({
	drawable,
	progress = 1,
	strokeWidthOverride,
	strokeDasharray,
	opacity = 1,
}) => {
	const paths = generator.toPaths(drawable);
	const clamped = Math.max(0, Math.min(1, progress));
	if (clamped <= 0) return null;

	return (
		<g opacity={opacity}>
			{paths.map((p, idx) => {
				if (!p.d) return null;
				const strokeWidth = strokeWidthOverride ?? p.strokeWidth ?? 1.8;
				const isFill = p.fill && p.fill !== 'none';

				if (clamped < 1 && !isFill && isSingleSubpath(p.d) && !strokeDasharray) {
					const evolved = evolvePath(clamped, p.d);
					return (
						<path
							key={idx}
							d={p.d}
							fill="none"
							stroke={p.stroke}
							strokeWidth={strokeWidth}
							strokeLinecap="round"
							strokeLinejoin="round"
							strokeDasharray={evolved.strokeDasharray}
							strokeDashoffset={evolved.strokeDashoffset}
						/>
					);
				}

				return (
					<path
						key={idx}
						d={p.d}
						fill={p.fill}
						stroke={p.stroke}
						strokeWidth={strokeWidth}
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeDasharray={strokeDasharray}
						opacity={clamped < 1 ? clamped : 1}
					/>
				);
			})}
		</g>
	);
};

const PaperTextureOverlay: React.FC<{frame: number}> = ({frame}) => {
	const flickerSeed = 10 + (Math.floor(frame / 3) % 12);

	return (
		<AbsoluteFill style={{pointerEvents: 'none', zIndex: 30}}>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background:
						'radial-gradient(ellipse at 50% 45%, rgba(244,239,230,0) 58%, rgba(196,184,162,0.34) 100%)',
				}}
			/>

			<svg
				width="1920"
				height="1080"
				style={{position: 'absolute', inset: 0, opacity: 0.2, mixBlendMode: 'multiply'}}
			>
				<filter id="ce-paper-grain">
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.68"
						numOctaves={3}
						seed={4}
						stitchTiles="stitch"
					/>
					<feColorMatrix type="saturate" values="0" />
					<feComponentTransfer>
						<feFuncA type="linear" slope="0.22" />
					</feComponentTransfer>
				</filter>
				<rect width="1920" height="1080" filter="url(#ce-paper-grain)" />
			</svg>

			<svg
				width="1920"
				height="1080"
				style={{position: 'absolute', inset: 0, opacity: 0.04, mixBlendMode: 'multiply'}}
			>
				<filter id="ce-film-flicker">
					<feTurbulence type="turbulence" baseFrequency="0.85" numOctaves={2} seed={flickerSeed} />
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="1920" height="1080" filter="url(#ce-film-flicker)" />
			</svg>
		</AbsoluteFill>
	);
};

const EditorialChrome: React.FC<{
	frame: number;
	fps: number;
	sceneIndex: number;
	totalScenes: number;
	eyebrow: string;
	title: string;
}> = ({frame, fps, sceneIndex, totalScenes, eyebrow, title}) => {
	const totalSec = Math.floor(frame / fps);
	const mins = Math.floor(totalSec / 60)
		.toString()
		.padStart(2, '0');
	const secs = (totalSec % 60).toString().padStart(2, '0');
	const framesRem = (frame % fps).toString().padStart(2, '0');
	const figNum = String(sceneIndex + 1).padStart(2, '0');
	const figTotal = String(Math.max(1, totalScenes)).padStart(2, '0');

	return (
		<div style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 25}}>
			<div
				style={{
					position: 'absolute',
					top: 42,
					left: 84,
					right: 84,
					borderBottom: `1.5px solid ${PALETTE.ink}`,
					paddingBottom: 10,
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					fontFamily: FONT_MONO,
					fontSize: 15,
					fontWeight: 600,
					letterSpacing: 1.6,
					color: PALETTE.ink,
				}}
			>
				<span>
					FIG. {figNum}/{figTotal}
				</span>
				<span style={{color: PALETTE.crimson}}>{eyebrow || 'TECH-DISEASE INVESTIGATION'}</span>
				<span style={{color: PALETTE.inkMuted}}>
					REC 00:{mins}:{secs}:{framesRem}
				</span>
			</div>

			<div
				style={{
					position: 'absolute',
					bottom: 38,
					left: 84,
					right: 84,
					borderTop: `1px solid ${PALETTE.rule}`,
					paddingTop: 10,
					display: 'flex',
					justifyContent: 'space-between',
					fontFamily: FONT_MONO,
					fontSize: 13.5,
					letterSpacing: 1.2,
					color: PALETTE.inkMuted,
				}}
			>
				<span>{title.toUpperCase().slice(0, 72)}</span>
				<span>CLINICAL EDITORIAL ARCHIVE</span>
			</div>
		</div>
	);
};

const useSceneFade = (duration: number, isFirst = false): number => {
	const frame = useCurrentFrame();
	const fadeIn = isFirst ? 1 : interpolate(frame, [0, FADE_FRAMES], [0, 1], {extrapolateRight: 'clamp'});
	const fadeOut = interpolate(frame, [Math.max(0, duration - FADE_FRAMES), duration], [1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return fadeIn * fadeOut;
};

const getActiveMediaIndex = (frame: number, mediaCount: number, cutFrames?: number[], duration = 300): number => {
	if (mediaCount <= 1) return 0;
	if (cutFrames && cutFrames.length > 0) {
		let idx = 0;
		for (const cf of cutFrames) {
			if (frame >= cf) idx++;
		}
		return Math.min(mediaCount - 1, idx);
	}
	const step = Math.max(45, Math.floor(duration / mediaCount));
	return Math.min(mediaCount - 1, Math.floor(frame / step));
};

const EditorialMediaPlate: React.FC<{
	media?: DocuMedia;
	mediaList?: DocuMedia[];
	cutFrames?: number[];
	duration: number;
	width: number;
	height: number;
	seed?: number;
}> = ({media, mediaList, cutFrames, duration, width, height, seed = 91}) => {
	const frame = useCurrentFrame();
	const items = mediaList && mediaList.length > 0 ? mediaList : media ? [media] : [];
	if (items.length === 0) return null;

	const activeIdx = getActiveMediaIndex(frame, items.length, cutFrames, duration);
	const active = items[activeIdx] || items[0];
	const scale = interpolate(frame, [0, Math.max(60, duration)], [1.0, 1.07], {
		extrapolateRight: 'clamp',
	});

	const borderDrawable = React.useMemo(
		() =>
			generator.rectangle(3, 3, width - 6, height - 6, {
				seed,
				roughness: 1.0,
				stroke: PALETTE.ink,
				strokeWidth: 2,
			}),
		[width, height, seed],
	);

	return (
		<div style={{width, display: 'flex', flexDirection: 'column', gap: 10}}>
			<div
				style={{
					position: 'relative',
					width,
					height,
					background: PALETTE.paperCard,
					boxShadow: '0 18px 42px rgba(23, 22, 20, 0.12)',
					overflow: 'hidden',
					padding: 10,
					boxSizing: 'border-box',
				}}
			>
				<div style={{width: '100%', height: '100%', overflow: 'hidden', position: 'relative'}}>
					{active.src ? (
						active.type === 'video' ? (
							<OffthreadVideo
								src={staticFile(active.src)}
								muted
								style={{
									width: '100%',
									height: '100%',
									objectFit: 'cover',
									transform: `scale(${scale})`,
									filter: 'contrast(1.06) saturate(0.76) sepia(0.08)',
								}}
							/>
						) : (
							<Img
								src={staticFile(active.src)}
								style={{
									width: '100%',
									height: '100%',
									objectFit: 'cover',
									transform: `scale(${scale})`,
									filter: 'contrast(1.06) saturate(0.76) sepia(0.08)',
								}}
							/>
						)
					) : null}
					{/* Subtle warm paper tint overlay over B-roll */}
					<div
						style={{
							position: 'absolute',
							inset: 0,
							background: 'rgba(244, 239, 230, 0.08)',
							pointerEvents: 'none',
						}}
					/>
				</div>

				<svg
					width={width}
					height={height}
					style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
				>
					<RoughShape drawable={borderDrawable} />
				</svg>
			</div>

			{active.credit ? (
				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						fontFamily: FONT_MONO,
						fontSize: 13.5,
						letterSpacing: 1.1,
						color: PALETTE.inkMuted,
					}}
				>
					<span>ARCHIVE PLATE • {active.credit}</span>
					{items.length > 1 ? (
						<span>
							CLIP {activeIdx + 1}/{items.length}
						</span>
					) : null}
				</div>
			) : null}
		</div>
	);
};

/* -------------------------------------------------------------------------- */
/*  1. KINETIC STATEMENT (Editorial Thesis Spread + Highlighter)              */
/* -------------------------------------------------------------------------- */
const SceneKineticStatement: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const lines = scene.lines && scene.lines.length > 0 ? scene.lines : [scene.headline || ''];
	const hasMedia = Boolean(scene.media || (scene.mediaList && scene.mediaList.length > 0));
	const boil = Math.floor(frame / 3) % 3;

	const divider = React.useMemo(
		() =>
			generator.line(0, 10, 380, 10, {
				seed: 120 + boil,
				roughness: 1.1,
				stroke: PALETTE.crimson,
				strokeWidth: 2.5,
			}),
		[boil],
	);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '124px 96px 104px',
				display: 'flex',
				flexDirection: 'row',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 64,
			}}
		>
			<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 22}}>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.8,
							color: PALETTE.crimson,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}

				<div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
					{lines.map((line, idx) => {
						const startAt =
							scene.cutFrames && scene.cutFrames[idx - 1] !== undefined
								? scene.cutFrames[idx - 1]
								: idx * Math.min(48, Math.floor(scene.duration / Math.max(2, lines.length + 1)));
						const sp = spring({
							frame: Math.max(0, frame - startAt),
							fps,
							config: {damping: 17, mass: 0.9},
						});
						const y = interpolate(sp, [0, 1], [28, 0]);
						const lineOpacity = interpolate(frame - startAt, [0, 10], [0, 1], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						});
						const isLast = idx === lines.length - 1;
						const highlightScale = isLast
							? interpolate(frame - startAt, [8, 28], [0, 1], {
									extrapolateLeft: 'clamp',
									extrapolateRight: 'clamp',
								})
							: 0;

						return (
							<div
								key={idx}
								style={{
									opacity: lineOpacity,
									transform: `translateY(${y}px)`,
									fontFamily: FONT_SERIF,
									fontSize: hasMedia ? 64 : 78,
									fontWeight: 700,
									lineHeight: 1.12,
									letterSpacing: -1.4,
									color: PALETTE.ink,
								}}
							>
								<span style={{position: 'relative', display: 'inline-block', padding: '0 8px'}}>
									{isLast ? (
										<span
											style={{
												position: 'absolute',
												left: 0,
												right: 0,
												top: 10,
												bottom: 6,
												background: PALETTE.ochre,
												mixBlendMode: 'multiply',
												transformOrigin: 'left center',
												transform: `scaleX(${highlightScale}) rotate(-0.3deg)`,
												borderRadius: 3,
											}}
										/>
									) : null}
									<span style={{position: 'relative'}}>{line}</span>
								</span>
							</div>
						);
					})}
				</div>

				<svg width="400" height="22">
					<RoughShape
						drawable={divider}
						progress={interpolate(frame, [16, 42], [0, 1], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						})}
					/>
				</svg>

				{scene.subline ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 18,
							fontWeight: 600,
							letterSpacing: 1.4,
							color: PALETTE.inkMuted,
						}}
					>
						{scene.subline}
					</div>
				) : null}
			</div>

			{hasMedia ? (
				<EditorialMediaPlate
					media={scene.media}
					mediaList={scene.mediaList}
					cutFrames={scene.cutFrames}
					duration={scene.duration}
					width={680}
					height={470}
					seed={111}
				/>
			) : null}
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  2. BIG STAT (Split Spread: Archival Media + Giant Editorial Number)       */
/* -------------------------------------------------------------------------- */
const SceneBigStat: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const cueAt = scene.cueFrame ?? 18;
	const sp = spring({frame: Math.max(0, frame - Math.max(0, cueAt - 12)), fps, config: {damping: 16}});
	const y = interpolate(sp, [0, 1], [32, 0]);
	const boil = Math.floor(frame / 3) % 3;

	const statLine = React.useMemo(
		() =>
			generator.line(0, 10, 480, 10, {
				seed: 221 + boil,
				roughness: 1.15,
				stroke: PALETTE.ink,
				strokeWidth: 2.2,
			}),
		[boil],
	);

	const statStr = scene.stat || '';
	const statSize = statStr.length > 9 ? 96 : 126;

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '124px 96px 104px',
				display: 'flex',
				flexDirection: 'row',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 68,
			}}
		>
			<EditorialMediaPlate
				media={scene.media}
				mediaList={scene.mediaList}
				cutFrames={scene.cutFrames}
				duration={scene.duration}
				width={830}
				height={560}
				seed={202}
			/>

			<div
				style={{
					flex: 1,
					transform: `translateY(${y}px)`,
					display: 'flex',
					flexDirection: 'column',
					gap: 18,
				}}
			>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}

				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: statSize,
						fontWeight: 700,
						lineHeight: 0.96,
						letterSpacing: -3,
						color: PALETTE.ink,
					}}
				>
					{statStr}
				</div>

				{scene.headline ? (
					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 40,
							fontWeight: 600,
							lineHeight: 1.18,
							color: PALETTE.ink,
						}}
					>
						{scene.headline}
					</div>
				) : null}

				<svg width="500" height="20">
					<RoughShape drawable={statLine} />
				</svg>

				{scene.subline ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 17,
							lineHeight: 1.5,
							color: PALETTE.inkMuted,
						}}
					>
						{scene.subline}
					</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  3. COMPARE BARS (Hand-Inked Epidemiology Bar Chart)                       */
/* -------------------------------------------------------------------------- */
const accentToColor = (accent?: 'red' | 'blue' | 'amber' | 'green'): string => {
	if (accent === 'red') return PALETTE.crimson;
	if (accent === 'green') return PALETTE.sage;
	if (accent === 'amber') return PALETTE.amber;
	return PALETTE.inkMuted;
};

const SceneCompareBars: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const bars = scene.compareBars || [];
	const maxVal = Math.max(1, ...bars.map((b) => b.value)) * 1.14;
	const boil = Math.floor(frame / 3) % 3;

	const cueAt = scene.cueFrame ?? 48;
	const bar1Sp = spring({frame: Math.max(0, frame - 12), fps, config: {damping: 18}});
	const bar2Sp = spring({
		frame: Math.max(0, frame - Math.min(cueAt, 36)),
		fps,
		config: {damping: 16},
	});
	const arrowDraw = interpolate(frame, [Math.min(cueAt + 10, 56), Math.min(cueAt + 36, 86)], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const originX = 110;
	const baselineY = 470;
	const chartTopY = 55;
	const chartH = baselineY - chartTopY;

	const xAxis = React.useMemo(
		() => generator.line(originX, baselineY, 920, baselineY, {seed: 311, stroke: PALETTE.ink, strokeWidth: 2.2}),
		[],
	);
	const yAxis = React.useMemo(
		() => generator.line(originX, chartTopY - 12, originX, baselineY, {seed: 312, stroke: PALETTE.ink, strokeWidth: 2.2}),
		[],
	);

	const b0 = bars[0];
	const b1 = bars[1];
	const b0TargetH = b0 ? Math.max(18, Math.round((b0.value / maxVal) * chartH)) : 40;
	const b1TargetH = b1 ? Math.max(18, Math.round((b1.value / maxVal) * chartH)) : 280;
	const b0H = Math.max(2, b0TargetH * bar1Sp);
	const b1H = Math.max(2, b1TargetH * bar2Sp);

	const b0Rect = React.useMemo(
		() =>
			generator.rectangle(230, baselineY - b0H, 190, b0H, {
				seed: 320,
				roughness: 1.2,
				stroke: accentToColor(b0?.accent),
				strokeWidth: 2.4,
				fill: accentToColor(b0?.accent),
				fillStyle: 'hachure',
				fillWeight: 2.4,
				hachureGap: 9,
			}),
		[Math.round(b0H), b0?.accent],
	);

	const b1Rect = React.useMemo(
		() =>
			generator.rectangle(570, baselineY - b1H, 190, b1H, {
				seed: 321 + boil,
				roughness: 1.25,
				stroke: accentToColor(b1?.accent || 'red'),
				strokeWidth: 2.6,
				fill: accentToColor(b1?.accent || 'red'),
				fillStyle: 'hachure',
				fillWeight: 2.6,
				hachureGap: 8,
			}),
		[Math.round(b1H), b1?.accent, boil],
	);

	const surgeArrow = React.useMemo(() => {
		const startY = Math.max(chartTopY + 40, baselineY - b0TargetH - 44);
		const endY = Math.min(baselineY - 40, baselineY - b1TargetH + 22);
		const midY = Math.min(startY, endY) - 45;
		return generator.curve(
			[
				[385, startY],
				[465, midY],
				[554, endY],
			],
			{seed: 333 + boil, roughness: 1.1, stroke: PALETTE.crimson, strokeWidth: 2.8},
		);
	}, [b0TargetH, b1TargetH, boil]);

	const calloutBox = React.useMemo(
		() =>
			generator.rectangle(4, 4, 612, 212, {
				seed: 340 + boil,
				roughness: 1.15,
				stroke: PALETTE.ink,
				strokeWidth: 2,
				fill: PALETTE.paperCard,
				fillStyle: 'solid',
			}),
		[boil],
	);

	const endArrowY = Math.min(baselineY - 40, baselineY - b1TargetH + 22);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '118px 92px 96px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
							marginBottom: 8,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 60,
						fontWeight: 700,
						lineHeight: 1.08,
						letterSpacing: -1.2,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
			</div>

			<div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 56}}>
				{/* Left RoughJS Bar Chart */}
				<div style={{position: 'relative', width: 980, height: 570}}>
					<svg width="980" height="570" style={{overflow: 'visible'}}>
						{[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
							const y = baselineY - chartH * ratio;
							return (
								<line
									key={idx}
									x1={originX}
									y1={y}
									x2={920}
									y2={y}
									stroke={PALETTE.rule}
									strokeWidth={1.2}
									strokeDasharray="5 6"
								/>
							);
						})}

						{b0 && bar1Sp > 0.02 ? <RoughShape drawable={b0Rect} /> : null}
						{b1 && bar2Sp > 0.02 ? <RoughShape drawable={b1Rect} /> : null}
						<RoughShape drawable={xAxis} />
						<RoughShape drawable={yAxis} />

						{b0 && b1 ? (
							<>
								<RoughShape drawable={surgeArrow} progress={arrowDraw} />
								{arrowDraw > 0.85 ? (
									<path
										d={`M 542 ${endArrowY - 12} L 558 ${endArrowY + 2} L 540 ${endArrowY + 11}`}
										fill="none"
										stroke={PALETTE.crimson}
										strokeWidth={2.8}
										strokeLinecap="round"
										strokeLinejoin="round"
									/>
								) : null}
							</>
						) : null}

						{b0 ? (
							<text
								x={325}
								y={baselineY - b0H - 18}
								textAnchor="middle"
								style={{
									fontFamily: FONT_SERIF,
									fontSize: 38,
									fontWeight: 700,
									fill: accentToColor(b0.accent),
									opacity: bar1Sp,
								}}
							>
								{b0.display}
							</text>
						) : null}

						{b1 ? (
							<text
								x={665}
								y={baselineY - b1H - 18}
								textAnchor="middle"
								style={{
									fontFamily: FONT_SERIF,
									fontSize: 42,
									fontWeight: 700,
									fill: accentToColor(b1.accent || 'red'),
									opacity: bar2Sp,
								}}
							>
								{b1.display}
							</text>
						) : null}
					</svg>

					{b0 ? (
						<div style={{position: 'absolute', left: 195, top: 488, width: 260, textAlign: 'center'}}>
							<div style={{fontFamily: FONT_MONO, fontSize: 16, fontWeight: 600, color: PALETTE.ink}}>
								{b0.label}
							</div>
							{b0.sub ? (
								<div style={{fontFamily: FONT_MONO, fontSize: 14, color: PALETTE.inkMuted}}>{b0.sub}</div>
							) : null}
						</div>
					) : null}

					{b1 ? (
						<div style={{position: 'absolute', left: 535, top: 488, width: 260, textAlign: 'center'}}>
							<div
								style={{
									fontFamily: FONT_MONO,
									fontSize: 16,
									fontWeight: 600,
									color: accentToColor(b1.accent || 'red'),
								}}
							>
								{b1.label}
							</div>
							{b1.sub ? (
								<div style={{fontFamily: FONT_MONO, fontSize: 14, color: PALETTE.inkMuted}}>{b1.sub}</div>
							) : null}
						</div>
					) : null}
				</div>

				{/* Right Callout + Optional B-Roll */}
				<div style={{width: 620, display: 'flex', flexDirection: 'column', gap: 28}}>
					<div
						style={{
							position: 'relative',
							width: 620,
							height: 220,
							padding: '28px 32px',
							boxSizing: 'border-box',
							boxShadow: '0 14px 32px rgba(23,22,20,0.08)',
						}}
					>
						<svg width="620" height="220" style={{position: 'absolute', inset: 0}}>
							<RoughShape drawable={calloutBox} />
						</svg>
						<div style={{position: 'relative', zIndex: 2}}>
							{scene.stat ? (
								<div
									style={{
										fontFamily: FONT_SERIF,
										fontSize: 68,
										fontWeight: 700,
										lineHeight: 1,
										color: PALETTE.crimson,
										marginBottom: 12,
									}}
								>
									{scene.stat}
								</div>
							) : null}
							{scene.subline ? (
								<div
									style={{
										fontFamily: FONT_MONO,
										fontSize: 16,
										lineHeight: 1.5,
										color: PALETTE.ink,
									}}
								>
									{scene.subline}
								</div>
							) : null}
						</div>
					</div>

					{scene.media ? (
						<EditorialMediaPlate
							media={scene.media}
							duration={scene.duration}
							width={620}
							height={310}
							seed={355}
						/>
					) : null}
				</div>
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  4. MEDIA HERO (Framed Archival Film Plate + Editorial Caption Strip)      */
/* -------------------------------------------------------------------------- */
const SceneMediaHero: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const sp = spring({frame, fps, config: {damping: 18}});
	const y = interpolate(sp, [0, 1], [20, 0]);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '112px 100px 92px',
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 22,
			}}
		>
			<EditorialMediaPlate
				media={scene.media}
				mediaList={scene.mediaList}
				cutFrames={scene.cutFrames}
				duration={scene.duration}
				width={1720}
				height={640}
				seed={401}
			/>

			<div
				style={{
					width: 1720,
					transform: `translateY(${y}px)`,
					borderTop: `2px solid ${PALETTE.ink}`,
					paddingTop: 18,
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'flex-end',
					gap: 40,
				}}
			>
				<div>
					{scene.eyebrow ? (
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 15,
								fontWeight: 600,
								letterSpacing: 1.6,
								color: PALETTE.crimson,
								marginBottom: 6,
							}}
						>
							{scene.eyebrow}
						</div>
					) : null}
					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 52,
							fontWeight: 700,
							lineHeight: 1.08,
							letterSpacing: -1,
							color: PALETTE.ink,
						}}
					>
						{scene.headline}
					</div>
				</div>

				{scene.subline ? (
					<div
						style={{
							maxWidth: 580,
							textAlign: 'right',
							fontFamily: FONT_MONO,
							fontSize: 16,
							lineHeight: 1.45,
							color: PALETTE.inkMuted,
						}}
					>
						{scene.subline}
					</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  5. WEB CARD / DOCUMENT (Journal Clipping + Sweeping Highlighter)          */
/* -------------------------------------------------------------------------- */
const renderHighlightedExcerpt = (
	excerpt: string,
	highlight: string | undefined,
	highlightProgress: number,
	color: 'yellow' | 'red' = 'yellow',
): React.ReactNode => {
	if (!highlight) return excerpt;
	const idx = excerpt.toLowerCase().indexOf(highlight.toLowerCase());
	if (idx === -1) return excerpt;
	const pre = excerpt.slice(0, idx);
	const hit = excerpt.slice(idx, idx + highlight.length);
	const post = excerpt.slice(idx + highlight.length);
	const bg = color === 'red' ? 'rgba(184, 50, 39, 0.25)' : PALETTE.ochre;

	return (
		<>
			{pre}
			<span
				style={{
					backgroundImage: `linear-gradient(${bg}, ${bg})`,
					backgroundRepeat: 'no-repeat',
					backgroundSize: `${Math.round(highlightProgress * 100)}% 92%`,
					backgroundPosition: '0 75%',
					padding: '2px 4px',
					fontWeight: 700,
				}}
			>
				{hit}
			</span>
			{post}
		</>
	);
};

const SceneJournalClipping: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const boil = Math.floor(frame / 3) % 3;

	const cardSp = spring({frame, fps, config: {damping: 18}});
	const cardY = interpolate(cardSp, [0, 1], [32, 0]);
	const cueAt = Math.max(24, Math.min(scene.duration - 45, scene.cueFrame ?? 60));
	const hiProg = interpolate(frame, [Math.max(18, cueAt - 36), cueAt + 14], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const hasMedia = Boolean(scene.media || (scene.mediaList && scene.mediaList.length > 0));
	const cardW = hasMedia ? 1040 : 1480;
	const cardH = 680;

	const cardBorder = React.useMemo(
		() =>
			generator.rectangle(4, 4, cardW - 8, cardH - 8, {
				seed: 511 + boil,
				roughness: 1.1,
				stroke: PALETTE.ink,
				strokeWidth: 2,
			}),
		[cardW, cardH, boil],
	);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '118px 90px 92px',
				display: 'flex',
				flexDirection: 'row',
				alignItems: 'center',
				justifyContent: hasMedia ? 'space-between' : 'center',
				gap: 56,
			}}
		>
			<div
				style={{
					position: 'relative',
					width: cardW,
					height: cardH,
					background: PALETTE.paperCard,
					boxShadow: '0 18px 44px rgba(23, 22, 20, 0.09)',
					padding: '44px 54px',
					boxSizing: 'border-box',
					transform: `translateY(${cardY}px) rotate(-0.25deg)`,
					display: 'flex',
					flexDirection: 'column',
					justifyContent: 'space-between',
				}}
			>
				<svg
					width={cardW}
					height={cardH}
					style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
				>
					<RoughShape drawable={cardBorder} />
				</svg>

				<div>
					{/* Masthead */}
					<div
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							borderBottom: `2px solid ${PALETTE.ink}`,
							paddingBottom: 14,
							marginBottom: 22,
						}}
					>
						<span
							style={{
								fontFamily: FONT_MONO,
								fontSize: 15,
								fontWeight: 600,
								letterSpacing: 1.5,
								color: PALETTE.ink,
							}}
						>
							{scene.source || 'CLINICAL LITERATURE ARCHIVE'}
						</span>
						{scene.date ? (
							<span
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									padding: '4px 10px',
									background: PALETTE.paperWarm,
									border: `1px solid ${PALETTE.rule}`,
									color: PALETTE.inkMuted,
								}}
							>
								{scene.date}
							</span>
						) : null}
					</div>

					{scene.headline ? (
						<div
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 40,
								fontWeight: 700,
								lineHeight: 1.18,
								color: PALETTE.ink,
								marginBottom: 26,
							}}
						>
							{scene.headline}
						</div>
					) : null}

					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 38,
							lineHeight: 1.48,
							color: PALETTE.ink,
						}}
					>
						“{renderHighlightedExcerpt(scene.excerpt || '', scene.highlight, hiProg, scene.highlightColor)}”
					</div>
				</div>

				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						fontFamily: FONT_MONO,
						fontSize: 14,
						color: PALETTE.inkMuted,
						borderTop: `1px solid ${PALETTE.rule}`,
						paddingTop: 14,
					}}
				>
					<span>DOCUMENT EVIDENCE EXCERPT</span>
					<span style={{color: PALETTE.crimson, fontWeight: 600}}>
						{scene.stamp || 'VERIFIED CITATION'}
					</span>
				</div>
			</div>

			{hasMedia ? (
				<EditorialMediaPlate
					media={scene.media}
					mediaList={scene.mediaList}
					cutFrames={scene.cutFrames}
					duration={scene.duration}
					width={640}
					height={480}
					seed={522}
				/>
			) : null}
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  6. EXPECTED VS REALITY (Two-Column Clinical Dossier + Glossary)           */
/* -------------------------------------------------------------------------- */
const SceneExpectedVsReality: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const left = scene.left;
	const right = scene.right;
	const boil = Math.floor(frame / 3) % 3;

	const leftBorder = React.useMemo(
		() =>
			generator.rectangle(4, 4, 822, 532, {
				seed: 611,
				roughness: 1.1,
				stroke: PALETTE.sage,
				strokeWidth: 2,
				fill: PALETTE.paperCard,
				fillStyle: 'solid',
			}),
		[],
	);

	const rightBorder = React.useMemo(
		() =>
			generator.rectangle(4, 4, 822, 532, {
				seed: 612 + boil,
				roughness: 1.15,
				stroke: PALETTE.crimson,
				strokeWidth: 2.4,
				fill: PALETTE.paperCard,
				fillStyle: 'solid',
			}),
		[boil],
	);

	const renderCol = (
		col: NonNullable<DocuScene['left']>,
		border: Drawable,
		accent: string,
		delayOffset: number,
	) => (
		<div
			style={{
				position: 'relative',
				width: 830,
				height: 540,
				padding: '32px 38px',
				boxSizing: 'border-box',
				boxShadow: '0 14px 34px rgba(23,22,20,0.08)',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<svg width="830" height="540" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
				<RoughShape drawable={border} />
			</svg>

			<div style={{position: 'relative', zIndex: 2}}>
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 15,
						fontWeight: 600,
						letterSpacing: 1.5,
						color: accent,
						marginBottom: 8,
					}}
				>
					{col.tag}
				</div>
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 40,
						fontWeight: 700,
						color: PALETTE.ink,
						borderBottom: `1.5px solid ${PALETTE.rule}`,
						paddingBottom: 14,
						marginBottom: 20,
					}}
				>
					{col.title}
				</div>

				<div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
					{col.steps.map((step, idx) => {
						const startAt = delayOffset + idx * 18;
						const sp = spring({frame: Math.max(0, frame - startAt), fps, config: {damping: 18}});
						return (
							<div
								key={idx}
								style={{
									opacity: sp,
									transform: `translateX(${interpolate(sp, [0, 1], [16, 0])}px)`,
									display: 'flex',
									alignItems: 'baseline',
									gap: 14,
									fontFamily: FONT_SERIF,
									fontSize: 29,
									lineHeight: 1.32,
									color: PALETTE.ink,
								}}
							>
								<span style={{fontFamily: FONT_MONO, fontSize: 15, fontWeight: 600, color: accent}}>
									0{idx + 1}.
								</span>
								<span>{step}</span>
							</div>
						);
					})}
				</div>
			</div>

			<div
				style={{
					position: 'relative',
					zIndex: 2,
					padding: '12px 18px',
					background: accent,
					color: PALETTE.paper,
					fontFamily: FONT_MONO,
					fontSize: 16,
					fontWeight: 600,
					letterSpacing: 1.2,
					textAlign: 'center',
				}}
			>
				{col.verdict}
			</div>
		</div>
	);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '114px 92px 88px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
							marginBottom: 6,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 56,
						fontWeight: 700,
						lineHeight: 1.1,
						letterSpacing: -1.1,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
			</div>

			<div style={{display: 'flex', justifyContent: 'space-between', gap: 56}}>
				{left ? renderCol(left, leftBorder, PALETTE.sage, 10) : null}
				{right ? renderCol(right, rightBorder, PALETTE.crimson, 45) : null}
			</div>

			{scene.glossary ? (
				<div
					style={{
						background: PALETTE.paperWarm,
						border: `1.5px solid ${PALETTE.ink}`,
						padding: '14px 24px',
						display: 'flex',
						alignItems: 'baseline',
						gap: 18,
					}}
				>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 15,
							fontWeight: 600,
							color: PALETTE.crimson,
							whiteSpace: 'nowrap',
						}}
					>
						GLOSSARY • {scene.glossary.term}:
					</span>
					<span style={{fontFamily: FONT_SERIF, fontSize: 24, color: PALETTE.ink}}>
						{scene.glossary.definition}
					</span>
				</div>
			) : null}
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  7. FLOW SIM (Inked Biological Mechanism Diagram)                          */
/* -------------------------------------------------------------------------- */
const SceneFlowSim: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const opacity = useSceneFade(scene.duration, isFirst);
	const nodes = scene.flowNodes || [];
	const edges = scene.flowEdges || [];
	const boil = Math.floor(frame / 3) % 3;

	const svgW = 1720;
	const svgH = 640;
	const padX = 155;
	const padY = 105;

	const minX = nodes.length ? Math.min(...nodes.map((n) => n.x)) : 0;
	const maxX = nodes.length ? Math.max(...nodes.map((n) => n.x)) : 1000;
	const minY = nodes.length ? Math.min(...nodes.map((n) => n.y)) : 0;
	const maxY = nodes.length ? Math.max(...nodes.map((n) => n.y)) : 500;
	const spanX = Math.max(1, maxX - minX);
	const spanY = Math.max(1, maxY - minY);

	const mapPos = (x: number, y: number): [number, number] => [
		padX + ((x - minX) / spanX) * (svgW - padX * 2),
		padY + ((y - minY) / spanY) * (svgH - padY * 2 - 48),
	];

	const nodeMap = new Map<string, {cx: number; cy: number; role: string}>();
	nodes.forEach((n) => {
		const [cx, cy] = mapPos(n.x, n.y);
		nodeMap.set(n.id, {cx, cy, role: n.role || 'source'});
	});

	const countProg = interpolate(frame, [16, Math.max(40, scene.duration - 40)], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const counterVal = scene.counterMax ? Math.round(scene.counterMax * countProg) : 0;
	const counterStr =
		counterVal >= 1_000_000_000
			? `${(counterVal / 1_000_000_000).toFixed(2)}B`
			: counterVal.toLocaleString('en-US');

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '114px 96px 92px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
				<div>
					{scene.eyebrow ? (
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 16,
								fontWeight: 600,
								letterSpacing: 1.6,
								color: PALETTE.crimson,
								marginBottom: 6,
							}}
						>
							{scene.eyebrow}
						</div>
					) : null}
					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 56,
							fontWeight: 700,
							lineHeight: 1.08,
							color: PALETTE.ink,
						}}
					>
						{scene.headline}
					</div>
				</div>

				{scene.counterLabel ? (
					<div
						style={{
							background: PALETTE.paperCard,
							border: `1.5px solid ${PALETTE.ink}`,
							padding: '12px 22px',
							textAlign: 'right',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 13, color: PALETTE.inkMuted}}>
							{scene.counterLabel}
						</div>
						<div style={{fontFamily: FONT_SERIF, fontSize: 38, fontWeight: 700, color: PALETTE.crimson}}>
							{counterStr}
						</div>
					</div>
				) : null}
			</div>

			<div
				style={{
					position: 'relative',
					width: svgW,
					height: svgH,
					background: PALETTE.paperCard,
					border: `1.5px solid ${PALETTE.ink}`,
					boxShadow: '0 16px 38px rgba(23,22,20,0.08)',
				}}
			>
				<svg width={svgW} height={svgH}>
					{/* Subtle engineering dot/rule grid */}
					{Array.from({length: 7}).map((_, r) => (
						<line
							key={`hr-${r}`}
							x1={0}
							y1={(r + 1) * 78}
							x2={svgW}
							y2={(r + 1) * 78}
							stroke={PALETTE.rule}
							strokeWidth={0.8}
							strokeDasharray="3 6"
						/>
					))}

					{/* Edges */}
					{edges.map((e, idx) => {
						const a = nodeMap.get(e.from);
						const b = nodeMap.get(e.to);
						if (!a || !b) return null;
						const edgeProg = interpolate(frame, [16 + idx * 20, 44 + idx * 20], [0, 1], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						});
						const isLoopback = a.cx > b.cx + 100;
						const mx = (a.cx + b.cx) / 2;
						const my = isLoopback ? svgH - 36 : (a.cy + b.cy) / 2 - 14;
						const curvePoints: [number, number][] = isLoopback
							? [
									[a.cx, a.cy + 46],
									[a.cx - 90, svgH - 46],
									[mx, svgH - 36],
									[b.cx + 90, svgH - 46],
									[b.cx, b.cy + 46],
								]
							: [
									[a.cx, a.cy],
									[mx, my],
									[b.cx, b.cy],
								];
						const curveD = generator.curve(curvePoints, {
							seed: 700 + idx + boil,
							roughness: 0.9,
							stroke: e.bad ? PALETTE.crimson : PALETTE.inkMuted,
							strokeWidth: 2.4,
						});
						const pillW = Math.max(106, (e.label?.length || 0) * 9 + 24);
						return (
							<g key={`edge-${idx}`}>
								<RoughShape drawable={curveD} progress={edgeProg} />
								{e.label && edgeProg > 0.45 ? (
									<g opacity={interpolate(edgeProg, [0.45, 0.85], [0, 1], {extrapolateRight: 'clamp'})}>
										<rect
											x={mx - pillW / 2}
											y={my - 13}
											width={pillW}
											height={25}
											fill={PALETTE.paperWarm}
											stroke={e.bad ? PALETTE.crimson : PALETTE.ink}
											strokeWidth={1.2}
										/>
										<text
											x={mx}
											y={my + 4}
											textAnchor="middle"
											style={{
												fontFamily: FONT_MONO,
												fontSize: 11.5,
												fontWeight: 600,
												fill: e.bad ? PALETTE.crimson : PALETTE.ink,
											}}
										>
											{e.label}
										</text>
									</g>
								) : null}
							</g>
						);
					})}

					{/* Nodes */}
					{nodes.map((n, idx) => {
						const pos = nodeMap.get(n.id);
						if (!pos) return null;
						const w = 240;
						const h = 96;
						const x = pos.cx - w / 2;
						const y = pos.cy - h / 2;
						const isBad = n.role === 'fail' || n.role === 'target';
						const stroke = isBad ? PALETTE.crimson : PALETTE.ink;
						const box = generator.rectangle(x, y, w, h, {
							seed: 750 + idx,
							roughness: 1.1,
							stroke,
							strokeWidth: isBad ? 2.6 : 2,
							fill: PALETTE.paper,
							fillStyle: 'solid',
						});
						const nodeOp = interpolate(frame, [6 + idx * 10, 22 + idx * 10], [0, 1], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						});
						return (
							<g key={n.id} opacity={nodeOp}>
								<RoughShape drawable={box} />
								<text
									x={pos.cx}
									y={pos.cy - 6}
									textAnchor="middle"
									style={{
										fontFamily: FONT_MONO,
										fontSize: 17,
										fontWeight: 600,
										fill: isBad ? PALETTE.crimson : PALETTE.ink,
									}}
								>
									{n.label}
								</text>
								<text
									x={pos.cx}
									y={pos.cy + 22}
									textAnchor="middle"
									style={{
										fontFamily: FONT_SERIF,
										fontSize: 21,
										fill: PALETTE.inkMuted,
									}}
								>
									{n.sub}
								</text>
							</g>
						);
					})}
				</svg>
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  8. LOSS CHART (Inked Trajectory Curve + Threshold Line)                   */
/* -------------------------------------------------------------------------- */
const SceneLossChart: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const opacity = useSceneFade(scene.duration, isFirst);
	const points = scene.points || [];
	const boil = Math.floor(frame / 3) % 3;

	const minY = points.length ? Math.min(...points.map((p) => p.y)) - 1.5 : 0;
	const maxY = points.length ? Math.max(...points.map((p) => p.y)) + 1.5 : 30;
	const spanY = Math.max(1, maxY - minY);

	const chartW = 1160;
	const chartH = 560;
	const leftPad = 110;
	const rightPad = 70;
	const topPad = 55;
	const bottomPad = 95;
	const plotW = chartW - leftPad - rightPad;
	const plotH = chartH - topPad - bottomPad;
	const innerPad = 56;

	const coords: [number, number][] = points.map((p, i) => [
		leftPad + innerPad + (points.length <= 1 ? (plotW - innerPad * 2) / 2 : (i / (points.length - 1)) * (plotW - innerPad * 2)),
		topPad + plotH - ((p.y - minY) / spanY) * plotH,
	]);

	const curveDraw = interpolate(frame, [16, Math.min(110, scene.duration - 40)], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const xAxis = React.useMemo(
		() => generator.line(leftPad, topPad + plotH, chartW - rightPad, topPad + plotH, {seed: 801, stroke: PALETTE.ink, strokeWidth: 2.2}),
		[],
	);
	const yAxis = React.useMemo(
		() => generator.line(leftPad, topPad, leftPad, topPad + plotH, {seed: 802, stroke: PALETTE.ink, strokeWidth: 2.2}),
		[],
	);
	const trendLine = React.useMemo(
		() =>
			coords.length >= 2
				? generator.curve(coords, {
						seed: 805 + boil,
						roughness: 0.9,
						stroke: PALETTE.crimson,
						strokeWidth: 4,
					})
				: null,
		[JSON.stringify(coords), boil],
	);

	const firstAlertIdx = points.findIndex((p) => p.alert);
	const alertThresholdY =
		firstAlertIdx >= 0 && coords[firstAlertIdx]
			? coords[firstAlertIdx][1] + 10
			: topPad + plotH * 0.4;

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '116px 92px 92px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
							marginBottom: 6,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 58,
						fontWeight: 700,
						lineHeight: 1.08,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
			</div>

			<div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 52}}>
				<div
					style={{
						background: PALETTE.paperCard,
						border: `1.5px solid ${PALETTE.ink}`,
						padding: 18,
						boxShadow: '0 16px 38px rgba(23,22,20,0.08)',
					}}
				>
					<svg width={chartW} height={chartH}>
						{/* Threshold danger band */}
						<rect
							x={leftPad}
							y={topPad}
							width={plotW}
							height={Math.max(0, alertThresholdY - topPad)}
							fill="rgba(184, 50, 39, 0.07)"
						/>
						<line
							x1={leftPad}
							y1={alertThresholdY}
							x2={chartW - rightPad}
							y2={alertThresholdY}
							stroke={PALETTE.crimson}
							strokeWidth={1.6}
							strokeDasharray="6 6"
						/>
						<text
							x={leftPad + 14}
							y={alertThresholdY - 10}
							style={{fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600, fill: PALETTE.crimson}}
						>
							CLINICAL RISK THRESHOLD
						</text>

						<RoughShape drawable={xAxis} />
						<RoughShape drawable={yAxis} />
						{trendLine ? <RoughShape drawable={trendLine} progress={curveDraw} /> : null}

						{points.map((p, idx) => {
							const [cx, cy] = coords[idx];
							const thresh = idx / Math.max(1, points.length - 1);
							const vis = curveDraw >= thresh * 0.9;
							return (
								<g key={idx} opacity={vis ? 1 : 0}>
									<circle
										cx={cx}
										cy={cy}
										r={p.alert ? 9 : 7}
										fill={p.alert ? PALETTE.crimson : PALETTE.paperCard}
										stroke={p.alert ? PALETTE.crimson : PALETTE.ink}
										strokeWidth={3}
									/>
									<text
										x={cx}
										y={cy - 18}
										textAnchor="middle"
										style={{
											fontFamily: FONT_MONO,
											fontSize: 16,
											fontWeight: 600,
											fill: p.alert ? PALETTE.crimson : PALETTE.ink,
										}}
									>
										{p.label || `${p.y}${scene.unit || ''}`}
									</text>
									<text
										x={cx}
										y={topPad + plotH + 34}
										textAnchor="middle"
										style={{fontFamily: FONT_MONO, fontSize: 15, fill: PALETTE.inkMuted}}
									>
										{p.x}
									</text>
								</g>
							);
						})}
					</svg>
				</div>

				<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 18}}>
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 15,
							fontWeight: 600,
							letterSpacing: 1.4,
							color: PALETTE.crimson,
						}}
					>
						PATHOLOGICAL CLIFF
					</div>
					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 98,
							fontWeight: 700,
							lineHeight: 0.96,
							color: PALETTE.crimson,
						}}
					>
						{scene.stat || '> 26 MM'}
					</div>
					<div
						style={{
							fontFamily: FONT_SERIF,
							fontSize: 28,
							lineHeight: 1.38,
							color: PALETTE.ink,
						}}
					>
						Normal adult axial length sits around 22–24 mm. Every extra millimeter sharply compounds lifelong retinal risk.
					</div>
				</div>
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  9. TIMELINE ZOOM (Horizontal Archival Chronology Track)                   */
/* -------------------------------------------------------------------------- */
const SceneTimelineZoom: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const events = scene.timelineEvents || [];

	const spineDraw = interpolate(frame, [8, 48], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const spine = React.useMemo(
		() => generator.line(60, 40, 1660, 40, {seed: 901, roughness: 1.0, stroke: PALETTE.ink, strokeWidth: 2.5}),
		[],
	);

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '120px 96px 96px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
							marginBottom: 8,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 58,
						fontWeight: 700,
						lineHeight: 1.08,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
			</div>

			<div style={{width: 1720}}>
				<svg width="1720" height="80">
					<RoughShape drawable={spine} progress={spineDraw} />
					{events.map((ev, idx) => {
						const cx = 140 + (events.length <= 1 ? 720 : (idx / (events.length - 1)) * 1440);
						const color =
							ev.severity === 'critical'
								? PALETTE.crimson
								: ev.severity === 'warn'
									? PALETTE.amber
									: PALETTE.inkMuted;
						const nodeOp = interpolate(frame, [14 + idx * 14, 28 + idx * 14], [0, 1], {
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						});
						return <circle key={idx} cx={cx} cy={40} r={11} fill={color} opacity={nodeOp} />;
					})}
				</svg>

				<div style={{display: 'flex', justifyContent: 'space-between', gap: 24, marginTop: 18}}>
					{events.map((ev, idx) => {
						const startAt = 14 + idx * 16;
						const sp = spring({frame: Math.max(0, frame - startAt), fps, config: {damping: 18}});
						const color =
							ev.severity === 'critical'
								? PALETTE.crimson
								: ev.severity === 'warn'
									? PALETTE.amber
									: PALETTE.inkMuted;

						return (
							<div
								key={idx}
								style={{
									flex: 1,
									opacity: sp,
									transform: `translateY(${interpolate(sp, [0, 1], [20, 0])}px)`,
									background: PALETTE.paperCard,
									border: `1.5px solid ${PALETTE.ink}`,
									borderTop: `6px solid ${color}`,
									padding: '24px 22px',
									boxShadow: '0 12px 28px rgba(23,22,20,0.07)',
								}}
							>
								<div
									style={{
										fontFamily: FONT_MONO,
										fontSize: 22,
										fontWeight: 600,
										color,
										marginBottom: 10,
									}}
								>
									{ev.time}
								</div>
								<div
									style={{
										fontFamily: FONT_SERIF,
										fontSize: 30,
										fontWeight: 700,
										lineHeight: 1.18,
										color: PALETTE.ink,
										marginBottom: 12,
									}}
								>
									{ev.title}
								</div>
								<div
									style={{
										fontFamily: FONT_SERIF,
										fontSize: 23,
										lineHeight: 1.4,
										color: PALETTE.inkMuted,
									}}
								>
									{ev.detail}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  10. SWISS CHEESE (Four Inked Defense Cards)                               */
/* -------------------------------------------------------------------------- */
const SceneSwissCheese: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const layers = scene.layers || [];

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '124px 96px 104px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.sage,
							marginBottom: 8,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 60,
						fontWeight: 700,
						lineHeight: 1.08,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
			</div>

			<div style={{display: 'flex', gap: 32, alignItems: 'stretch'}}>
				{layers.map((layer, idx) => {
					const sp = spring({frame: Math.max(0, frame - idx * 14), fps, config: {damping: 17}});
					const cardFrame = generator.rectangle(4, 4, 396, 422, {
						seed: 950 + idx,
						roughness: 1.15,
						stroke: PALETTE.ink,
						strokeWidth: 2,
						fill: PALETTE.paperCard,
						fillStyle: 'solid',
					});

					return (
						<div
							key={idx}
							style={{
								position: 'relative',
								flex: 1,
								height: 430,
								opacity: sp,
								transform: `translateY(${interpolate(sp, [0, 1], [28, 0])}px)`,
								padding: '32px 28px',
								boxSizing: 'border-box',
								boxShadow: '0 14px 30px rgba(23,22,20,0.08)',
								display: 'flex',
								flexDirection: 'column',
								justifyContent: 'space-between',
							}}
						>
							<svg width="404" height="430" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
								<RoughShape drawable={cardFrame} />
							</svg>
							<div style={{position: 'relative', zIndex: 2}}>
								<div
									style={{
										fontFamily: FONT_MONO,
										fontSize: 15,
										fontWeight: 600,
										letterSpacing: 1.5,
										color: PALETTE.sage,
										marginBottom: 16,
									}}
								>
									{layer.title}
								</div>
								<div
									style={{
										fontFamily: FONT_SERIF,
										fontSize: 40,
										fontWeight: 700,
										lineHeight: 1.2,
										color: PALETTE.ink,
									}}
								>
									{layer.sub}
								</div>
							</div>
							<div
								style={{
									position: 'relative',
									zIndex: 2,
									borderTop: `1px solid ${PALETTE.rule}`,
									paddingTop: 14,
									fontFamily: FONT_MONO,
									fontSize: 13.5,
									color: PALETTE.inkMuted,
								}}
							>
								LAYER 0{idx + 1} • CLINICAL INTERVENTION
							</div>
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  11. TITLE CARD / FALLBACK                                                 */
/* -------------------------------------------------------------------------- */
const SceneTitleCard: React.FC<{scene: DocuScene; isFirst: boolean}> = ({scene, isFirst}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const opacity = useSceneFade(scene.duration, isFirst);
	const sp = spring({frame, fps, config: {damping: 18}});
	const hasMedia = Boolean(scene.media || (scene.mediaList && scene.mediaList.length > 0));

	return (
		<AbsoluteFill
			style={{
				opacity,
				padding: '124px 96px 104px',
				display: 'flex',
				flexDirection: 'row',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 64,
			}}
		>
			{hasMedia ? (
				<EditorialMediaPlate
					media={scene.media}
					mediaList={scene.mediaList}
					cutFrames={scene.cutFrames}
					duration={scene.duration}
					width={840}
					height={540}
					seed={980}
				/>
			) : null}

			<div
				style={{
					flex: 1,
					transform: `translateY(${interpolate(sp, [0, 1], [24, 0])}px)`,
					display: 'flex',
					flexDirection: 'column',
					gap: 20,
				}}
			>
				{scene.eyebrow ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 16,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.crimson,
						}}
					>
						{scene.eyebrow}
					</div>
				) : null}
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 72,
						fontWeight: 700,
						lineHeight: 1.06,
						letterSpacing: -1.5,
						color: PALETTE.ink,
					}}
				>
					{scene.headline}
				</div>
				{scene.subline ? (
					<div
						style={{
							fontFamily: FONT_MONO,
							fontSize: 19,
							lineHeight: 1.5,
							color: PALETTE.inkMuted,
						}}
					>
						{scene.subline}
					</div>
				) : null}
			</div>
		</AbsoluteFill>
	);
};

/* -------------------------------------------------------------------------- */
/*  MAIN ENGINE                                                               */
/* -------------------------------------------------------------------------- */
const renderClinicalScene = (scene: DocuScene, isFirst: boolean): React.ReactNode => {
	if (scene.kind === 'kinetic_statement') {
		return <SceneKineticStatement scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'big_stat') {
		return <SceneBigStat scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'compare_bars') {
		return <SceneCompareBars scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'media_hero') {
		return <SceneMediaHero scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'web_card' || scene.kind === 'document') {
		return <SceneJournalClipping scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'expected_vs_reality') {
		return <SceneExpectedVsReality scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'flow_sim') {
		return <SceneFlowSim scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'loss_chart') {
		return <SceneLossChart scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'timeline_zoom') {
		return <SceneTimelineZoom scene={scene} isFirst={isFirst} />;
	}
	if (scene.kind === 'swiss_cheese') {
		return <SceneSwissCheese scene={scene} isFirst={isFirst} />;
	}
	return <SceneTitleCard scene={scene} isFirst={isFirst} />;
};

export const ClinicalEditorialSceneWrapper: React.FC<{
	scene: DocuScene;
	sceneIndex: number;
	totalScenes: number;
	title: string;
}> = ({scene, sceneIndex, totalScenes, title}) => {
	const localFrame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const globalFrame = (scene.from || 0) + localFrame;
	const driftX = noise2D('ce-rostrum-x', globalFrame * 0.012, 0) * 3.5;
	const driftY = noise2D('ce-rostrum-y', 0, globalFrame * 0.012) * 2.5;

	return (
		<AbsoluteFill style={{backgroundColor: PALETTE.paper, overflow: 'hidden'}}>
			<EditorialChrome
				frame={globalFrame}
				fps={fps}
				sceneIndex={sceneIndex}
				totalScenes={totalScenes}
				eyebrow={scene.eyebrow || ''}
				title={title || 'Document Investigation'}
			/>
			<AbsoluteFill style={{transform: `translate(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px)`}}>
				{renderClinicalScene(scene, sceneIndex === 0)}
			</AbsoluteFill>
			<PaperTextureOverlay frame={globalFrame} />
		</AbsoluteFill>
	);
};

export const ClinicalEditorialEngine: React.FC<DocuManifest> = ({
	title,
	audio,
	durationInFrames,
	scenes,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	const driftX = noise2D('ce-rostrum-x', frame * 0.012, 0) * 3.5;
	const driftY = noise2D('ce-rostrum-y', 0, frame * 0.012) * 2.5;

	let activeIndex = 0;
	let activeEyebrow = '';
	for (let i = 0; i < scenes.length; i++) {
		if (scenes[i].from <= frame) {
			activeIndex = i;
			if (scenes[i].eyebrow) activeEyebrow = scenes[i].eyebrow || '';
		}
	}

	const musicRuns: {from: number; duration: number; mood: string}[] = [];
	for (const s of scenes) {
		const mood = s.mood ?? 'tense';
		if (mood === 'silence') continue;
		const last = musicRuns[musicRuns.length - 1];
		if (last && last.mood === mood && last.from + last.duration >= s.from - 2) {
			last.duration = s.from + s.duration - last.from;
		} else {
			musicRuns.push({from: s.from, duration: s.duration, mood});
		}
	}

	return (
		<AbsoluteFill style={{backgroundColor: PALETTE.paper, overflow: 'hidden'}}>
			{audio ? <Audio src={staticFile(audio)} /> : null}

			{musicRuns.map((run, i) => (
				<Sequence key={`m${i}`} from={run.from} durationInFrames={Math.max(1, run.duration)}>
					<Audio src={staticFile(`music/${run.mood}.mp3`)} loop volume={0.14} />
				</Sequence>
			))}

			<EditorialChrome
				frame={frame}
				fps={fps}
				sceneIndex={activeIndex}
				totalScenes={scenes.length}
				eyebrow={activeEyebrow}
				title={title || 'Document Investigation'}
			/>

			<AbsoluteFill style={{transform: `translate(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px)`}}>
				{scenes.map((scene, i) => (
					<Sequence
						key={`ce-s${i}`}
						from={scene.from}
						durationInFrames={Math.min(
							durationInFrames - scene.from,
							scene.duration + (i < scenes.length - 1 ? FADE_FRAMES : 0),
						)}
					>
						{scene.sfx ? (
							<Sequence from={0} layout="none">
								<Audio src={staticFile(`sfx/${scene.sfx}.wav`)} volume={0.18} />
							</Sequence>
						) : null}
						{renderClinicalScene(scene, i === 0)}
					</Sequence>
				))}
			</AbsoluteFill>

			<PaperTextureOverlay frame={frame} />
		</AbsoluteFill>
	);
};
