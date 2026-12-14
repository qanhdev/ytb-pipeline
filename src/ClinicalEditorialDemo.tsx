import React from 'react';
import {
	AbsoluteFill,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import rough from 'roughjs';
import type {Drawable, Options} from 'roughjs/bin/core';
import {evolvePath} from '@remotion/paths';
import {noise2D} from '@remotion/noise';
import {loadFont as loadNewsreader} from '@remotion/google-fonts/Newsreader';
import {loadFont as loadIBMPlexMono} from '@remotion/google-fonts/IBMPlexMono';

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
	rule: '#CFC6B4',
};

const generator = rough.generator();

type RoughShapeProps = {
	drawable: Drawable;
	progress?: number;
	strokeWidthOverride?: number;
	strokeDasharray?: string;
	opacity?: number;
};

const isSingleSubpath = (d: string): boolean => !d.slice(1).includes('M');

const RoughShape: React.FC<RoughShapeProps> = ({
	drawable,
	progress = 1,
	strokeWidthOverride,
	strokeDasharray,
	opacity = 1,
}) => {
	const paths = generator.toPaths(drawable);
	const clampedProgress = Math.max(0, Math.min(1, progress));
	if (clampedProgress <= 0) return null;

	return (
		<g opacity={opacity}>
			{paths.map((p, idx) => {
				if (!p.d) return null;
				const strokeWidth = strokeWidthOverride ?? p.strokeWidth ?? 1.8;
				const isFill = p.fill && p.fill !== 'none';

				if (clampedProgress < 1 && !isFill && isSingleSubpath(p.d) && !strokeDasharray) {
					const evolved = evolvePath(clampedProgress, p.d);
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
						opacity={clampedProgress < 1 ? clampedProgress : 1}
					/>
				);
			})}
		</g>
	);
};

const PaperTextureOverlay: React.FC<{frame: number}> = ({frame}) => {
	// 12fps subtle grain flicker (30fps / 2.5 -> step every 3 frames)
	const flickerSeed = 10 + (Math.floor(frame / 3) % 12);

	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{/* Subtle warm archival vignette */}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background:
						'radial-gradient(ellipse at 50% 45%, rgba(244,239,230,0) 58%, rgba(196,184,162,0.34) 100%)',
				}}
			/>

			{/* Static fine paper fiber grain */}
			<svg
				width="1280"
				height="720"
				style={{position: 'absolute', inset: 0, opacity: 0.22, mixBlendMode: 'multiply'}}
			>
				<filter id="archival-paper-grain">
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.72"
						numOctaves={3}
						seed={4}
						stitchTiles="stitch"
					/>
					<feColorMatrix type="saturate" values="0" />
					<feComponentTransfer>
						<feFuncA type="linear" slope="0.24" />
					</feComponentTransfer>
				</filter>
				<rect width="1280" height="720" filter="url(#archival-paper-grain)" />
			</svg>

			{/* 12fps optical film grain */}
			<svg
				width="1280"
				height="720"
				style={{position: 'absolute', inset: 0, opacity: 0.045, mixBlendMode: 'multiply'}}
			>
				<filter id="rostrum-film-flicker">
					<feTurbulence
						type="turbulence"
						baseFrequency="0.9"
						numOctaves={2}
						seed={flickerSeed}
					/>
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="1280" height="720" filter="url(#rostrum-film-flicker)" />
			</svg>
		</AbsoluteFill>
	);
};

