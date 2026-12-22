import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import type {DocuScene} from './DocuEngine';

type Device = 'player' | 'camera' | 'earbuds' | 'fridge';
type MotionStoryItem = {device?: Device; paths?: string[]; label: string; detail?: string; value?: string};
export type MotionStorySpec = {layout: 'technical_title' | 'evidence_board'; items: MotionStoryItem[]};

const SANS = "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const MONO = "'JetBrains Mono', 'Cascadia Code', 'Consolas', monospace";
const WIDTH = 1920;
const HEIGHT = 1080;
const PALETTES = {
	technical_title: {ground: '#f4eddb', ink: '#182536', muted: '#475464', accent: '#224eb1', line: '#bab7aa', grid: '#27467017', panel: '#fffaf0', fill: '#e4e8e9', glass: '#c5d8e7'},
	evidence_board: {ground: '#10181e', ink: '#f1f3e9', muted: '#bbc8c7', accent: '#a8ead8', line: '#3c555a', grid: '#a8ead819', panel: '#17252c', fill: '#263941', glass: '#1a2b31'},
};
type Palette = (typeof PALETTES)[keyof typeof PALETTES];

const DEVICE_NAMES: Record<Device, string> = {player: 'Music player', camera: 'Camera', earbuds: 'Wired earbuds', fridge: 'Refrigerator'};
const copy = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const ramp = (time: number, start: number, span: number) => clamp((time - start) / span, 0, 1);
const ease = (t: number) => 1 - (1 - t) ** 3;

const getReveals = (count: number, cuts: DocuScene['cutFrames'], duration: number, fps: number) => {
	if (count <= 1) return [0];
	const hold = Math.max(1, Math.min(Math.round(fps * 0.8), Math.floor(duration * 0.23)));
	const last = Math.max(0, duration - hold);
	const gap = Math.min(Math.round(fps * 0.32), Math.floor(last / (count - 1)));
	const anchors = new Map<number, number>([[0, 0]]);
	let nextIndex = count - 1;
	let nextFrame = last;
	// Reserve time for missing slots while keeping later narration cues in place.
	for (let i = count - 1; i > 0; i--) {
		const cue = cuts?.[i - 1];
		if (typeof cue !== 'number' || !Number.isFinite(cue) || cue < 0) continue;
		const frame = clamp(Math.round(cue), i * gap, nextFrame - (nextIndex - i) * gap);
		anchors.set(i, frame);
		nextFrame = frame;
		nextIndex = i;
	}
	// Interpolate unmatched slots between their surrounding cues or the scene end.
	anchors.set(count, Math.min(duration, last + gap));
	const frames = [0];
	for (let i = 1; i < count; i++) {
		let next = i;
		while (!anchors.has(next)) next++;
		const frame = frames[i - 1] + ((anchors.get(next) ?? last) - frames[i - 1]) / (next - i + 1);
		frames.push(Math.round(frame));
	}
	return frames;
};

const Draw: React.FC<{paths: string[]; time: number; start?: number; span?: number; color: string; fill?: string; weight?: number}> = ({
	paths, time, start = 0, span = 0.37, color, fill = 'none', weight = 3,
}) => (
	<g stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">
		{paths.map((d, index) => {
			const stagger = Math.min(0.044, 0.48 / Math.max(1, paths.length - 1));
			const progress = ramp(time, start + index * stagger, span);
			return progress > 0 ? (
				<g key={index}>
					{fill !== 'none' ? <path d={d} stroke="none" fill={fill} opacity={ramp(progress, 0.42, 0.58)} /> : null}
					<path d={d} pathLength={1} fill="none" strokeDasharray={progress < 1 ? 1 : undefined} strokeDashoffset={1 - progress} />
				</g>
			) : null;
		})}
	</g>
);

const ring = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

