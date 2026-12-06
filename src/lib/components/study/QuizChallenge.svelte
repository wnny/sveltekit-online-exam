<script lang="ts">
	import type { StudyChapter, StudyProgress, StudyQuestion } from '#lib/types/study.ts';
	import { CHOICE_LABELS } from '#lib/utils/format.ts';
	import { playCorrectSound, playWrongSound } from '#lib/utils/sound.ts';

	interface Props {
		questions: StudyQuestion[];
		chapters: StudyChapter[];
		progress: StudyProgress;
		initialChapterFilter?: number | null;
		initialMode?: 'normal' | 'mistakes';
		initialQuickCount?: number | null;
		onAnswerRecorded: (payload: {
			questionId: string;
			isCorrect: boolean;
			combo: number;
			xpEarned: number;
		}) => void;
	}

	let {
		questions,
		chapters,
		progress,
		initialChapterFilter = null,
		initialMode = 'normal',
		initialQuickCount = null,
		onAnswerRecorded
	}: Props = $props();

	type SourceFilter =
		| 'all'
		| 'mistakes'
		| 'dve-2024-past'
		| 'dve-2024-practice'
		| 'dve-2024-mock'
		| 'dve-2024-final25';
	type GameMode = 'sprint3' | 'sprint10' | 'sprint20' | 'survival';

	let sourceFilter = $state<SourceFilter>('all');
	let chapterFilter = $state<number>(0);
	let gameMode = $state<GameMode>('sprint10');

	let sessionActive = $state(false);
	let sessionFinished = $state(false);
	let deck = $state<StudyQuestion[]>([]);
	let currentIndex = $state(0);
	let selectedChoice = $state<number | null>(null);
	let combo = $state(0);
	let comboPulse = $state(false);
	let maxSessionCombo = $state(0);
	let sessionCorrect = $state(0);
	let sessionXp = $state(0);
	let hearts = $state(3);
	let lastXpGain = $state(0);

	// 2-Stage Hint state per question
	let hintStage = $state<0 | 1 | 2>(0);
	let eliminatedChoiceIdx = $state<number | null>(null);

	let chapterMap = $derived.by(() => {
		const map: Record<number, StudyChapter> = {};
		for (const ch of chapters) {
			map[ch.chapter] = ch;
		}
		return map;
	});

	let lastTriggerKey = $state('');

	$effect(() => {
		const key = `${initialChapterFilter ?? ''}|${initialMode}|${initialQuickCount ?? ''}`;
		if (key === lastTriggerKey) return;
		lastTriggerKey = key;

		if (initialQuickCount && initialQuickCount > 0) {
			sourceFilter = 'all';
			chapterFilter = 0;
			gameMode = initialQuickCount <= 3 ? 'sprint3' : 'sprint10';
			startSession(initialQuickCount);
		} else if (initialChapterFilter && initialChapterFilter >= 1 && initialChapterFilter <= 15) {
			sourceFilter = 'all';
			chapterFilter = initialChapterFilter;
			gameMode = 'sprint10';
			startSession();
		} else if (initialMode === 'mistakes') {
			sourceFilter = 'mistakes';
			chapterFilter = 0;
		}
	});

	let mistakeSet = $derived(new Set(progress.mistakeQuestionIds));

	let filteredPool = $derived.by(() => {
		const base = questions.filter((q) => {
			if (sourceFilter === 'mistakes' && !mistakeSet.has(q.id)) return false;
			if (
				sourceFilter !== 'all' &&
				sourceFilter !== 'mistakes' &&
				q.examId !== sourceFilter
			) {
				return false;
			}
			if (chapterFilter > 0 && q.chapter !== chapterFilter) return false;
			return true;
		});

		if (sourceFilter === 'mistakes') {
			return [...base].sort(
				(a, b) => (progress.mistakeCounts[b.id] ?? 1) - (progress.mistakeCounts[a.id] ?? 1)
			);
		}
		return base;
	});

	let currentQuestion = $derived(deck[currentIndex] ?? null);
	let isAnswered = $derived(selectedChoice !== null);

	let stage1HintText = $derived.by(() => {
		if (!currentQuestion) return '';
		const ch = chapterMap[currentQuestion.chapter];
		if (!ch) return `${currentQuestion.category} 핵심 개념을 떠올려 보세요.`;

		// Extract {{keywords}} from chapter points that appear in the explanation (without spoiling the choice index)
		const keywords: string[] = [];
		const regex = /\{\{([^}]+)\}\}/g;
		for (const pt of ch.points) {
			let m: RegExpExecArray | null;
			while ((m = regex.exec(pt)) !== null) {
				const kw = m[1].trim();
				if (
					kw.length >= 2 &&
					currentQuestion.explanation.includes(kw) &&
					!keywords.includes(kw)
				) {
					keywords.push(kw);
				}
			}
		}

		if (keywords.length > 0) {
			return `관련 핵심 키워드: ${keywords.slice(0, 3).join(' · ')} (${ch.chapter}강 ${ch.title})`;
		}
		return `${ch.chapter}강 ${ch.title} — ${ch.tagline}`;
	});

	function shuffle<T>(arr: T[]): T[] {
		const copy = [...arr];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}

	function resetQuestionState() {
		selectedChoice = null;
		lastXpGain = 0;
		hintStage = 0;
		eliminatedChoiceIdx = null;
	}

	function startSession(overrideCount?: number) {
		const pool = sourceFilter === 'mistakes' ? [...filteredPool] : shuffle(filteredPool);
		if (pool.length === 0) return;

		if (overrideCount && overrideCount > 0) {
			deck = pool.slice(0, Math.min(overrideCount, pool.length));
		} else if (gameMode === 'sprint3') {
			deck = pool.slice(0, Math.min(3, pool.length));
		} else if (gameMode === 'sprint10') {
			deck = pool.slice(0, Math.min(10, pool.length));
		} else if (gameMode === 'sprint20') {
			deck = pool.slice(0, Math.min(20, pool.length));
		} else {
			deck = pool;
		}

		currentIndex = 0;
		combo = 0;
		comboPulse = false;
		maxSessionCombo = 0;
		sessionCorrect = 0;
		sessionXp = 0;
		hearts = 3;
		resetQuestionState();
		sessionFinished = false;
		sessionActive = true;
	}

	function requestHint() {
		if (!currentQuestion || isAnswered) return;
		if (hintStage === 0) {
			hintStage = 1;
		} else if (hintStage === 1) {
			hintStage = 2;
			const wrongIndices = [0, 1, 2, 3].filter((idx) => idx !== currentQuestion.answer);
			eliminatedChoiceIdx = wrongIndices[Math.floor(Math.random() * wrongIndices.length)] ?? null;
		}
	}

	function selectOption(choiceIndex: number) {
		if (!currentQuestion || selectedChoice !== null || choiceIndex === eliminatedChoiceIdx) return;
		selectedChoice = choiceIndex;
		const isCorrect = choiceIndex === currentQuestion.answer;

		if (isCorrect) {
			combo += 1;
			if (combo > maxSessionCombo) maxSessionCombo = combo;
			sessionCorrect += 1;
			const bonus = Math.min(combo - 1, 5) * 3;
			const earned = 10 + bonus;
			sessionXp += earned;
			lastXpGain = earned;
			if (combo >= 2) {
				comboPulse = true;
				setTimeout(() => (comboPulse = false), 550);
			}
			playCorrectSound(progress.soundEnabled, combo);
			onAnswerRecorded({
				questionId: currentQuestion.id,
				isCorrect: true,
				combo,
				xpEarned: earned
			});
		} else {
			combo = 0;
			lastXpGain = 0;
			if (gameMode === 'survival') {
				hearts = Math.max(0, hearts - 1);
			}
			playWrongSound(progress.soundEnabled);
			onAnswerRecorded({
				questionId: currentQuestion.id,
				isCorrect: false,
				combo: 0,
				xpEarned: 0
			});
		}
	}

	function nextQuestion() {
		if (!sessionActive) return;
		if (gameMode === 'survival' && hearts <= 0) {
			sessionFinished = true;
			return;
		}
		if (currentIndex + 1 >= deck.length) {
			sessionFinished = true;
			return;
		}
		currentIndex += 1;
		resetQuestionState();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!sessionActive || sessionFinished || !currentQuestion) return;
		const target = event.target as HTMLElement | null;
		if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

		if (!isAnswered && ['1', '2', '3', '4'].includes(event.key)) {
			const idx = Number(event.key) - 1;
			if (idx === eliminatedChoiceIdx) return;
			event.preventDefault();
			selectOption(idx);
		} else if (isAnswered && (event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			nextQuestion();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if !sessionActive}
	<!-- Setup Panel -->
	<div class="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"
				>
					⚡ 즉시 채점 · 2단계 힌트 · 콤보 XP
				</span>
				<h2 class="mt-2.5 text-xl font-bold tracking-tight text-slate-900">
					스피드 콤보 퀴즈 챌린지
				</h2>
				<p class="mt-1 text-sm text-slate-600">
					연속 정답으로 콤보 보너스 XP를 쌓고, 헷갈릴 땐 2단계 힌트(핵심 키워드 → 오답 1개 소거)를
					활용해 보세요. 틀린 문제는 오답 깨부수기에 자동 누적됩니다.
				</p>
			</div>

			<div class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right">
				<span class="block text-[11px] font-medium text-slate-500">출제 가능 문제</span>
				<span class="font-mono text-lg font-bold tabular-nums text-slate-900">
					{filteredPool.length}문항
				</span>
			</div>
		</div>

		<!-- Source Filter -->
		<div class="mt-6">
			<span class="block text-xs font-semibold text-slate-700">문제 출처 선택</span>
			<div class="mt-2 flex flex-wrap gap-2">
				{#each [
					{ id: 'all', label: `전체 (${questions.length})` },
					{ id: 'mistakes', label: `🔥 오답 깨부수기 (${progress.mistakeQuestionIds.length})` },
					{ id: 'dve-2024-past', label: '기출복원 (33)' },
					{ id: 'dve-2024-practice', label: '연습·팝퀴즈 (45)' },
					{ id: 'dve-2024-mock', label: '예상 모의고사 (35)' },
					{ id: 'dve-2024-final25', label: '실전 압축 (25)' }
				] as item (item.id)}
					<button
						type="button"
						onclick={() => (sourceFilter = item.id as SourceFilter)}
						class="rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer {sourceFilter ===
						item.id
							? item.id === 'mistakes'
								? 'border-rose-600 bg-rose-600 text-white'
								: 'border-slate-900 bg-slate-900 text-white'
							: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}"
					>
						{item.label}
					</button>
				{/each}
			</div>
		</div>

		<!-- Chapter Filter & Mode -->
		<div class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
			<div>
				<label for="quiz-chapter-select" class="block text-xs font-semibold text-slate-700">
					단원 필터 (1~15강)
				</label>
				<select
					id="quiz-chapter-select"
					bind:value={chapterFilter}
					class="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
				>
					<option value={0}>전체 단원 (1강 ~ 15강)</option>
					{#each Array.from({ length: 15 }, (_, i) => i + 1) as ch}
						<option value={ch}>{ch}강 집중 학습</option>
					{/each}
				</select>
			</div>

			<div>
				<span class="block text-xs font-semibold text-slate-700">진행 모드</span>
				<div class="mt-2 grid grid-cols-4 gap-1.5 sm:gap-2">
					{#each [
						{ id: 'sprint3', label: '3문항', sub: '퀵 학습' },
						{ id: 'sprint10', label: '10문항', sub: '가볍게' },
						{ id: 'sprint20', label: '20문항', sub: '집중' },
						{ id: 'survival', label: '서바이벌', sub: '하트 3개' }
					] as mode (mode.id)}
						<button
							type="button"
							onclick={() => (gameMode = mode.id as GameMode)}
							class="rounded-xl border px-2 py-2 text-center transition-colors cursor-pointer {gameMode ===
							mode.id
								? 'border-slate-900 bg-slate-900 text-white'
								: 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}"
						>
							<span class="block text-xs font-bold">{mode.label}</span>
							<span
								class="block text-[10px] {gameMode === mode.id
									? 'text-slate-300'
									: 'text-slate-400'}"
							>
								{mode.sub}
							</span>
						</button>
					{/each}
				</div>
			</div>
		</div>

		{#if filteredPool.length === 0}
			<div class="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
				<p class="text-sm font-medium text-slate-700">
					{#if sourceFilter === 'mistakes'}
						현재 저장된 오답이 없습니다! 시험이나 전체 퀴즈를 먼저 풀어보세요.
					{:else}
						선택한 조건에 해당하는 문제가 없습니다. 필터를 변경해 주세요.
					{/if}
				</p>
			</div>
		{:else}
			<div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
				<p class="hidden sm:block text-xs text-slate-500">
					단축키: <kbd class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">1~4</kbd> 답 선택 ·
					<kbd class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">Enter / Space</kbd> 다음 문항
				</p>
				<button
					type="button"
					onclick={() => startSession()}
					class="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 sm:py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] cursor-pointer"
				>
					챌린지 시작하기
					<span aria-hidden="true">→</span>
				</button>
			</div>
		{/if}
	</div>
{:else if sessionFinished}
	<!-- Session Summary -->
	{@const attempted = gameMode === 'survival' && hearts <= 0 ? currentIndex + 1 : deck.length}
	{@const accuracy = attempted > 0 ? Math.round((sessionCorrect / attempted) * 100) : 0}
	<div class="rounded-2xl border border-slate-200/90 bg-white p-7 sm:p-8 text-center shadow-xs">
		<div
			class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl"
		>
			{accuracy >= 80 ? '🏆' : accuracy >= 60 ? '🎯' : '💪'}
		</div>
		<h2 class="mt-4 text-2xl font-bold tracking-tight text-slate-900">
			{gameMode === 'survival' && hearts <= 0 ? '서바이벌 종료!' : '챌린지 완료!'}
		</h2>
		<p class="mt-1.5 text-sm text-slate-600">
			{attempted}문항 중 <strong class="text-slate-900">{sessionCorrect}문항</strong> 정답 · 정확도
			<strong class="text-emerald-700">{accuracy}%</strong>
		</p>

		<div class="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
			<div class="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
				<span class="block text-[11px] font-medium text-slate-500">획득 XP</span>
				<span class="mt-1 block font-mono text-lg font-bold text-emerald-700">+{sessionXp}</span>
			</div>
			<div class="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
				<span class="block text-[11px] font-medium text-slate-500">최고 콤보</span>
				<span class="mt-1 block font-mono text-lg font-bold text-amber-600">
					🔥 {maxSessionCombo}
				</span>
			</div>
			<div class="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
				<span class="block text-[11px] font-medium text-slate-500">정답률</span>
				<span class="mt-1 block font-mono text-lg font-bold text-slate-900">{accuracy}%</span>
			</div>
		</div>

		<div class="mt-7 flex flex-wrap items-center justify-center gap-3">
			<button
				type="button"
				onclick={() => startSession()}
				class="w-full sm:w-auto rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
			>
				같은 조건으로 다시 도전
			</button>
			<button
				type="button"
				onclick={() => {
					sessionActive = false;
					sessionFinished = false;
				}}
				class="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
			>
				설정으로 돌아가기
			</button>
		</div>
	</div>
{:else if currentQuestion}
	{@const mistakeCount = progress.mistakeCounts[currentQuestion.id] ?? 0}
	<!-- Active Quiz View -->
	<div class="space-y-4">
		<!-- Top Live Bar -->
		<div
			class="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 sm:px-5 sm:py-3.5 shadow-xs"
		>
			<div class="flex items-center gap-3">
				<span class="font-mono text-xs font-bold tabular-nums text-slate-900">
					{currentIndex + 1} / {deck.length}
				</span>
				<div class="h-2 w-24 overflow-hidden rounded-full bg-slate-100 sm:w-40">
					<div
						class="h-full rounded-full bg-slate-900 transition-all duration-300"
						style="width: {((currentIndex + 1) / deck.length) * 100}%"
					></div>
				</div>
				{#if gameMode === 'survival'}
					<span class="text-sm tracking-widest" aria-label="남은 하트 {hearts}개">
						{'❤️'.repeat(hearts)}{'🤍'.repeat(3 - hearts)}
					</span>
				{/if}
			</div>

			<div class="flex items-center gap-2">
				{#if combo >= 2}
					<span
						class="rounded-full bg-amber-100 px-3 py-1 font-mono text-xs font-extrabold text-amber-800 ring-2 ring-amber-300 transition-transform duration-200 {comboPulse
							? 'scale-110'
							: 'scale-100'}"
					>
						🔥 {combo} COMBO!
					</span>
				{:else if combo === 1}
					<span
						class="rounded-full bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold text-amber-700"
					>
						1연속
					</span>
				{/if}
				<span
					class="rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700"
				>
					+{sessionXp} XP
				</span>
				<button
					type="button"
					onclick={() => (sessionActive = false)}
					class="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
				>
					중단
				</button>
			</div>
		</div>

		<!-- Question Card -->
		<article class="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-xs">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-2">
					<span class="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
						{currentQuestion.category}
					</span>
					{#if mistakeCount > 0}
						<span class="rounded-md bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700">
							오답 누적 {mistakeCount}회
						</span>
					{/if}
				</div>

				{#if !isAnswered}
					<button
						type="button"
						disabled={hintStage >= 2}
						onclick={requestHint}
						class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default disabled:opacity-50 {hintStage ===
						0
							? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
							: hintStage === 1
								? 'border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200'
								: 'border-slate-200 bg-slate-50 text-slate-400'}"
					>
						💡 {hintStage === 0
							? '힌트 보기 (1/2)'
							: hintStage === 1
								? '오답 1개 소거 (2/2)'
								: '힌트 사용 완료'}
					</button>
				{/if}
			</div>

			<h3 class="mt-4 text-[15px] sm:text-lg font-bold leading-relaxed text-slate-900">
				{currentQuestion.question}
			</h3>

			{#if hintStage >= 1 && !isAnswered}
				<div class="mt-3.5 rounded-xl border border-amber-200/90 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
					<span class="font-bold">💡 1단계 힌트:</span>
					<span class="ml-1">{stage1HintText}</span>
					{#if hintStage === 2 && eliminatedChoiceIdx !== null}
						<span class="mt-1 block text-amber-800">
							✂️ <strong>2단계 힌트:</strong> 오답 보기 {CHOICE_LABELS[eliminatedChoiceIdx]}번을
							소거했습니다.
						</span>
					{/if}
				</div>
			{/if}

			<div class="mt-5 space-y-2.5">
				{#each currentQuestion.choices as choice, idx}
					{@const isSelected = selectedChoice === idx}
					{@const isCorrectChoice = idx === currentQuestion.answer}
					{@const isEliminated = !isAnswered && eliminatedChoiceIdx === idx}
					<button
						type="button"
						disabled={isAnswered || isEliminated}
						onclick={() => selectOption(idx)}
						class="flex min-h-[48px] w-full items-start gap-3 rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5 text-left text-sm transition-all active:scale-[0.99] cursor-pointer disabled:cursor-default
							{isEliminated
							? 'border-slate-100 bg-slate-50 text-slate-300 line-through opacity-60'
							: !isAnswered
								? 'border-slate-200 bg-white text-slate-800 hover:border-slate-900 hover:bg-slate-50'
								: isCorrectChoice
									? 'border-emerald-500 bg-emerald-50/90 font-semibold text-emerald-950'
									: isSelected
										? 'border-rose-400 bg-rose-50/90 text-rose-900'
										: 'border-slate-100 bg-slate-50/50 text-slate-400'}"
					>
						<span
							class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold
								{isEliminated
								? 'border border-slate-200 bg-slate-100 text-slate-300'
								: !isAnswered
									? 'border border-slate-300 bg-white text-slate-600'
									: isCorrectChoice
										? 'bg-emerald-600 text-white'
										: isSelected
											? 'bg-rose-500 text-white'
											: 'border border-slate-200 bg-white text-slate-400'}"
						>
							{CHOICE_LABELS[idx]}
						</span>
						<span class="leading-relaxed">{choice}</span>
					</button>
				{/each}
			</div>

			<!-- Immediate Explanation Feedback -->
			{#if isAnswered}
				{@const gotRight = selectedChoice === currentQuestion.answer}
				<div
					class="mt-5 rounded-xl border p-4 {gotRight
						? 'border-emerald-200 bg-emerald-50/70'
						: 'border-rose-200 bg-rose-50/70'}"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span
							class="text-sm font-bold {gotRight ? 'text-emerald-800' : 'text-rose-800'}"
						>
							{gotRight
								? `정답입니다! (+${lastXpGain} XP${combo >= 2 ? ` · 🔥 ${combo} COMBO!` : ''})`
								: `아쉽습니다! 정답은 ${CHOICE_LABELS[currentQuestion.answer]}번입니다.`}
						</span>
						{#if !gotRight}
							<span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
								오답 노트 자동 저장
							</span>
						{/if}
					</div>
					<p class="mt-2 text-sm leading-relaxed text-slate-700">
						{currentQuestion.explanation}
					</p>

					<div class="mt-4 flex justify-end">
						<button
							type="button"
							onclick={nextQuestion}
							class="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 sm:py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] cursor-pointer"
						>
							{currentIndex + 1 >= deck.length || (gameMode === 'survival' && hearts <= 0)
								? '결과 보기'
								: '다음 문항'}
							<span aria-hidden="true">→</span>
						</button>
					</div>
				</div>
			{/if}
		</article>
	</div>
{/if}