const EditorialChrome: React.FC<{
	frame: number;
	fps: number;
	figureLabel: string;
	sectionLabel: string;
}> = ({frame, fps, figureLabel, sectionLabel}) => {
	const totalSec = frame / fps;
	const secs = Math.floor(totalSec).toString().padStart(2, '0');
	const framesRem = (frame % fps).toString().padStart(2, '0');

	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				pointerEvents: 'none',
				zIndex: 20,
			}}
		>
			{/* Top editorial hairline */}
			<div
				style={{
					position: 'absolute',
					top: 32,
					left: 56,
					right: 56,
					borderBottom: `1px solid ${PALETTE.ink}`,
					paddingBottom: 8,
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					fontFamily: FONT_MONO,
					fontSize: 12,
					fontWeight: 600,
					letterSpacing: 1.4,
					color: PALETTE.ink,
				}}
			>
				<span>{figureLabel}</span>
				<span style={{color: PALETTE.crimson}}>{sectionLabel}</span>
				<span style={{color: PALETTE.inkMuted}}>REC 00:00:{secs}:{framesRem}</span>
			</div>

			{/* Bottom editorial hairline */}
			<div
				style={{
					position: 'absolute',
					bottom: 28,
					left: 56,
					right: 56,
					borderTop: `1px solid ${PALETTE.rule}`,
					paddingTop: 8,
					display: 'flex',
					justifyContent: 'space-between',
					fontFamily: FONT_MONO,
					fontSize: 11,
					letterSpacing: 1.1,
					color: PALETTE.inkMuted,
				}}
			>
				<span>SOURCE: HOLDEN ET AL. (OPHTHALMOLOGY, 2016) • PUBLIC HEALTH ARCHIVE</span>
				<span>CLINICAL EDITORIAL PREVIEW</span>
			</div>
		</div>
	);
};

