import { browser } from '$app/env';

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
	if (!browser) return null;
	if (!audioCtx) {
		const Ctx =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!Ctx) return null;
		audioCtx = new Ctx();
	}
	if (audioCtx.state === 'suspended') {
		audioCtx.resume().catch(() => {});
	}
	return audioCtx;
}

function playTone(
	freq: number,
	durationSec: number,
	type: OscillatorType = 'sine',
	volume = 0.08,
	delaySec = 0
) {
	const ctx = getContext();
	if (!ctx) return;

	const now = ctx.currentTime + delaySec;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();

	osc.type = type;
	osc.frequency.setValueAtTime(freq, now);

	gain.gain.setValueAtTime(0.0001, now);
	gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

	osc.connect(gain);
	gain.connect(ctx.destination);

	osc.start(now);
	osc.stop(now + durationSec + 0.02);
}

export function playCorrectSound(enabled: boolean, combo = 1) {
	if (!enabled) return;
	const pitchBoost = Math.min(Math.max(combo - 1, 0), 6) * 35;
	playTone(523.25 + pitchBoost, 0.11, 'triangle', 0.08, 0);
	playTone(659.25 + pitchBoost, 0.16, 'triangle', 0.09, 0.07);
}

export function playWrongSound(enabled: boolean) {
	if (!enabled) return;
	playTone(210, 0.12, 'sawtooth', 0.045, 0);
	playTone(165, 0.18, 'sawtooth', 0.045, 0.09);
}

export function playMatchSound(enabled: boolean, combo = 1) {
	if (!enabled) return;
	const boost = Math.min(Math.max(combo - 1, 0), 5) * 45;
	playTone(587.33 + boost, 0.09, 'sine', 0.08, 0);
	playTone(880 + boost, 0.13, 'sine', 0.08, 0.055);
}

export function playVictorySound(enabled: boolean) {
	if (!enabled) return;
	playTone(523.25, 0.12, 'triangle', 0.08, 0);
	playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
	playTone(783.99, 0.14, 'triangle', 0.085, 0.18);
	playTone(1046.5, 0.28, 'triangle', 0.095, 0.27);
}

export function playFlipSound(enabled: boolean) {
	if (!enabled) return;
	playTone(380, 0.045, 'sine', 0.035, 0);
}
