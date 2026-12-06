<script lang="ts">
	import type { MatchPair, StudyProgress } from '#lib/types/study.ts';
	import { playMatchSound, playVictorySound, playWrongSound } from '#lib/utils/sound.ts';

	interface Props {
		matchPairs: MatchPair[];
		progress: StudyProgress;
		onRoundCleared: (elapsedMs: number, attempts: number) => void;
	}

	let { matchPairs, progress, onRoundCleared }: Props = $props();

	interface CardTile {
		uid: string;
		pairId: string;
		kind: 'term' | 'definition';
		text: string;
		chapter: number;
	}

	const PAIRS_PER_ROUND = 6;

	let tiles = $state<CardTile[]>([]);
	let selectedUid = $state<string | null>(null);
	let matchedPairIds = $state<string[]>([]);
	let lastMatchedPairId = $state<string | null>(null);
	let wrongPairUids = $state<string[]>([]);
	let attempts = $state(0);
	let combo = $state(0);
	let comboPulse = $state(false);
	let startedAt = $state<number | null>(null);
	let elapsedMs = $state(0);
	let roundCleared = $state(false);
	let isNewTimeRecord = $state(false);
	let isNewAttemptRecord = $state(false);

	let matchedSet = $derived(new Set(matchedPairIds));
	let wrongSet = $derived(new Set(wrongPairUids));
	let isAnyNewRecord = $derived(isNewTimeRecord || isNewAttemptRecord);

	function shuffle<T>(arr: T[]): T[] {
		const copy = [...arr];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}

	function startNewRound() {
		const picked = shuffle(matchPairs).slice(0, PAIRS_PER_ROUND);
		const rawTiles: CardTile[] = [];
		for (const p of picked) {
			rawTiles.push({
				uid: `${p.id}-term`,
				pairId: p.id,
				kind: 'term',
				text: p.term,
				chapter: p.chapter
			});
			rawTiles.push({
				uid: `${p.id}-def`,
				pairId: p.id,
				kind: 'definition',
				text: p.definition,
				chapter: p.chapter
			});
		}
		tiles = shuffle(rawTiles);
		selectedUid = null;
		matchedPairIds = [];
		lastMatchedPairId = null;
		wrongPairUids = [];
		attempts = 0;
		combo = 0;
		comboPulse = false;
		startedAt = Date.now();
		elapsedMs = 0;
		roundCleared = false;
		isNewTimeRecord = false;
		isNewAttemptRecord = false;
	}

	$effect(() => {
		if (tiles.length === 0 && matchPairs.length > 0) {
			startNewRound();
		}
	});

	$effect(() => {
		if (!startedAt || roundCleared) return;
		const timer = setInterval(() => {
			if (startedAt) {
				elapsedMs = Date.now() - startedAt;
			}
		}, 100);
		return () => clearInterval(timer);
	});

	function handleTileClick(tile: CardTile) {
		if (roundCleared || matchedSet.has(tile.pairId) || wrongPairUids.length > 0) return;

		if (selectedUid === tile.uid) {
			selectedUid = null;
			return;
		}

		if (!selectedUid) {
			selectedUid = tile.uid;
			return;
		}

		const firstTile = tiles.find((t) => t.uid === selectedUid);
		if (!firstTile) {
			selectedUid = tile.uid;
			return;
		}

		attempts += 1;

		if (firstTile.pairId === tile.pairId && firstTile.kind !== tile.kind) {
			// Match!
			combo += 1;
			lastMatchedPairId = tile.pairId;
			if (combo >= 2) {
				comboPulse = true;
				setTimeout(() => (comboPulse = false), 500);
			}
			const nextMatched = [...matchedPairIds, tile.pairId];
			matchedPairIds = nextMatched;
			selectedUid = null;

			if (nextMatched.length === PAIRS_PER_ROUND) {
				const finalMs = startedAt ? Date.now() - startedAt : elapsedMs;
				elapsedMs = finalMs;
				roundCleared = true;
				isNewTimeRecord =
					progress.bestMatchTimeMs === null || finalMs < progress.bestMatchTimeMs;
				isNewAttemptRecord =
					progress.bestMatchAttempts === null || attempts < progress.bestMatchAttempts;
				playVictorySound(progress.soundEnabled);
				onRoundCleared(finalMs, attempts);
			} else {
				playMatchSound(progress.soundEnabled, combo);
			}
		} else {
			// Mismatch
			combo = 0;
			wrongPairUids = [firstTile.uid, tile.uid];
			selectedUid = null;
			playWrongSound(progress.soundEnabled);
			setTimeout(() => {
				wrongPairUids = [];
			}, 450);
		}
	}

	function formatTime(ms: number): string {
		const secs = ms / 1000;
		return `${secs < 10 ? '0' : ''}${secs.toFixed(1)}초`;
	}