/* -------------------------------------------------------------------------- */
/*  BEAT 1 (0–125): Archival Journal Excerpt & Highlighter                    */
/* -------------------------------------------------------------------------- */
const Beat1JournalExcerpt: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
	const boilStep = Math.floor(frame / 3) % 3;

	const cardEnter = spring({frame, fps, config: {damping: 18, mass: 0.9}});
	const cardY = interpolate(cardEnter, [0, 1], [34, 0]);
	const cardOpacity = interpolate(frame, [0, 14], [0, 1], {extrapolateRight: 'clamp'});

	const highlight1 = interpolate(frame, [20, 42], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const highlight2 = interpolate(frame, [36, 54], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const circleDraw = interpolate(frame, [50, 74], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const statEnter = spring({
		frame: Math.max(0, frame - 28),
		fps,
		config: {damping: 16, mass: 0.85},
	});
	const statX = interpolate(statEnter, [0, 1], [28, 0]);
	const statOpacity = interpolate(frame, [28, 42], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const cardFrame = React.useMemo(
		() =>
			generator.rectangle(4, 4, 712, 462, {
				seed: 101 + boilStep,
				roughness: 1.15,
				bowing: 1.1,
				stroke: PALETTE.ink,
				strokeWidth: 1.6,
			}),
		[boilStep],
	);

	const circleBy2050 = React.useMemo(
		() =>
			generator.ellipse(78, 23, 142, 52, {
				seed: 204 + boilStep,
				roughness: 1.4,
				bowing: 1.5,
				stroke: PALETTE.crimson,
				strokeWidth: 2.6,
			}),
		[boilStep],
	);

	const calloutDivider = React.useMemo(
		() =>
			generator.line(0, 8, 320, 8, {
				seed: 309,
				roughness: 1.1,
				stroke: PALETTE.ink,
				strokeWidth: 1.6,
			}),
		[],
	);

	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				padding: '88px 64px 72px',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 44,
			}}
		>
			{/* Left: Journal clipping card */}
			<div
				style={{
					position: 'relative',
					width: 720,
					height: 470,
					background: PALETTE.paperCard,
					boxShadow: '0 14px 36px rgba(23, 22, 20, 0.08)',
					padding: '36px 42px',
					boxSizing: 'border-box',
					opacity: cardOpacity,
					transform: `translateY(${cardY}px) rotate(-0.35deg)`,
				}}
			>
				<svg
					width="720"
					height="470"
					style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
				>
					<RoughShape drawable={cardFrame} />
				</svg>

				{/* Masthead */}
				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
						borderBottom: `1.5px solid ${PALETTE.ink}`,
						paddingBottom: 10,
						marginBottom: 14,
					}}
				>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 600,
							letterSpacing: 1.6,
							color: PALETTE.ink,
						}}
					>
						OPHTHALMOLOGY • VOL. 123 • MAY 2016
					</span>
					<span
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11,
							padding: '3px 8px',
							background: PALETTE.paperWarm,
							border: `1px solid ${PALETTE.rule}`,
							color: PALETTE.inkMuted,
						}}
					>
						PEER-REVIEWED ARCHIVE
					</span>
				</div>

				{/* Paper Citation */}
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 12.5,
						color: PALETTE.inkMuted,
						marginBottom: 24,
						lineHeight: 1.5,
					}}
				>
					Holden BA et al. — Global Prevalence of Myopia and High Myopia &amp; Temporal Trends (2000–2050)
				</div>

				{/* Excerpt Quote with Highlighter & Ink Circle */}
				<div
					style={{
						position: 'relative',
						fontFamily: FONT_SERIF,
						fontSize: 33,
						lineHeight: 1.46,
						color: PALETTE.ink,
						letterSpacing: -0.3,
					}}
				>
					<span>“</span>
					<span style={{position: 'relative', display: 'inline-block', padding: '0 4px'}}>
						By 2050,
						<svg
							width="170"
							height="54"
							viewBox="0 0 170 54"
							style={{
								position: 'absolute',
								left: -14,
								top: -3,
								pointerEvents: 'none',
								overflow: 'visible',
							}}
						>
							<RoughShape drawable={circleBy2050} progress={circleDraw} />
						</svg>
					</span>{' '}
					nearly{' '}
					<span style={{position: 'relative', display: 'inline-block', padding: '0 6px'}}>
						<span
							style={{
								position: 'absolute',
								left: -2,
								right: -2,
								top: 6,
								bottom: 4,
								background: PALETTE.ochre,
								mixBlendMode: 'multiply',
								transformOrigin: 'left center',
								transform: `scaleX(${highlight1}) rotate(-0.4deg)`,
								borderRadius: 2,
							}}
						/>
						<span style={{position: 'relative', fontWeight: 700}}>
							49.8% of humanity (~4.76 billion
						</span>
					</span>{' '}
					<span style={{position: 'relative', display: 'inline-block', padding: '0 6px'}}>
						<span
							style={{
								position: 'absolute',
								left: -2,
								right: -2,
								top: 6,
								bottom: 4,
								background: PALETTE.ochre,
								mixBlendMode: 'multiply',
								transformOrigin: 'left center',
								transform: `scaleX(${highlight2}) rotate(0.3deg)`,
								borderRadius: 2,
							}}
						/>
						<span style={{position: 'relative', fontWeight: 700}}>people)</span>
					</span>{' '}
					will develop myopia, with almost 1 billion facing vision-threatening high myopia.”
				</div>

				{/* Micro margin footnote */}
				<div
					style={{
						position: 'absolute',
						bottom: 24,
						left: 42,
						right: 42,
						display: 'flex',
						justifyContent: 'space-between',
						fontFamily: FONT_MONO,
						fontSize: 11.5,
						color: PALETTE.inkMuted,
					}}
				>
					<span>META-ANALYSIS: 145 STUDIES • 2.1M PARTICIPANTS</span>
					<span style={{color: PALETTE.crimson, fontWeight: 600}}>CASE FILE #01</span>
				</div>
			</div>

			{/* Right: Editorial Key Figure Margin Callout */}
			<div
				style={{
					width: 390,
					opacity: statOpacity,
					transform: `translateX(${statX}px)`,
					display: 'flex',
					flexDirection: 'column',
					gap: 14,
				}}
			>
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 12.5,
						fontWeight: 600,
						letterSpacing: 1.5,
						color: PALETTE.crimson,
					}}
				>
					PROJECTED GLOBAL BURDEN
				</div>

				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 88,
						fontWeight: 700,
						lineHeight: 0.95,
						letterSpacing: -2.2,
						color: PALETTE.ink,
					}}
				>
					4.76B
				</div>

				<div
					style={{
						fontFamily: FONT_SERIF,
						fontStyle: 'italic',
						fontSize: 24,
						lineHeight: 1.3,
						color: PALETTE.ink,
					}}
				>
					Half the planet nearsighted within one lifetime.
				</div>

				<svg width="330" height="16">
					<RoughShape drawable={calloutDivider} />
				</svg>

				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 13,
						lineHeight: 1.65,
						color: PALETTE.inkMuted,
					}}
				>
					• <strong style={{color: PALETTE.ink}}>938 MILLION</strong> projected with high myopia
					(≤ −6.00 diopters)
					<br />• Not driven by slow genetic drift —{' '}
					<strong style={{color: PALETTE.crimson}}>human DNA cannot mutate this fast.</strong>
				</div>
			</div>
		</div>
	);
};

