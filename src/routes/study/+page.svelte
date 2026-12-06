<script lang="ts">
	import type { PageProps } from './$types';
	import type { StudyProgress } from '#lib/types/study.ts';
	import {
		getStudyLevel,
		loadStudyProgress,
		resetStudyProgress,
		saveStudyProgress
	} from '#lib/utils/studyStorage.ts';
	import QuizChallenge from '#lib/components/study/QuizChallenge.svelte';
	import FlashcardDeck from '#lib/components/study/FlashcardDeck.svelte';
	import ChapterSummary from '#lib/components/study/ChapterSummary.svelte';
	import MatchingGame from '#lib/components/study/MatchingGame.svelte';

	let { data }: PageProps = $props();

	type StudyTab = 'quiz' | 'flashcards' | 'summary' | 'matching';

	let activeTab = $state<StudyTab>('quiz');
	let quizChapterTrigger = $state<number | null>(null);
	let quizModeTrigger = $state<'normal' | 'mistakes'>('normal');
	let confirmReset = $state(false);

	let progress = $state<StudyProgress>({
		xp: 0,
		bestCombo: 0,
		totalSolved: 0,
		totalCorrect: 0,
		masteredCardIds: [],
		mistakeQuestionIds: [],
		bestMatchTimeMs: null,
		matchRoundsCleared: 0
	});

	$effect(() => {
		progress = loadStudyProgress();
	});

	let levelInfo = $derived(getStudyLevel(progress.xp));
	let accuracyPercent = $derived(
		progress.totalSolved > 0
			? Math.round((progress.totalCorrect / progress.totalSolved) * 100)
			: 0
	);

	function updateProgress(next: StudyProgress) {
		progress = next;
		saveStudyProgress(next);
	}

	function handleAnswerRecorded(payload: {
		questionId: string;
		isCorrect: boolean;
		combo: number;
		xpEarned: number;
	}) {
		const mistakes = new Set(progress.mistakeQuestionIds);
		if (payload.isCorrect) {
			mistakes.delete(payload.questionId);
		} else {
			mistakes.add(payload.questionId);
		}

		updateProgress({
			...progress,
			xp: progress.xp + payload.xpEarned,
			bestCombo: Math.max(progress.bestCombo, payload.combo),
			totalSolved: progress.totalSolved + 1,
			totalCorrect: progress.totalCorrect + (payload.isCorrect ? 1 : 0),
			mistakeQuestionIds: [...mistakes]
		});
	}

	function handleToggleMastered(cardId: string, mastered: boolean) {
		const set = new Set(progress.masteredCardIds);
		const alreadyHad = set.has(cardId);
		if (mastered) {
			set.add(cardId);
		} else {
			set.delete(cardId);
		}

		const xpBonus = mastered && !alreadyHad ? 15 : 0;
		updateProgress({
			...progress,
			xp: progress.xp + xpBonus,
			masteredCardIds: [...set]
		});
	}

	function handleRoundCleared(elapsedMs: number) {
		const nextBest =
			progress.bestMatchTimeMs === null
				? elapsedMs
				: Math.min(progress.bestMatchTimeMs, elapsedMs);

		updateProgress({
			...progress,
			xp: progress.xp + 40,
			bestMatchTimeMs: nextBest,
			matchRoundsCleared: progress.matchRoundsCleared + 1
		});
	}

	function handlePracticeChapter(chapter: number) {
		quizModeTrigger = 'normal';
		quizChapterTrigger = chapter;
		activeTab = 'quiz';
	}

	function handleOpenMistakes() {
		quizChapterTrigger = null;
		quizModeTrigger = 'mistakes';
		activeTab = 'quiz';
	}

	function handleResetProgress() {
		progress = resetStudyProgress();
		confirmReset = false;
	}
</script>

<svelte:head>
	<title>학습 스튜디오 | EXAMSHEET 디지털영상편집</title>
	<meta
		name="description"
		content="스피드 콤보 퀴즈, 3D 암기 플래시카드, 1~15강 빈칸 요약 노트, 타임어택 짝맞추기 게임으로 쉽고 재미있게 디지털영상편집 기말고사를 준비하세요."
	/>
</svelte:head>