const Diagram: React.FC<{item: MotionStoryItem; time: number; active: boolean; colors: Palette}> = ({item, time, active, colors}) => {
	const {ink, muted, accent, fill, glass} = colors;
	const settle = 1 - ease(ramp(time, 0, 0.6));
	const operation = ease(ramp(time, 0.48, 0.76));
	const pulse = ease(operation) * (active ? 0.74 + 0.26 * Math.sin(time * 4) : 0.45);
	let deviceArt: React.ReactNode;
	switch (item.device) {
		case 'player':
			deviceArt = <>
				<Draw time={time} color={muted} fill={glass} paths={['M95 36 L109 26 H210 Q231 26 231 48 V208 Q231 225 215 230 L201 239 Z']} />
				<Draw time={time} color={ink} fill={fill} paths={['M103 33 H199 Q218 33 218 52 V220 Q218 239 199 239 H103 Q84 239 84 220 V52 Q84 33 103 33 Z']} />
				<Draw time={time} start={0.14} color={ink} fill={glass} paths={['M101 54 H201 V114 H101 Z', ring(151, 175, 42)]} />
				<Draw time={time} start={0.26} color={accent} weight={2} paths={[
					'M112 71 H140 V93 H112 Z', 'M122 77 L132 82 L122 88 Z', 'M151 71 H189', 'M151 81 H179', 'M112 103 H188',
					ring(151, 175, 17), 'M146 145 H156', 'M146 205 H156', 'M121 171 V179', 'M181 171 V179', 'M140 246 H162',
				]} />
				<circle cx={113 + operation * 74} cy="103" r="3.6" fill={accent} opacity={pulse} />
			</>;
			break;
		case 'camera': {
			const lens = -22 * (1 - ease(ramp(time, 0.32, 0.85)));
			deviceArt = <>
				<Draw time={time} color={muted} fill={glass} paths={['M43 72 L57 59 H103 L116 43 H175 L190 59 H263 L277 73 V191 L263 208 H43 Z']} />
				<Draw time={time} color={ink} fill={fill} paths={['M52 72 H250 Q265 72 265 89 V195 Q265 209 250 209 H52 Q36 209 36 194 V88 Q36 72 52 72 Z']} />
				<Draw time={time} start={0.16} color={muted} weight={2} paths={['M37 112 H264', 'M58 59 V52 H88 V59', 'M213 59 V52 H238 V59', 'M58 129 V184', 'M66 129 V184']} />
				<Draw time={time} start={0.2} color={accent} weight={2} paths={['M53 86 H83 V101 H53 Z', 'M220 87 H247 V100 H220 Z']} />
				<g transform={`translate(${lens} ${lens * -0.35})`}>
					<Draw time={time} start={0.1} color={ink} fill={glass} paths={[ring(151, 145, 56), ring(151, 145, 46)]} />
					<Draw time={time} start={0.22} color={accent} weight={2.3} paths={[ring(151, 145, 36), ring(151, 145, 22), 'M125 120 L136 122 L155 147', 'M155 111 L165 127 L155 147', 'M182 134 L164 151 L142 161', 'M168 173 L148 167 L142 161', 'M122 164 L130 143 L154 136']} />
					<path d="M129 133 Q134 124 142 121" fill="none" stroke={accent} strokeWidth="3" opacity={pulse} />
				</g>
			</>;
			break;
		}
		case 'earbuds':
			deviceArt = <>
				<Draw time={time} start={0.2} span={0.68} color={accent} paths={['M88 98 C86 138 151 140 153 175', 'M215 98 C222 139 154 140 153 175 C148 207 117 215 99 203 C78 189 114 183 132 204 S169 238 198 230 L225 230']} />
				{[0, 1].map((side) => (
					<g key={side} transform={`translate(${side ? 300 : 0} 0) scale(${side ? -1 : 1} 1) rotate(${16 * settle} 88 98)`}>
						<Draw time={time} color={ink} fill={fill} paths={['M82 99 L75 80 C58 77 48 67 48 53 C48 36 62 28 80 32 C99 34 110 49 108 62 L100 98 Z', 'M49 46 C41 42 35 48 35 56 C35 65 41 70 50 66 Z']} />
						<Draw time={time} start={0.15} color={muted} weight={2} paths={['M80 42 Q92 45 97 55', 'M76 69 Q88 74 104 66', 'M80 88 H100', 'M84 92 H98']} />
					</g>
				))}
				<Draw time={time} start={0.27} color={ink} fill={glass} paths={['M226 222 H246 V238 H226 Z', 'M246 226 H268 L273 230 L268 234 H246 Z', 'M253 226 V234', 'M260 226 V234']} />
				<circle cx={153} cy={175} r={4 + 2 * pulse} fill={accent} opacity={pulse} />
			</>;
			break;
		case 'fridge':
			deviceArt = <>
				<Draw time={time} color={muted} fill={glass} paths={['M94 29 L116 14 H202 L222 28 V226 L203 243 H94 Z']} />
				<Draw time={time} color={ink} fill={glass} paths={['M98 29 H200 Q207 29 207 37 V235 Q207 243 200 243 H98 Q91 243 91 235 V37 Q91 29 98 29 Z', 'M99 244 V251 H114 V244', 'M186 244 V251 H201 V244']} />
				<Draw time={time} start={0.12} color={accent} weight={2} paths={['M105 79 H194', 'M105 114 H194', 'M105 172 H194', 'M105 206 H194']} />
				<g transform={`translate(207 0) scale(${1 - Math.sin(operation * Math.PI) * 0.26} 1) translate(-207 0)`}>
					<Draw time={time} start={0.12} color={ink} fill={fill} paths={['M98 29 H199 Q207 29 207 38 V140 H91 V38 Q91 29 98 29 Z', 'M91 146 H207 V233 Q207 242 198 242 H100 Q91 242 91 233 Z']} />
					<Draw time={time} start={0.27} color={accent} weight={2.3} paths={['M112 71 V117', 'M112 158 V186', 'M151 47 H189 V83 H151 Z', 'M158 56 H181', 'M158 63 H175', 'M158 72 H168', 'M116 228 H181']} />
					<path d="M159 56 H181" fill="none" stroke={accent} strokeWidth="3.5" opacity={pulse} />
				</g>
			</>;
			break;
	}
	return (
		<svg viewBox="0 0 308 264" width="100%" height="100%" aria-hidden="true">
			<g fill="none" stroke={colors.line} strokeWidth="1.1" opacity={ramp(time, 0, 0.35)}>
				<path d="M24 30 V18 H43 M265 18 H284 V30 M24 234 V246 H43 M265 246 H284 V234" />
				<path d="M21 132 H287 M154 10 V255" strokeDasharray="3 7" />
				<path d="M36 253 H271 M36 249 V257 M271 249 V257 M154 249 V257" />
			</g>
			<g transform={`translate(154 132) rotate(${-8 * settle}) scale(${1 - 0.09 * settle}) translate(-154 -132)`}>
				{item.paths?.length ? <Draw paths={item.paths} time={time} color={ink} /> : deviceArt}
			</g>
		</svg>
	);
};