/* -------------------------------------------------------------------------- */
/*  BEAT 2 (125–245): Editorial Epidemiology Chart (1970s vs East Asia)       */
/* -------------------------------------------------------------------------- */
const Beat2EpidemiologyChart: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
	const local = Math.max(0, frame - 125);
	const boilStep = Math.floor(frame / 3) % 3;

	const headerOpacity = interpolate(local, [0, 14], [0, 1], {extrapolateRight: 'clamp'});
	const bar1Grow = spring({
		frame: Math.max(0, local - 12),
		fps,
		config: {damping: 18, mass: 0.9},
	});
	const bar2Grow = spring({
		frame: Math.max(0, local - 26),
		fps,
		config: {damping: 16, mass: 1.0},
	});
	const arrowDraw = interpolate(local, [46, 72], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const noteOpacity = interpolate(local, [58, 76], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	// Chart layout in SVG coords (740 x 430)
	const originX = 90;
	const baselineY = 360;
	const chartTopY = 50;
	const chartHeight = baselineY - chartTopY; // 310px = 100%

	const bar1TargetH = Math.round(chartHeight * 0.22); // 22%
	const bar2TargetH = Math.round(chartHeight * 0.85); // 85%
	const bar1H = Math.max(2, bar1TargetH * bar1Grow);
	const bar2H = Math.max(2, bar2TargetH * bar2Grow);

	const axesOpts: Options = {seed: 401, roughness: 1.05, stroke: PALETTE.ink, strokeWidth: 1.8};
	const xAxis = React.useMemo(
		() => generator.line(originX, baselineY, 630, baselineY, axesOpts),
		[],
	);
	const yAxis = React.useMemo(
		() => generator.line(originX, chartTopY - 12, originX, baselineY, axesOpts),
		[],
	);

	const bar1Drawable = React.useMemo(
		() =>
			generator.rectangle(165, baselineY - bar1H, 130, bar1H, {
				seed: 501,
				roughness: 1.2,
				stroke: PALETTE.inkMuted,
				strokeWidth: 2,
				fill: PALETTE.inkMuted,
				fillStyle: 'hachure',
				fillWeight: 2,
				hachureAngle: -41,
				hachureGap: 8,
			}),
		[Math.round(bar1H)],
	);

	const bar2Drawable = React.useMemo(
		() =>
			generator.rectangle(395, baselineY - bar2H, 130, bar2H, {
				seed: 502 + boilStep,
				roughness: 1.25,
				stroke: PALETTE.crimson,
				strokeWidth: 2.4,
				fill: PALETTE.crimson,
				fillStyle: 'hachure',
				fillWeight: 2.4,
				hachureAngle: -41,
				hachureGap: 7,
			}),
		[Math.round(bar2H), boilStep],
	);

	const surgeArrow = React.useMemo(
		() =>
			generator.curve(
				[
					[272, baselineY - bar1TargetH - 34],
					[315, baselineY - 175],
					[382, baselineY - bar2TargetH + 14],
				],
				{
					seed: 601 + boilStep,
					roughness: 1.1,
					stroke: PALETTE.crimson,
					strokeWidth: 2.5,
				},
			),
		[boilStep],
	);

	const calloutBox = React.useMemo(
		() =>
			generator.rectangle(4, 4, 342, 186, {
				seed: 701 + boilStep,
				roughness: 1.2,
				stroke: PALETTE.ink,
				strokeWidth: 1.7,
				fill: PALETTE.paperCard,
				fillStyle: 'solid',
			}),
		[boilStep],
	);

	const ticks = [0, 25, 50, 75, 100];

	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				padding: '84px 64px 68px',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			{/* Editorial Section Header */}
			<div style={{opacity: headerOpacity}}>
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 12.5,
						fontWeight: 600,
						letterSpacing: 1.5,
						color: PALETTE.crimson,
						marginBottom: 6,
					}}
				>
					TWO-GENERATION EPIDEMIOLOGICAL SURGE
				</div>
				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 44,
						fontWeight: 700,
						lineHeight: 1.1,
						letterSpacing: -0.9,
						color: PALETTE.ink,
					}}
				>
					Nearsightedness in Urban Young Adults
				</div>
			</div>

			{/* Chart + Annotation Row */}
			<div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 28}}>
				<div style={{position: 'relative', width: 700, height: 430}}>
					<svg width="700" height="430" style={{overflow: 'visible'}}>
						{/* Horizontal guide rules */}
						{ticks.map((t) => {
							const y = baselineY - (chartHeight * t) / 100;
							return (
								<g key={t}>
									{t > 0 && (
										<line
											x1={originX}
											y1={y}
											x2={630}
											y2={y}
											stroke={PALETTE.rule}
											strokeWidth={1}
											strokeDasharray="4 5"
										/>
									)}
									<text
										x={originX - 14}
										y={y + 4}
										textAnchor="end"
										style={{
											fontFamily: FONT_MONO,
											fontSize: 12,
											fill: PALETTE.inkMuted,
										}}
									>
										{t}%
									</text>
								</g>
							);
						})}

						{/* Bars */}
						{bar1Grow > 0.02 && <RoughShape drawable={bar1Drawable} />}
						{bar2Grow > 0.02 && <RoughShape drawable={bar2Drawable} />}

						{/* Axes */}
						<RoughShape drawable={xAxis} />
						<RoughShape drawable={yAxis} />

						{/* Curved surge arrow */}
						<RoughShape drawable={surgeArrow} progress={arrowDraw} />
						{arrowDraw > 0.85 && (
							<path
								d={`M ${372} ${baselineY - bar2TargetH + 4} L ${386} ${baselineY - bar2TargetH + 15} L ${370} ${baselineY - bar2TargetH + 22}`}
								fill="none"
								stroke={PALETTE.crimson}
								strokeWidth={2.5}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						)}

						{/* Bar value labels */}
						<text
							x={230}
							y={baselineY - bar1H - 14}
							textAnchor="middle"
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 28,
								fontWeight: 700,
								fill: PALETTE.inkMuted,
								opacity: bar1Grow,
							}}
						>
							~22%
						</text>

						<text
							x={460}
							y={baselineY - bar2H - 14}
							textAnchor="middle"
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 34,
								fontWeight: 700,
								fill: PALETTE.crimson,
								opacity: bar2Grow,
							}}
						>
							80–90%
						</text>
					</svg>

					{/* X-Axis Labels */}
					<div
						style={{
							position: 'absolute',
							left: 145,
							top: 372,
							width: 170,
							textAlign: 'center',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 600, color: PALETTE.ink}}>
							1970s BASELINE
						</div>
						<div style={{fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.inkMuted}}>
							Prior Generations
						</div>
					</div>

					<div
						style={{
							position: 'absolute',
							left: 365,
							top: 372,
							width: 195,
							textAlign: 'center',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 600, color: PALETTE.crimson}}>
							EAST ASIAN CITIES
						</div>
						<div style={{fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.inkMuted}}>
							Seoul · Taipei · Singapore
						</div>
					</div>
				</div>

				{/* Right Callout Note */}
				<div
					style={{
						position: 'relative',
						width: 350,
						height: 194,
						opacity: noteOpacity,
						padding: '24px 26px',
						boxSizing: 'border-box',
						boxShadow: '0 10px 26px rgba(23,22,20,0.07)',
					}}
				>
					<svg width="350" height="194" style={{position: 'absolute', inset: 0}}>
						<RoughShape drawable={calloutBox} />
					</svg>
					<div style={{position: 'relative', zIndex: 2}}>
						<div
							style={{
								fontFamily: FONT_MONO,
								fontSize: 12,
								fontWeight: 600,
								color: PALETTE.crimson,
								letterSpacing: 1.2,
								marginBottom: 8,
							}}
						>
							4× SURGE IN 40 YEARS
						</div>
						<div
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 22,
								fontWeight: 600,
								lineHeight: 1.32,
								color: PALETTE.ink,
								marginBottom: 12,
							}}
						>
							10–20% already cross into severe high myopia.
						</div>
						<div style={{fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.inkMuted}}>
							THRESHOLD: ≤ −6.00 DIOPTERS
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};

