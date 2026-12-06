<script lang="ts">
	import type { StudyProgress, StudyQuestion } from '#lib/types/study.ts';
	import { CHOICE_LABELS } from '#lib/utils/format.ts';

	interface Props {
		questions: StudyQuestion[];
		progress: StudyProgress;
		initialChapterFilter?: number | null;
		initialMode?: 'normal' | 'mistakes';
		onAnswerRecorded: (payload: {
			questionId: string;
			isCorrect: boolean;
			combo: number;
			xpEarned: number;
		}) => void;
	}

	let {
		questions,
		progress,
		initialChapterFilter = null,
		initialMode = 'normal',
		onAnswerRecorded
	}: Props = $props();

	type SourceFilter = 'all' | 'mistakes' | 'dve-2024-past' | 'dve-2024-practice' | 'dve-2024-mock';
	type GameMode = 'sprint10' | 'sprint20' | 'survival';

	let sourceFilter = $state<SourceFilter>('all');
	let chapterFilter = $state<number>(0);
	let gameMode = $state<GameMode>('sprint10');

	let sessionActive = $state(false);
	let sessionFinished = $state(false);
	let deck = $state<StudyQuestion[]>([]);
	let currentIndex = $state(0);
	let selectedChoice = $state<number | null>(null);
	let combo = $state(0);
	let maxSessionCombo = $state(0);
	let sessionCorrect = $state(0);
	let sessionXp = $state(0);
	let hearts = $state(3);
	let lastXpGain = $state(0);

	$effect(() => {
		if (initialChapterFilter && initialChapterFilter >= 1 && initialChapterFilter <= 15) {
			sourceFilter = 'all';
			chapterFilter = initialChapterFilter;
			startSession();
		} else if (initialMode === 'mistakes') {
			sourceFilter = 'mistakes';
			chapterFilter = 0;
		}
	});

	let mistakeSet = $derived(new Set(progress.mistakeQuestionIds));

	let filteredPool = $derived.by(() => {
		return questions.filter((q) => {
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
	});

	let currentQuestion = $derived(deck[currentIndex] ?? null);
	let isAnswered = $derived(selectedChoice !== null);

	function shuffle<T>(arr: T[]): T[] {
		const copy = [...arr];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy;
	}

	function startSession() {
		const pool = shuffle(filteredPool);
		if (pool.length === 0) return;

		if (gameMode === 'sprint10') {
			deck = pool.slice(0, Math.min(10, pool.length));
		} else if (gameMode === 'sprint20') {
			deck = pool.slice(0, Math.min(20, pool.length));
		} else {
			deck = pool;
		}

		currentIndex = 0;
		selectedChoice = null;
		combo = 0;
		maxSessionCombo = 0;
		sessionCorrect = 0;
		sessionXp = 0;
		hearts = 3;
		lastXpGain = 0;
		sessionFinished = false;
		sessionActive = true;
	}

	function selectOption(choiceIndex: number) {
		if (!currentQuestion || selectedChoice !== null) return;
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
		selectedChoice = null;
		lastXpGain = 0;
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!sessionActive || sessionFinished || !currentQuestion) return;
		const target = event.target as HTMLElement | null;
		if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

		if (!isAnswered && ['1', '2', '3', '4'].includes(event.key)) {
			event.preventDefault();
			selectOption(Number(event.key) - 1);
		} else if (isAnswered && (event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			nextQuestion();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if !sessionActive}
	<!-- Setup Panel -->
	<div class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"
				>
					⚡ 즉시 채점 · 콤보 XP
				</span>
				<h2 class="mt-2.5 text-xl font-bold tracking-tight text-slate-900">
					스피드 콤보 퀴즈 챌린지
				</h2>
				<p class="mt-1 text-sm text-slate-600">
					문제를 풀자마자 정답과 해설을 바로 확인하고, 연속 정답으로 콤보 보너스 XP를 쌓아보세요.
					틀린 문제는 자동으로 오답 노트에 저장됩니다.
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
					{ id: 'mistakes', label: `📕 오답 노트 (${progress.mistakeQuestionIds.length})` },
					{ id: 'dve-2024-past', label: '기출복원 (33)' },
					{ id: 'dve-2024-practice', label: '연습·팝퀴즈 (45)' },
					{ id: 'dve-2024-mock', label: '예상 모의고사 (35)' }
				] as item (item.id)}
					<button
						type="button"
						onclick={() => (sourceFilter = item.id as SourceFilter)}
						class="rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer {sourceFilter ===
						item.id
							? 'border-slate-900 bg-slate-900 text-white'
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
				<div class="mt-2 grid grid-cols-3 gap-2">
					{#each [
						{ id: 'sprint10', label: '10문항', sub: '가볍게' },
						{ id: 'sprint20', label: '20문항', sub: '집중' },
						{ id: 'survival', label: '서바이벌', sub: '하트 3개' }
					] as mode (mode.id)}
						<button
							type="button"
							onclick={() => (gameMode = mode.id as GameMode)}
							class="rounded-xl border px-2.5 py-2 text-center transition-colors cursor-pointer {gameMode ===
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
					<kbd class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> 다음 문항
				</p>
				<button
					type="button"
					onclick={startSession}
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
	<div class="rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-xs">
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
				onclick={startSession}
				class="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
			>
				같은 조건으로 다시 도전
			</button>
			<button
				type="button"
				onclick={() => {
					sessionActive = false;
					sessionFinished = false;
				}}
				class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
			>
				설정으로 돌아가기
			</button>
		</div>
	</div>
{:else if currentQuestion}
	<!-- Active Quiz View -->
	<div class="space-y-4">
		<!-- Top Live Bar -->
		<div
			class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-3.5 shadow-xs"
		>
			<div class="flex items-center gap-3">
				<span class="font-mono text-xs font-bold tabular-nums text-slate-900">
					{currentIndex + 1} / {deck.length}
				</span>
				<div class="h-2 w-28 overflow-hidden rounded-full bg-slate-100 sm:w-40">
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

			<div class="flex items-center gap-2.5">
				{#if combo > 0}
					<span
						class="rounded-full bg-amber-50 px-3 py-1 font-mono text-xs font-bold text-amber-700"
					>
						🔥 {combo} COMBO
					</span>
				{/if}
				<span
					class="rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-700"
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
				<span class="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
					{currentQuestion.category}
				</span>
				<span class="text-xs text-slate-400">{currentQuestion.examTitle}</span>
			</div>

			<h3 class="mt-4 text-[15px] sm:text-lg font-bold leading-relaxed text-slate-900">
				{currentQuestion.question}
			</h3>

			<div class="mt-5 space-y-2.5">
				{#each currentQuestion.choices as choice, idx}
					{@const isSelected = selectedChoice === idx}
					{@const isCorrectChoice = idx === currentQuestion.answer}
					<button
						type="button"
						disabled={isAnswered}
						onclick={() => selectOption(idx)}
						class="flex min-h-[48px] w-full items-start gap-3 rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5 text-left text-sm transition-all active:scale-[0.99] cursor-pointer disabled:cursor-default
							{!isAnswered
							? 'border-slate-200 bg-white text-slate-800 hover:border-slate-900 hover:bg-slate-50'
							: isCorrectChoice
								? 'border-emerald-500 bg-emerald-50/90 font-semibold text-emerald-950'
								: isSelected
									? 'border-rose-400 bg-rose-50/90 text-rose-900'
									: 'border-slate-100 bg-slate-50/50 text-slate-400'}"
					>
						<span
							class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold
								{!isAnswered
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
								? `정답입니다! (+${lastXpGain} XP)`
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
