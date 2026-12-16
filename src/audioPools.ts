/** Shared anti-repeat music and SFX pool selectors for DocuEngine and ClinicalEditorialEngine. */

export const MUSIC_POOLS: Record<string, readonly string[]> = {
	tense: ['tense', 'tense_2', 'tense_3'],
	mystery: ['mystery', 'mystery_2'],
	sad: ['sad', 'sad_2'],
	calm: ['calm', 'calm_2', 'calm_3'],
	triumph: ['triumph', 'triumph_2'],
};

export const SFX_POOLS: Record<string, readonly string[]> = {
	whoosh: ['whoosh', 'whoosh_soft', 'whoosh_fast', 'swipe'],
	boom: ['boom', 'boom_deep', 'thud'],
	thud: ['thud', 'thud_soft', 'boom_deep'],
	glitch: ['glitch', 'clock_tick', 'ui_click'],
	pop: ['pop', 'pop_soft', 'ui_click'],
	paper_flip: ['paper_flip', 'paper_rustle', 'swipe'],
	scribble: ['scribble', 'pencil_mark', 'scratch'],
	scratch: ['scratch', 'pencil_mark', 'scribble'],
	bell: ['bell', 'chime_soft', 'ping_notify'],
	alarm: ['alarm', 'phone_vibrate', 'buzzer'],
	camera_shutter: ['camera_shutter', 'ui_click', 'pop_soft'],
	click: ['ui_click', 'pop_soft', 'clock_tick'],
	ping: ['ping_notify', 'chime_soft', 'pop_soft'],
	vibrate: ['phone_vibrate', 'buzzer', 'thud_soft'],
	swipe: ['swipe', 'paper_rustle', 'whoosh_soft'],
	tick: ['clock_tick', 'ui_click'],
	riser: ['riser_short', 'whoosh_soft'],
};

const KIND_SFX_POOLS: Record<string, readonly string[]> = {
	hook_3s: ['boom', 'riser'],
	title_card: ['boom', 'bell'],
	kinetic_statement: ['boom', 'thud', 'riser'],
	big_stat: ['boom', 'thud', 'ping', 'pop'],
	stat_over_broll: ['ping', 'pop', 'thud', 'click'],
	document: ['paper_flip', 'scribble', 'swipe'],
	archive_lemmino: ['paper_flip', 'camera_shutter', 'swipe'],
	web_card: ['click', 'pop', 'ping', 'swipe'],
	quote_overlay: ['paper_flip', 'chime_soft', 'pop'],
	compare_bars: ['whoosh', 'click', 'swipe'],
	loss_chart: ['riser', 'tick', 'thud'],
	expected_vs_reality: ['swipe', 'whoosh', 'pop'],
	timeline_zoom: ['tick', 'whoosh', 'paper_flip'],
	editorial_vox: ['paper_flip', 'scribble', 'whoosh'],
	terminal: ['glitch', 'click', 'tick'],
	flow_sim: ['click', 'ping', 'glitch'],
	swiss_cheese: ['thud', 'click', 'swipe'],
	media_hero: ['whoosh', 'swipe', 'camera_shutter'],
	broll_lower_third: ['whoosh', 'swipe', 'ping'],
	split_screen: ['swipe', 'whoosh', 'click'],
	parallax_noir: ['whoosh', 'camera_shutter', 'thud'],
	raw_broll: ['whoosh', 'vibrate', 'ping', 'tick', 'camera_shutter'],
};

const CUE_ACCENT_POOL = ['pop_soft', 'ui_click', 'chime_soft', 'ping_notify', 'pencil_mark'] as const;

export function hashSeed(input: string): number {
	let h = 2166136261;
	for (let i = 0; i < input.length; i++) {
		h ^= input.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

export function pickMusicTrack(mood: string, runIndex: number, videoSeed: string): string {
	const pool = MUSIC_POOLS[mood] ?? MUSIC_POOLS.tense;
	const idx = (hashSeed(videoSeed) + runIndex) % pool.length;
	return pool[idx];
}

function pickNonRepeating(pool: readonly string[], seed: number, avoid: string | null): string {
	if (pool.length === 1) return pool[0];
	const start = seed % pool.length;
	for (let step = 0; step < pool.length; step++) {
		const cand = pool[(start + step) % pool.length];
		if (cand !== avoid) return cand;
	}
	return pool[start];
}

export interface SceneAudioCue {
	file: string;
	volume: number;
	rate: number;
	frame?: number;
}

export interface SceneAudioPlanItem {
	entrySfx?: SceneAudioCue;
	cueSfx?: SceneAudioCue & { frame: number };
}

export function resolveSceneAudioPlan(
	scenes: ReadonlyArray<{ kind: string; sfx?: string; cueFrame?: number; duration: number; mood?: string }>,
	videoSeed: string,
): SceneAudioPlanItem[] {
	const base = hashSeed(videoSeed || 'docu');
	let prevEntry: string | null = null;
	let prevCue: string | null = null;

	return scenes.map((scene, i) => {
		const isSilence = scene.mood === 'silence' || scene.kind === 'silence_twist';
		const seed = hashSeed(`${base}:${i}:${scene.kind}:${scene.sfx ?? ''}`);
		const rate = 0.94 + ((seed % 13) * 0.01); // 0.94 .. 1.06 subtle pitch/speed variation
		let entrySfx: SceneAudioCue | undefined;

		if (scene.sfx) {
			const pool = SFX_POOLS[scene.sfx] ?? [scene.sfx];
			const file = pickNonRepeating(pool, seed, prevEntry);
			prevEntry = file;
			entrySfx = { file, volume: 0.17, rate };
		} else if (!isSilence && (scene.kind !== 'raw_broll' || i % 2 === 1)) {
			const cats = KIND_SFX_POOLS[scene.kind] ?? ['whoosh', 'click'];
			const cat = cats[(seed >>> 3) % cats.length];
			const pool = SFX_POOLS[cat] ?? [cat];
			const file = pickNonRepeating(pool, seed >>> 5, prevEntry);
			prevEntry = file;
			entrySfx = { file, volume: scene.kind === 'raw_broll' ? 0.12 : 0.14, rate };
		}

		let cueSfx: (SceneAudioCue & { frame: number }) | undefined;
		if (
			!isSilence &&
			typeof scene.cueFrame === 'number' &&
			scene.cueFrame >= 18 &&
			scene.cueFrame < scene.duration - 15
		) {
			const cueFile = pickNonRepeating(CUE_ACCENT_POOL, (seed >>> 7) + 1, entrySfx?.file ?? prevCue);
			prevCue = cueFile;
			cueSfx = {
				file: cueFile,
				frame: scene.cueFrame,
				volume: 0.11,
				rate: 0.96 + (((seed >>> 9) % 9) * 0.01),
			};
		}

		return { entrySfx, cueSfx };
	});
}