/* -------------------------------------------------------------------------- */
/*  BEAT 3 (245–360): Vintage Anatomical Ink Diagram — Axial Elongation       */
/* -------------------------------------------------------------------------- */
const Beat3AnatomicalEye: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
	const local = Math.max(0, frame - 245);
	const boilStep = Math.floor(frame / 3) % 3;

	const plateOpacity = interpolate(local, [0, 14], [0, 1], {extrapolateRight: 'clamp'});
	const normalEyeDraw = interpolate(local, [6, 30], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const stretchProgress = spring({
		frame: Math.max(0, local - 26),
		fps,
		config: {damping: 16, mass: 1.0},
	});
	const raysDraw = interpolate(local, [40, 68], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const legendOpacity = interpolate(local, [22, 42], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	// Stretched posterior wall displacement (0 -> +58px)
	const stretchOffset = 58 * stretchProgress;

	const plateBorder = React.useMemo(
		() =>
			generator.rectangle(4, 4, 652, 492, {
				seed: 801,
				roughness: 1.1,
				stroke: PALETTE.ink,
				strokeWidth: 1.6,
				fill: PALETTE.paperCard,
				fillStyle: 'solid',
			}),
		[],
	);

	// Normal eyeball contour (22-24 mm reference circle)
	const normalEyeball = React.useMemo(
		() =>
			generator.ellipse(320, 255, 220, 210, {
				seed: 810,
				roughness: 1.15,
				stroke: PALETTE.inkMuted,
				strokeWidth: 1.8,
			}),
		[],
	);

	// Stretched eyeball posterior wall (elongates rightward along visual axis)
	const stretchedWall = React.useMemo(() => {
		const rightX = 430 + stretchOffset;
		return generator.curve(
			[
				[315, 150],
				[390 + stretchOffset * 0.45, 155],
				[rightX, 255],
				[390 + stretchOffset * 0.45, 355],
				[315, 360],
			],
			{
				seed: 820 + boilStep,
				roughness: 1.25,
				stroke: PALETTE.crimson,
				strokeWidth: 2.8,
			},
		);
	}, [Math.round(stretchOffset), boilStep]);

	// Cornea bulge & crystalline lens at front (left side)
	const cornea = React.useMemo(
		() =>
			generator.curve(
				[
					[232, 202],
					[196, 255],
					[232, 308],
				],
				{seed: 830, roughness: 0.9, stroke: PALETTE.ink, strokeWidth: 2.4},
			),
		[],
	);

	const lens = React.useMemo(
		() =>
			generator.ellipse(244, 255, 24, 72, {
				seed: 831,
				roughness: 1.0,
				stroke: PALETTE.ink,
				strokeWidth: 1.8,
				fill: PALETTE.paperWarm,
				fillStyle: 'hachure',
				hachureGap: 6,
			}),
		[],
	);

	// Incoming light rays converging in front of stretched retina (at x=420)
	const topRay = React.useMemo(
		() =>
			generator.linearPath(
				[
					[70, 225],
					[244, 225],
					[422, 255],
				],
				{seed: 840, roughness: 0.7, stroke: '#9E6D12', strokeWidth: 2},
			),
		[],
	);

	const bottomRay = React.useMemo(
		() =>
			generator.linearPath(
				[
					[70, 285],
					[244, 285],
					[422, 255],
				],
				{seed: 841, roughness: 0.7, stroke: '#9E6D12', strokeWidth: 2},
			),
		[],
	);

	// Caliper line showing > 26 mm axial length
	const caliperLine = React.useMemo(
		() =>
			generator.line(196, 405, 430 + stretchOffset, 405, {
				seed: 850 + boilStep,
				roughness: 0.9,
				stroke: PALETTE.crimson,
				strokeWidth: 2,
			}),
		[Math.round(stretchOffset), boilStep],
	);

	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				padding: '84px 56px 66px',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 40,
			}}
		>
			{/* Left: Vintage Anatomical Plate */}
			<div
				style={{
					position: 'relative',
					width: 660,
					height: 500,
					opacity: plateOpacity,
					boxShadow: '0 14px 36px rgba(23,22,20,0.08)',
				}}
			>
				<svg width="660" height="500">
					<RoughShape drawable={plateBorder} />

					{/* Plate title inside frame */}
					<text
						x={28}
						y={38}
						style={{
							fontFamily: FONT_MONO,
							fontSize: 12,
							fontWeight: 600,
							letterSpacing: 1.4,
							fill: PALETTE.inkMuted,
						}}
					>
						PLATE III — SAGITTAL CROSS-SECTION (AXIAL ELONGATION)
					</text>
					<line x1={28} y1={50} x2={632} y2={50} stroke={PALETTE.rule} strokeWidth={1} />

					{/* Optical Axis */}
					<line
						x1={60}
						y1={255}
						x2={540}
						y2={255}
						stroke={PALETTE.rule}
						strokeWidth={1.2}
						strokeDasharray="5 5"
					/>

					{/* Reference Normal Eyeball (22–24 mm) */}
					<RoughShape
						drawable={normalEyeball}
						progress={normalEyeDraw}
						strokeDasharray="6 5"
					/>

					{/* Stretched Eyeball Wall (> 26 mm) */}
					{stretchProgress > 0.05 && <RoughShape drawable={stretchedWall} />}

					{/* Cornea & Lens */}
					<RoughShape drawable={cornea} progress={normalEyeDraw} />
					<RoughShape drawable={lens} progress={normalEyeDraw} />

					{/* Light Rays */}
					<RoughShape drawable={topRay} progress={raysDraw} />
					<RoughShape drawable={bottomRay} progress={raysDraw} />

					{/* Focal point & Blur Gap */}
					{raysDraw > 0.75 && (
						<g opacity={interpolate(raysDraw, [0.75, 1], [0, 1])}>
							<circle cx={422} cy={255} r={5} fill="#9E6D12" />
							<line
								x1={422}
								y1={255}
								x2={430 + stretchOffset}
								y2={255}
								stroke={PALETTE.crimson}
								strokeWidth={3}
							/>
							<text
								x={422}
								y={114}
								textAnchor="middle"
								style={{
									fontFamily: FONT_MONO,
									fontSize: 11.5,
									fontWeight: 600,
									fill: PALETTE.crimson,
								}}
							>
								FOCUSES SHORT OF RETINA
							</text>
							<line
								x1={422}
								y1={124}
								x2={422}
								y2={244}
								stroke={PALETTE.crimson}
								strokeWidth={1.2}
								strokeDasharray="3 3"
							/>
						</g>
					)}

					{/* Caliper Dimension Line */}
					{stretchProgress > 0.2 && (
						<g opacity={stretchProgress}>
							<line
								x1={196}
								y1={360}
								x2={196}
								y2={415}
								stroke={PALETTE.inkMuted}
								strokeWidth={1}
								strokeDasharray="3 3"
							/>
							<line
								x1={430 + stretchOffset}
								y1={270}
								x2={430 + stretchOffset}
								y2={415}
								stroke={PALETTE.crimson}
								strokeWidth={1.2}
								strokeDasharray="3 3"
							/>
							<RoughShape drawable={caliperLine} />
							<path
								d={`M 206 399 L 196 405 L 206 411 M ${420 + stretchOffset} 399 L ${430 + stretchOffset} 405 L ${420 + stretchOffset} 411`}
								fill="none"
								stroke={PALETTE.crimson}
								strokeWidth={2}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
							<text
								x={320 + stretchOffset * 0.5}
								y={434}
								textAnchor="middle"
								style={{
									fontFamily: FONT_MONO,
									fontSize: 13,
									fontWeight: 600,
									fill: PALETTE.crimson,
								}}
							>
								STRETCHED AXIAL LENGTH: &gt; 26.0 MM (NORMAL: 22–24 MM)
							</text>
						</g>
					)}

					{/* Labels */}
					<text
						x={84}
						y={205}
						style={{fontFamily: FONT_MONO, fontSize: 11, fill: '#9E6D12', fontWeight: 600}}
					>
						LIGHT RAYS
					</text>
					<text
						x={515}
						y={308}
						style={{
							fontFamily: FONT_MONO,
							fontSize: 11.5,
							fill: PALETTE.crimson,
							fontWeight: 600,
						}}
					>
						RETINA
					</text>
				</svg>
			</div>

			{/* Right: Clinical Mechanism Legend */}
			<div
				style={{
					width: 460,
					opacity: legendOpacity,
					display: 'flex',
					flexDirection: 'column',
					gap: 18,
				}}
			>
				<div
					style={{
						fontFamily: FONT_MONO,
						fontSize: 12.5,
						fontWeight: 600,
						letterSpacing: 1.5,
						color: PALETTE.crimson,
					}}
				>
					THE MECHANISM
				</div>

				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 44,
						fontWeight: 700,
						lineHeight: 1.12,
						letterSpacing: -0.9,
						color: PALETTE.ink,
					}}
				>
					Your Eyeball Is Physically Stretching
				</div>

				<div
					style={{
						fontFamily: FONT_SERIF,
						fontSize: 20,
						lineHeight: 1.45,
						color: PALETTE.inkMuted,
					}}
				>
					Bright outdoor daylight triggers retinal dopamine—the biological brake that tells a growing eye when to stop elongating.
				</div>

				{/* Light Exposure Comparison Cards */}
				<div style={{display: 'flex', gap: 16, marginTop: 4}}>
					<div
						style={{
							flex: 1,
							background: PALETTE.paperWarm,
							border: `1.5px solid ${PALETTE.ink}`,
							padding: '14px 16px',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.inkMuted}}>
							INDOOR SCREEN LIGHT
						</div>
						<div
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 32,
								fontWeight: 700,
								color: PALETTE.ink,
								marginTop: 4,
							}}
						>
							~300 lux
						</div>
					</div>

					<div
						style={{
							flex: 1,
							background: PALETTE.paperCard,
							border: `2px solid ${PALETTE.crimson}`,
							padding: '14px 16px',
						}}
					>
						<div style={{fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.crimson, fontWeight: 600}}>
							DAYLIGHT BRAKE
						</div>
						<div
							style={{
								fontFamily: FONT_SERIF,
								fontSize: 32,
								fontWeight: 700,
								color: PALETTE.crimson,
								marginTop: 4,
							}}
						>
							&gt;10,000 lux
						</div>
					</div>
				</div>

				{/* Conclusion Strip */}
				<div
					style={{
						marginTop: 6,
						padding: '12px 16px',
						background: PALETTE.ink,
						color: PALETTE.paper,
						fontFamily: FONT_MONO,
						fontSize: 12,
						fontWeight: 600,
						letterSpacing: 0.9,
					}}
				>
					DOPAMINE BRAKE SILENCED → AXIAL LENGTH &gt; 26 MM
				</div>
			</div>
		</div>
	);
};