</script>

<div class="space-y-5">
	<!-- Header Stats Bar -->
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 sm:px-5 sm:py-4 shadow-xs"
	>
		<div>
			<h2 class="text-base font-bold text-slate-900">🎯 타임어택 개념 · 단축키 짝맞추기</h2>
			<p class="mt-0.5 text-xs text-slate-500">
				용어와 설명을 빠르게 짝지어 6쌍을 모두 제거하세요! (+20 XP)
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if combo >= 2 && !roundCleared}
				<span
					class="rounded-xl bg-amber-100 px-3 py-1.5 font-mono text-xs font-extrabold text-amber-800 ring-2 ring-amber-300 transition-transform duration-200 {comboPulse
						? 'scale-110'
						: 'scale-100'}"
				>
					🔥 {combo} COMBO!
				</span>
			{/if}
			<div class="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-slate-900">
				⏱️ {formatTime(elapsedMs)}
			</div>
			<div class="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-slate-700">
				시도 {attempts}회 · {matchedPairIds.length}/{PAIRS_PER_ROUND}
			</div>
			{#if progress.bestMatchTimeMs !== null}
				<div
					class="rounded-xl bg-emerald-50 px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-emerald-700"
				>
					🏆 {formatTime(progress.bestMatchTimeMs)}{#if progress.bestMatchAttempts !== null} · {progress.bestMatchAttempts}회{/if}
				</div>
			{/if}
			<button
				type="button"
				onclick={startNewRound}
				class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
			>
				새 조합
			</button>
		</div>
	</div>

	{#if roundCleared}
		<div
			class="rounded-2xl border bg-white p-7 sm:p-8 text-center shadow-xs {isAnyNewRecord
				? 'border-amber-300 ring-2 ring-amber-200/70'
				: 'border-emerald-200'}"
		>
			<div class="text-3xl">{isAnyNewRecord ? '🏆' : '🎉'}</div>
			{#if isAnyNewRecord}
				<span
					class="mt-2 inline-flex items-center rounded-full bg-amber-100 px-3 py-1 font-mono text-xs font-extrabold tracking-wide text-amber-800"
				>
					✨ NEW RECORD!
				</span>
			{/if}
			<h3 class="mt-2.5 text-xl font-bold text-slate-900">
				{isAnyNewRecord ? '최고 기록 경신!' : '라운드 클리어!'}
			</h3>
			<p class="mt-1.5 text-sm text-slate-600">
				클리어 시간 <strong class="font-mono text-slate-900">{formatTime(elapsedMs)}</strong> ·
				총 시도 <strong class="font-mono text-slate-900">{attempts}회</strong> · 보상
				<strong class="font-mono text-emerald-700">+20 XP</strong>
			</p>
			<button
				type="button"
				onclick={startNewRound}
				class="mt-5 w-full sm:w-auto rounded-xl bg-slate-900 px-6 py-3 sm:py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
			>
				다시 하기 (새로운 6쌍) →
			</button>
		</div>
	{:else}
		<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4">
			{#each tiles as tile (tile.uid)}
				{@const isMatched = matchedSet.has(tile.pairId)}
				{@const isJustMatched = lastMatchedPairId === tile.pairId}
				{@const isSelected = selectedUid === tile.uid}
				{@const isWrong = wrongSet.has(tile.uid)}
				<button
					type="button"
					disabled={isMatched}
					onclick={() => handleTileClick(tile)}
					class="flex min-h-[92px] sm:min-h-[108px] flex-col justify-between rounded-2xl border p-3 sm:p-4 text-left transition-all duration-200 active:scale-[0.97] cursor-pointer disabled:cursor-default
						{isMatched
						? isJustMatched && combo >= 2
							? 'scale-[1.03] border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300 opacity-55'
							: 'scale-95 border-emerald-200 bg-emerald-50/50 opacity-40'
						: isWrong
							? 'border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-300'
							: isSelected
								? 'border-slate-900 bg-slate-900 text-white shadow-sm ring-2 ring-slate-900/20'
								: tile.kind === 'term'
									? 'border-slate-300 bg-white text-slate-900 hover:border-slate-900 hover:shadow-xs'
									: 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-500 hover:bg-white'}"
				>
					<span
						class="inline-flex w-fit rounded-md px-1.5 py-0.5 text-[10px] font-bold {isSelected
							? 'bg-white/15 text-white'
							: tile.kind === 'term'
								? 'bg-slate-900 text-white'
								: 'bg-slate-200/80 text-slate-600'}"
					>
						{tile.kind === 'term' ? '용어' : '설명'}
					</span>

					<span
						class="mt-2 block leading-snug {tile.kind === 'term'
							? 'text-sm font-bold'
							: 'text-xs font-medium'}"
					>
						{tile.text}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</div>
