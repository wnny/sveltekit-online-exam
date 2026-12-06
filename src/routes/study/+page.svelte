<script lang="ts">
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	import type { StudyProgress } from '#lib/types/study.ts';
	import {
		getEffectiveStreakCount,
		getStudyLevel,
		loadStudyProgress,
		resetStudyProgress,
		saveStudyProgress,
		touchStudyStreak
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
	let quizQuickTrigger = $state<number | null>(null);
	let flashcardChapterTrigger = $state<number | null>(null);
	let flashcardQuickTrigger = $state<number | null>(null);
	let summaryChapterTrigger = $state<number | null>(null);
	let confirmReset = $state(false);
	let lastQueryString = $state('');

	let progress = $state<StudyProgress>({
		xp: 0,
		streakCount: 0,
		lastStudyDate: null,
		bestCombo: 0,
		totalSolved: 0,
		totalCorrect: 0,
		masteredCardIds: [],
		mistakeQuestionIds: [],
		mistakeCounts: {},
		bestMatchTimeMs: null,
		bestMatchAttempts: null,
		matchRoundsCleared: 0,
		soundEnabled: true
	});

	$effect(() => {
		progress = loadStudyProgress();
	});

	// Deep-link support: /study?mode=summary|flashcard|flashcards|quiz|matching&chapter=1..15&quick=3|5&filter=mistakes
	$effect(() => {
		const qs = page.url.search;
		if (qs === lastQueryString) return;
		lastQueryString = qs;

		const params = page.url.searchParams;
		const modeParam = params.get('mode');
		const chapterParam = Number(params.get('chapter'));
		const validChapter =
			Number.isInteger(chapterParam) && chapterParam >= 1 && chapterParam <= 15
				? chapterParam
				: null;
		const quickParam = Number(params.get('quick'));
		const validQuick = Number.isInteger(quickParam) && quickParam > 0 ? quickParam : null;
		const filterParam = params.get('filter');

		if (modeParam === 'summary') {
			activeTab = 'summary';
			summaryChapterTrigger = validChapter;
		} else if (modeParam === 'flashcard' || modeParam === 'flashcards') {
			activeTab = 'flashcards';
			flashcardChapterTrigger = validChapter;
			flashcardQuickTrigger = validQuick;
		} else if (modeParam === 'matching') {
			activeTab = 'matching';
		} else if (modeParam === 'quiz' || validChapter || validQuick || filterParam === 'mistakes') {
			activeTab = 'quiz';
			quizChapterTrigger = validChapter;
			quizQuickTrigger = validQuick;
			quizModeTrigger = filterParam === 'mistakes' ? 'mistakes' : 'normal';
		}
	});

	let levelInfo = $derived(getStudyLevel(progress.xp));
	let effectiveStreak = $derived(getEffectiveStreakCount(progress));
	let accuracyPercent = $derived(
		progress.totalSolved > 0
			? Math.round((progress.totalCorrect / progress.totalSolved) * 100)
			: 0
	);

	function updateProgress(next: StudyProgress) {
		progress = next;
		saveStudyProgress(next);
	}

	function toggleSound() {
		updateProgress({
			...progress,
			soundEnabled: !progress.soundEnabled
		});
	}

	function handleAnswerRecorded(payload: {
		questionId: string;
		isCorrect: boolean;
		combo: number;
		xpEarned: number;
	}) {
		const mistakes = new Set(progress.mistakeQuestionIds);
		const mistakeCounts = { ...progress.mistakeCounts };

		if (payload.isCorrect) {
			mistakes.delete(payload.questionId);
			delete mistakeCounts[payload.questionId];
		} else {
			mistakes.add(payload.questionId);
			mistakeCounts[payload.questionId] = (mistakeCounts[payload.questionId] ?? 0) + 1;
		}

		const streakUpdate = touchStudyStreak(progress);

		updateProgress({
			...progress,
			...streakUpdate,
			xp: progress.xp + payload.xpEarned,
			bestCombo: Math.max(progress.bestCombo, payload.combo),
			totalSolved: progress.totalSolved + 1,
			totalCorrect: progress.totalCorrect + (payload.isCorrect ? 1 : 0),
			mistakeQuestionIds: [...mistakes],
			mistakeCounts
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

		const xpBonus = mastered && !alreadyHad ? 5 : 0;
		const streakUpdate = mastered ? touchStudyStreak(progress) : {};

		updateProgress({
			...progress,
			...streakUpdate,
			xp: progress.xp + xpBonus,
			masteredCardIds: [...set]
		});
	}

	function handleRoundCleared(elapsedMs: number, attempts: number) {
		const nextBestTime =
			progress.bestMatchTimeMs === null
				? elapsedMs
				: Math.min(progress.bestMatchTimeMs, elapsedMs);
		const nextBestAttempts =
			progress.bestMatchAttempts === null
				? attempts
				: Math.min(progress.bestMatchAttempts, attempts);
		const streakUpdate = touchStudyStreak(progress);

		updateProgress({
			...progress,
			...streakUpdate,
			xp: progress.xp + 20,
			bestMatchTimeMs: nextBestTime,
			bestMatchAttempts: nextBestAttempts,
			matchRoundsCleared: progress.matchRoundsCleared + 1
		});
	}

	function handlePracticeChapter(chapter: number) {
		quizModeTrigger = 'normal';
		quizQuickTrigger = null;
		quizChapterTrigger = chapter;
		activeTab = 'quiz';
	}

	function handleOpenMistakes() {
		quizChapterTrigger = null;
		quizQuickTrigger = null;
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
			class="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs"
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
						<span
							class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold {effectiveStreak >
							0
								? 'border-amber-200 bg-amber-50 text-amber-800'
								: 'border-slate-200 bg-slate-50 text-slate-500'}"
						>
							🔥 {effectiveStreak > 0 ? `${effectiveStreak}일 연속 학습` : '오늘 첫 학습 도전'}
						</span>
					</div>
					<h1 class="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
						디지털영상편집 학습 스튜디오
					</h1>
					<p class="mt-1 text-xs sm:text-sm text-slate-600">
						퀴즈 챌린지, 3D 플래시카드, 빈칸 암기 노트, 타임어택 짝맞추기로 1~15강 핵심을
						마스터하세요.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onclick={toggleSound}
						aria-pressed={progress.soundEnabled}
						class="rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer {progress.soundEnabled
							? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
							: 'border-slate-200 bg-white text-slate-400 hover:text-slate-700'}"
						title="효과음 켜기/끄기"
					>
						{progress.soundEnabled ? '🔊 효과음 ON' : '🔇 음소거'}
					</button>

					{#if confirmReset}
						<span class="text-xs text-slate-500">초기화할까요?</span>
						<button
							type="button"
							onclick={handleResetProgress}
							class="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
						>
							확인
						</button>
						<button
							type="button"
							onclick={() => (confirmReset = false)}
							class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
						>
							취소
						</button>
					{:else}
						<button
							type="button"
							onclick={() => (confirmReset = true)}
							class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
						>
							기록 초기화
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
			<div class="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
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
						<span class="text-xs font-normal text-slate-400">({progress.totalSolved})</span>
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
					<span class="block text-[11px] font-medium text-rose-700">📕 오답 깨부수기</span>
					<span class="mt-0.5 block font-mono text-base font-bold tabular-nums text-rose-800">
						{progress.mistakeQuestionIds.length}문항 →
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
				{ id: 'quiz', icon: '⚡', title: '퀴즈 챌린지', sub: '2단계 힌트 · 콤보 XP' },
				{ id: 'flashcards', icon: '🃏', title: '암기 플래시카드', sub: `${data.flashcards.length}장 3D 카드` },
				{ id: 'summary', icon: '📖', title: '1~15강 핵심 요약', sub: '빈칸 암기 모드' },
				{ id: 'matching', icon: '🎯', title: '타임어택 짝맞추기', sub: '최고 기록 도전' }
			] as tab (tab.id)}
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === tab.id}
					onclick={() => {
						activeTab = tab.id as StudyTab;
						if (tab.id !== 'quiz') {
							quizChapterTrigger = null;
							quizQuickTrigger = null;
							quizModeTrigger = 'normal';
						}
					}}
					class="rounded-2xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer {activeTab ===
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
					chapters={data.chapters}
					{progress}
					initialChapterFilter={quizChapterTrigger}
					initialMode={quizModeTrigger}
					initialQuickCount={quizQuickTrigger}
					onAnswerRecorded={handleAnswerRecorded}
				/>
			{:else if activeTab === 'flashcards'}
				<FlashcardDeck
					flashcards={data.flashcards}
					{progress}
					initialChapter={flashcardChapterTrigger}
					initialQuickCount={flashcardQuickTrigger}
					onToggleMastered={handleToggleMastered}
				/>
			{:else if activeTab === 'summary'}
				<ChapterSummary
					chapters={data.chapters}
					initialChapter={summaryChapterTrigger}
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