/* -------------------------------------------------------------------------- */
/*  MAIN COMPOSITION (360 frames / 12s @ 30fps)                               */
/* -------------------------------------------------------------------------- */
export const ClinicalEditorialDemo: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();

	// Subtle rostrum camera drift via @remotion/noise
	const driftX = noise2D('rostrum-x', frame * 0.014, 0) * 3.5;
	const driftY = noise2D('rostrum-y', 0, frame * 0.014) * 2.5;

	// Beat crossfade envelopes (crisp 6-frame editorial cuts)
	const beat1Opacity = interpolate(frame, [119, 125], [1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	const beat2Opacity =
		interpolate(frame, [120, 126], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) *
		interpolate(frame, [239, 245], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const beat3Opacity = interpolate(frame, [240, 246], [0, 1], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

	const figureLabel =
		frame < 123
			? 'FIG. 01 — OPHTHALMOLOGY META-ANALYSIS'
			: frame < 243
				? 'FIG. 02 — EAST ASIA SURGE'
				: 'FIG. 03 — ANATOMICAL MECHANISM';

	return (
		<AbsoluteFill style={{backgroundColor: PALETTE.paper, overflow: 'hidden'}}>
			{/* Editorial Top/Bottom Chrome */}
			<EditorialChrome
				frame={frame}
				fps={fps}
				figureLabel={figureLabel}
				sectionLabel="TECH-DISEASE • SCREEN MYOPIA"
			/>

			{/* Gently drifting optical stage */}
			<AbsoluteFill
				style={{
					transform: `translate(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px)`,
				}}
			>
				{frame <= 126 && (
					<AbsoluteFill style={{opacity: beat1Opacity}}>
						<Beat1JournalExcerpt frame={frame} fps={fps} />
					</AbsoluteFill>
				)}

				{frame >= 119 && frame <= 246 && (
					<AbsoluteFill style={{opacity: beat2Opacity}}>
						<Beat2EpidemiologyChart frame={frame} fps={fps} />
					</AbsoluteFill>
				)}

				{frame >= 239 && (
					<AbsoluteFill style={{opacity: beat3Opacity}}>
						<Beat3AnatomicalEye frame={frame} fps={fps} />
					</AbsoluteFill>
				)}
			</AbsoluteFill>

			{/* Tactile Paper & 12fps Film Grain */}
			<PaperTextureOverlay frame={frame} />
		</AbsoluteFill>
	);
};