<div class="min-h-screen bg-slate-50">
	<!-- Top Brand Header with Navigation -->
	<header class="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
			<a href="/" class="flex items-center gap-2.5">
				<span
					class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold tracking-tight text-white"
				>
					EX
				</span>
				<div>
					<span class="block text-sm font-bold tracking-tight text-slate-900">EXAMSHEET</span>
					<span class="hidden sm:block text-[11px] text-slate-500">디지털영상편집 학습 플랫폼</span>
				</div>
			</a>

			<nav aria-label="주요 메뉴" class="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 p-1">
				<a
					href="/"
					class="whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
				>
					📝 시험 응시
				</a>
				<a
					href="/study"
					aria-current="page"
					class="whitespace-nowrap rounded-lg bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-2xs"
				>
					🎮 학습 스튜디오
				</a>
			</nav>
		</div>
	</header>

	<main class="mx-auto max-w-5xl px-4 py-6 pb-14 sm:px-6 sm:py-10">
		<!-- Gamified Progress Dashboard Banner -->
		<section
			aria-label="나의 학습 현황"
			class="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
		>
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white"
						>
							Lv.{levelInfo.level}
						</span>
						<span class="text-sm font-bold text-slate-900">{levelInfo.title}</span>
						<span class="font-mono text-xs font-semibold text-emerald-700">
							{progress.xp} XP
						</span>
					</div>
					<h1 class="mt-2 text-2xl font-bold tracking-tight text-slate-900">
						디지털영상편집 학습 스튜디오
					</h1>
					<p class="mt-1 text-sm text-slate-600">
						퀴즈 챌린지, 3D 플래시카드, 빈칸 암기 노트, 짝맞추기 게임으로 1~15강 핵심을 쉽고
						재미있게 마스터하세요.
					</p>
				</div>

				<div class="flex items-center gap-2">
					{#if confirmReset}
						<span class="text-xs text-slate-500">초기화할까요?</span>
						<button
							type="button"
							onclick={handleResetProgress}
							class="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
						>
							확인
						</button>
						<button
							type="button"
							onclick={() => (confirmReset = false)}
							class="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
						>
							취소
						</button>
					{:else}
						<button
							type="button"
							onclick={() => (confirmReset = true)}
							class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
						>
							학습 기록 초기화
						</button>
					{/if}
				</div>
			</div>

			<!-- XP Level Progress Bar -->
			<div class="mt-4">
				<div class="flex items-center justify-between text-[11px] font-medium text-slate-500">
					<span>다음 레벨 진행도</span>
					<span class="font-mono tabular-nums">
						{levelInfo.nextLevelXp > 0
							? `${levelInfo.currentXpInLevel} / ${levelInfo.nextLevelXp} XP`
							: 'MAX LEVEL 달성!'}
					</span>
				</div>
				<div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
					<div
						class="h-full rounded-full bg-slate-900 transition-all duration-300"
						style="width: {levelInfo.percent}%"
					></div>
				</div>
			</div>

			<!-- Quick Stat Chips -->
			<div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3">
					<span class="block text-[11px] font-medium text-slate-500">최고 콤보</span>
					<span class="mt-0.5 block font-mono text-base font-bold tabular-nums text-amber-600">
						🔥 {progress.bestCombo}연속
					</span>
				</div>
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3">
					<span class="block text-[11px] font-medium text-slate-500">퀴즈 정답률</span>
					<span class="mt-0.5 block font-mono text-base font-bold tabular-nums text-slate-900">
						{accuracyPercent}%
						<span class="text-xs font-normal text-slate-400">({progress.totalSolved}문제)</span>
					</span>
				</div>
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3">
					<span class="block text-[11px] font-medium text-slate-500">암기 카드</span>
					<span class="mt-0.5 block font-mono text-base font-bold tabular-nums text-emerald-700">
						{progress.masteredCardIds.length} / {data.flashcards.length}장
					</span>
				</div>
				<button
					type="button"
					onclick={handleOpenMistakes}
					class="rounded-xl border border-rose-100 bg-rose-50/60 px-3.5 py-3 text-left transition-colors hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
				>
					<span class="block text-[11px] font-medium text-rose-700">📕 오답 노트 (클릭)</span>
					<span class="mt-0.5 block font-mono text-base font-bold tabular-nums text-rose-800">
						{progress.mistakeQuestionIds.length}문항
					</span>
				</button>
			</div>
		</section>

		<!-- 4-Mode Tab Switcher -->
		<div
			role="tablist"
			aria-label="학습 모드 선택"
			class="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
		>
			{#each [
				{ id: 'quiz', icon: '⚡', title: '퀴즈 챌린지', sub: '즉시 해설 · 콤보 XP' },
				{ id: 'flashcards', icon: '🃏', title: '암기 플래시카드', sub: `${data.flashcards.length}장 3D 카드` },
				{ id: 'summary', icon: '📖', title: '1~15강 핵심 요약', sub: '빈칸 암기 모드' },
				{ id: 'matching', icon: '🎯', title: '타임어택 짝맞추기', sub: '6쌍 미니게임' }
			] as tab (tab.id)}
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === tab.id}
					onclick={() => {
						activeTab = tab.id as StudyTab;
						if (tab.id !== 'quiz') {
							quizChapterTrigger = null;
							quizModeTrigger = 'normal';
						}
					}}
					class="rounded-2xl border p-4 text-left transition-all cursor-pointer {activeTab ===
					tab.id
						? 'border-slate-900 bg-slate-900 text-white shadow-sm'
						: 'border-slate-200/90 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'}"
				>
					<span class="text-lg" aria-hidden="true">{tab.icon}</span>
					<span class="mt-1.5 block text-sm font-bold">{tab.title}</span>
					<span
						class="mt-0.5 block text-[11px] {activeTab === tab.id
							? 'text-slate-300'
							: 'text-slate-500'}"
					>
						{tab.sub}
					</span>
				</button>
			{/each}
		</div>

		<!-- Active Tab Content -->
		<section class="mt-6">
			{#if activeTab === 'quiz'}
				<QuizChallenge
					questions={data.studyQuestions}
					{progress}
					initialChapterFilter={quizChapterTrigger}
					initialMode={quizModeTrigger}
					onAnswerRecorded={handleAnswerRecorded}
				/>
			{:else if activeTab === 'flashcards'}
				<FlashcardDeck
					flashcards={data.flashcards}
					{progress}
					onToggleMastered={handleToggleMastered}
				/>
			{:else if activeTab === 'summary'}
				<ChapterSummary
					chapters={data.chapters}
					onPracticeChapter={handlePracticeChapter}
				/>
			{:else}
				<MatchingGame
					matchPairs={data.matchPairs}
					{progress}
					onRoundCleared={handleRoundCleared}
				/>
			{/if}
		</section>
	</main>
</div>