const clampLines = (lines: number): React.CSSProperties => ({
	display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden', overflowWrap: 'anywhere',
});

const getItemTime = (frame: number, start: number, end: number, fps: number) => {
	const lastFrame = end - start - 1;
	return lastFrame > 0 ? 0.22 + (frame - start) / Math.min(fps, lastFrame / 1.04) : 1.26;
};

type ItemsProps = {
	items: MotionStoryItem[]; reveals: number[]; active: number;
	frame: number; duration: number; fps: number; colors: Palette;
};

const TechnicalFigures: React.FC<ItemsProps> = ({items, reveals, active, frame, duration, fps, colors}) => (
	<div style={{display: 'flex', flex: 1, minHeight: 0, gap: 16, marginTop: 24, borderTop: `1px solid ${colors.line}`}}>
		{items.slice(0, active + 1).map((item, index) => {
			const time = getItemTime(frame, reveals[index], duration, fps);
			const arrival = index === 0 ? 1 : ease(ramp(time, 0.17, 0.35));
			return (
				<figure key={index} style={{
					flex: `${arrival} 1 0px`, minWidth: 0, margin: 0, display: 'flex', flexDirection: 'column',
					alignItems: 'center', opacity: arrival,
				}}>
					<div style={{flex: 1, minHeight: 0, width: '100%', maxWidth: 760}}>
						<Diagram item={item} time={time} active={index === active} colors={colors} />
					</div>
					<figcaption style={{width: '100%', maxWidth: 620, boxSizing: 'border-box', borderTop: `2px solid ${index === active ? colors.accent : colors.line}`, padding: '12px 10px 0'}}>
						<div style={{...clampLines(2), fontSize: 36, fontWeight: 730, lineHeight: 1.12}}>{item.label}</div>
						{item.value ? <div style={{...clampLines(1), marginTop: 6, fontFamily: MONO, fontSize: 25, color: colors.accent}}>{item.value}</div> : null}
						{item.detail ? <div style={{...clampLines(2), marginTop: 6, fontSize: 25, lineHeight: 1.2, color: colors.muted}}>{item.detail}</div> : null}
					</figcaption>
				</figure>
			);
		})}
	</div>
);

