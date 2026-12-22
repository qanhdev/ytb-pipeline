import React from 'react';
import {Freeze, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import type {DocuScene} from './DocuEngine';

type ShotTransitionStyle = 'cross_dissolve' | 'push_left' | 'iris_open' | 'diagonal_reveal';
export type DocuTransition = 'paper_wipe' | 'dip_to_ink' | 'split_wipe' | ShotTransitionStyle;

type ShotTransition = {
	style: ShotTransitionStyle;
	cut: number;
	halfFrames: number;
};

type SceneShotTransitions = {
	entry?: ShotTransition;
	exit?: ShotTransition;
};

const isShotTransition = (style: DocuTransition): style is ShotTransitionStyle =>
	style === 'cross_dissolve' || style === 'push_left' || style === 'iris_open' || style === 'diagonal_reveal';

export const useDocuCutTransitions = (scenes: DocuScene[]) => {
	const {fps, durationInFrames} = useVideoConfig();
	return React.useMemo(() => {
		const incomingByCut = new Map<number, number>();
		for (let i = 1; i < scenes.length; i++) {
			const previous = scenes[i - 1];
			const incoming = scenes[i];
			if (previous.duration > 0 && incoming.duration > 0 &&
				previous.from + previous.duration === incoming.from) {
				incomingByCut.set(incoming.from, i);
			}
		}

		const cuts = new Map<number, DocuTransition>();
		for (const {from, duration, entryTransition, exitTransition} of scenes) {
			const end = from + duration;
			if (exitTransition && !cuts.has(end) && (!isShotTransition(exitTransition) || incomingByCut.has(end))) {
				cuts.set(end, exitTransition);
			}
			if (entryTransition && (!isShotTransition(entryTransition) || incomingByCut.has(from))) {
				cuts.set(from, entryTransition);
			}
		}

		const cutFrames = [...cuts.keys()].sort((a, b) => a - b);
		const byScene = scenes.map<SceneShotTransitions>(() => ({}));
		const defaultHalfFrames = Math.max(1, Math.round(fps / 3));
		for (const [index, cut] of cutFrames.entries()) {
			const style = cuts.get(cut);
			const incoming = incomingByCut.get(cut);
			if (!style || !isShotTransition(style) || incoming === undefined) continue;

			const previousCut = cutFrames[index - 1] ?? -Infinity;
			const nextCut = cutFrames[index + 1] ?? Infinity;
			const halfFrames = Math.floor(Math.min(
				defaultHalfFrames,
				cut, durationInFrames - cut,
				scenes[incoming - 1].duration, scenes[incoming].duration,
				(cut - previousCut) / 2, (nextCut - cut) / 2,
			));
			if (halfFrames < 1) {
				cuts.delete(cut);
				continue;
			}
			const transition = {style, cut, halfFrames};
			byScene[incoming - 1].exit = transition;
			byScene[incoming].entry = transition;
		}
		return {cuts, byScene};
	}, [scenes, fps, durationInFrames]);
};

const ShotTransitionsContext = React.createContext<SceneShotTransitions>({});
export const useSceneShotTransitions = () => React.useContext(ShotTransitionsContext);

const isActive = (transition: ShotTransition, frame: number) =>
	frame >= transition.cut - transition.halfFrames && frame < transition.cut + transition.halfFrames;

const shotStyle = (
	transition: ShotTransition,
	frame: number,
	incoming: boolean,
	width: number,
	height: number,
	backgroundColor: string,
): React.CSSProperties => {
	const {cut, halfFrames, style} = transition;
	const progress = (frame - cut + halfFrames) / (2 * halfFrames);
	// Each layer has an opaque backing so the incoming alpha mixes only the two shots.
	const layer: React.CSSProperties = {backgroundColor, overflow: 'hidden', zIndex: 36};
	if (style === 'push_left') {
		return {...layer, transform: `translateX(${((incoming ? 1 : 0) - progress) * width}px)`};
	}
	if (!incoming) return layer;

	switch (style) {
		case 'cross_dissolve':
			return {...layer, opacity: progress};
		case 'iris_open':
			return {...layer, clipPath: `circle(${progress * Math.hypot(width, height) / 2}px at center)`};
		case 'diagonal_reveal': {
			const angle = Math.atan2(height, width) * 180 / Math.PI;
			const feather = 40;
			const edge = progress * (100 + feather);
			return {...layer, maskImage: `linear-gradient(${angle}deg, #000 ${edge - feather}%, transparent ${edge}%)`};
		}
	}
};

export const DocuShotSequence: React.FC<{
	scene: DocuScene;
	durationInFrames: number;
	transitions: SceneShotTransitions;
	backgroundColor: string;
	children: React.ReactNode;
}> = ({scene, durationInFrames, transitions, backgroundColor, children}) => {
	const {entry, exit} = transitions;
	if (!entry && !exit) {
		return <Sequence from={scene.from} durationInFrames={durationInFrames}>{children}</Sequence>;
	}
	return (
		<ShotTransitionsContext.Provider value={transitions}>
			<PaddedShotSequence scene={scene} durationInFrames={durationInFrames} backgroundColor={backgroundColor}>
				{children}
			</PaddedShotSequence>
		</ShotTransitionsContext.Provider>
	);
};

const PaddedShotSequence: React.FC<{
	scene: DocuScene;
	durationInFrames: number;
	backgroundColor: string;
	children: React.ReactNode;
}> = ({scene, durationInFrames, backgroundColor, children}) => {
	const frame = useCurrentFrame();
	const {width, height} = useVideoConfig();
	const {entry, exit} = useSceneShotTransitions();
	const activeEntry = entry && isActive(entry, frame) ? entry : undefined;
	const activeCut = activeEntry ?? (exit && isActive(exit, frame) ? exit : undefined);
	const localFrame = frame - scene.from;
	const pastEnd = localFrame >= scene.duration;
	const padding = Boolean(activeCut && (localFrame < 0 || pastEnd));
	const edgeFrame = scene.from + (pastEnd ? scene.duration - 1 : 0);

	return (
		<>
			<Freeze frame={edgeFrame} active={padding}>
				<Sequence
					from={scene.from}
					durationInFrames={exit ? Math.min(scene.duration, durationInFrames) : durationInFrames}
					style={activeCut ? shotStyle(activeCut, frame, Boolean(activeEntry), width, height, backgroundColor) : undefined}
				>
					{children}
				</Sequence>
			</Freeze>
			{/* Freeze mutes its children. Let scene SFX finish on their original clock. */}
			{exit && pastEnd && localFrame < durationInFrames ? (
				<Sequence from={scene.from} durationInFrames={durationInFrames} style={{opacity: 0}} showInTimeline={false}>
					{children}
				</Sequence>
			) : null}
		</>
	);
};