const EvidenceBoard: React.FC<ItemsProps> = ({items, reveals, active, frame, duration, fps, colors}) => {
	const item = items[active];
	const time = getItemTime(frame, reveals[active], reveals[active + 1] ?? duration, fps);
	const artIn = ease(ramp(time, 0.19, 0.44));
	const copyIn = ease(ramp(time, 0.16, 0.44));
	const wipe = `${(1 - artIn) * (active === 0 ? 12 : 34)}%`;
	const fromRight = active % 2 === 1;
	return (
		<>
			<div style={{flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1.18fr) minmax(0, 1fr)', alignItems: 'stretch', gap: 62, margin: '16px 0 18px'}}>
				<div style={{
					minHeight: 0, backgroundColor: colors.panel, borderLeft: `2px solid ${colors.line}`, position: 'relative', overflow: 'hidden',
					backgroundImage: `linear-gradient(${colors.grid} 1px, transparent 1px), linear-gradient(90deg, ${colors.grid} 1px, transparent 1px)`,
					backgroundSize: '42px 42px', backgroundPosition: 'center',
				}}>
					<div style={{
						position: 'absolute', inset: '0 14px',
						clipPath: fromRight ? `inset(0 0 0 ${wipe})` : `inset(0 ${wipe} 0 0)`,
						transform: `translateX(${(1 - artIn) * (fromRight ? 42 : -42)}px)`,
					}}>
						<Diagram item={item} time={time} active colors={colors} />
					</div>
				</div>
				<div style={{minWidth: 0, alignSelf: 'center', transform: `translateY(${(1 - copyIn) * 28}px)`, opacity: 0.3 + 0.7 * copyIn}}>
					{item.value ? (
						<div style={{...clampLines(2), color: colors.accent, fontSize: clamp(870 / item.value.length, 50, 122), fontWeight: 780, lineHeight: 1.03, letterSpacing: '-0.045em'}}>
							{item.value}
						</div>
					) : null}
					<div style={{...clampLines(2), fontSize: item.value ? 42 : 76, lineHeight: 1.18, paddingBottom: 4, fontWeight: 720, marginTop: item.value ? 22 : 0}}>{item.label}</div>
					{item.detail ? <div style={{...clampLines(3), marginTop: 18, color: colors.muted, fontSize: 34, lineHeight: 1.22}}>{item.detail}</div> : null}
				</div>
			</div>
			{items.length > 1 ? (
				<ol style={{listStyle: 'none', display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gap: 16, padding: 0, margin: 0}}>
					{items.map(({label}, index) => (
						<li key={index} aria-current={index === active ? 'step' : undefined} style={{
							minWidth: 0, padding: '14px 16px', borderTop: `3px solid ${index === active ? colors.accent : colors.line}`,
							background: index === active ? colors.panel : undefined, color: index === active ? colors.accent : colors.muted,
						}}>
							<div style={{...clampLines(1), fontSize: 26, fontWeight: index === active ? 730 : 500, lineHeight: 1.24, paddingBottom: 2}}>{label}</div>
						</li>
					))}
				</ol>
			) : null}
		</>
	);
};

export const MotionStory: React.FC<{scene: Pick<DocuScene, 'duration' | 'cutFrames' | 'headline' | 'subline' | 'motionStory'>}> = ({scene}) => {
	const frame = useCurrentFrame();
	const {fps, width, height} = useVideoConfig();
	const layout = scene.motionStory?.layout === 'evidence_board' ? 'evidence_board' : 'technical_title';
	const board = layout === 'evidence_board';
	const colors = PALETTES[layout];
	const source = scene.motionStory?.items;
	const items = (Array.isArray(source) ? source : []).filter((item) => item && typeof item === 'object').slice(0, 4).map((item): MotionStoryItem => {
		const paths = Array.isArray(item.paths) ? item.paths.map(copy).filter(Boolean) : [];
		const device = item.device && Object.prototype.hasOwnProperty.call(DEVICE_NAMES, item.device) ? item.device : undefined;
		return {
			device: device ?? (paths.length ? undefined : 'player'), paths,
			label: copy(item.label) || (device ? DEVICE_NAMES[device] : paths.length ? 'Diagram' : DEVICE_NAMES.player),
			detail: copy(item.detail), value: copy(item.value),
		};
	});
	const duration = Math.max(1, scene.duration);
	const reveals = getReveals(items.length, scene.cutFrames, duration, fps);
	const localFrame = Math.min(frame, duration - 1);
	const titleTime = duration <= 1 ? 1 : localFrame / Math.min(fps, (duration - 1) / 0.8);
	const active = reveals.reduce((current, start, i) => localFrame >= start ? i : current, 0);
	const headline = copy(scene.headline) || items[0]?.label || 'Device overview';
	const subline = copy(scene.subline);
	const titleIn = ease(ramp(titleTime, -0.16, 0.54));
	const subtitleIn = ease(ramp(titleTime, 0.07, 0.55));
	const scale = Math.min(width / WIDTH, height / HEIGHT);
	const grid = `linear-gradient(to right, ${colors.grid} 1px, transparent 1px), linear-gradient(to bottom, ${colors.grid} 1px, transparent 1px)`;
	const figureProps = {items, reveals, active, frame: localFrame, duration, fps, colors};
	return (
		<AbsoluteFill style={{background: colors.ground, color: colors.ink, fontFamily: SANS, overflow: 'hidden'}}>
			<div style={{position: 'absolute', width: WIDTH, height: HEIGHT, left: (width - WIDTH) / 2, top: (height - HEIGHT) / 2, transform: `scale(${scale})`}}>
				{layout === 'technical_title' ? (
					<AbsoluteFill style={{backgroundImage: grid, backgroundSize: '48px 48px', backgroundPosition: 'center', opacity: 0.6}}>
						<div style={{position: 'absolute', inset: '58px 66px', border: `1px solid ${colors.line}`}} />
					</AbsoluteFill>
				) : null}
				<div style={{
					position: 'absolute', inset: board ? '66px 96px 76px' : '82px 108px 91px', display: 'flex', flexDirection: 'column',
					justifyContent: items.length ? 'flex-start' : 'center',
				}}>
					<header style={{flexShrink: 0}}>
						<div style={{width: `${titleIn * 100}%`, height: 2, background: colors.accent, marginBottom: board ? 15 : 20}} />
						<div style={{...clampLines(2), fontWeight: 760, fontSize: board ? clamp(4100 / headline.length, 44, 66) : clamp(7550 / headline.length, 56, 110), letterSpacing: '-0.042em', lineHeight: 1.04, opacity: 0.65 + 0.35 * titleIn}}>{headline}</div>
						{subline ? <div style={{...clampLines(2), maxWidth: 1470, marginTop: 10, fontSize: board ? 26 : 36, lineHeight: 1.17, color: colors.muted, opacity: subtitleIn}}>{subline}</div> : null}
					</header>
					{items.length > 0 && (board ? <EvidenceBoard {...figureProps} /> : <TechnicalFigures {...figureProps} />)}
				</div>
			</div>
		</AbsoluteFill>
	);
};
