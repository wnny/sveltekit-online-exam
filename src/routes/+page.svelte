<script lang="ts">
	import type { PageProps } from './$types';
	import type { ExamAttemptRecord, ExamDraft } from '#lib/types/exam.ts';
	import {
		clearExamDraft,
		clearExamHistory,
		getBestStatsMap,
		loadExamDraft,
		loadExamHistory,
		type ExamBestStats
	} from '#lib/utils/storage.ts';
	import { formatDurationKorean, formatSubmittedAt } from '#lib/utils/format.ts';
	import type { StudyProgress } from '#lib/types/study.ts';
	import {
		getEffectiveStreakCount,
		getStudyLevel,
		loadStudyProgress
	} from '#lib/utils/studyStorage.ts';

	let { data }: PageProps = $props();

	let bestStats = $state<Record<string, ExamBestStats>>({});
	let drafts = $state<Record<string, ExamDraft>>({});
	let history = $state<ExamAttemptRecord[]>([]);
	let studyProgress = $state<StudyProgress | null>(null);
	let hydrated = $state(false);
	let confirmClearHistory = $state(false);

	let levelInfo = $derived(getStudyLevel(studyProgress?.xp ?? 0));
	let effectiveStreak = $derived(studyProgress ? getEffectiveStreakCount(studyProgress) : 0);
	let masteredSet = $derived(new Set(studyProgress?.masteredCardIds ?? []));
	let dailyUnmasteredCards = $derived.by(() => {
		const unmastered = data.flashcardPreviews.filter((c) => !masteredSet.has(c.id));
		return unmastered.slice(0, 5);
	});
	let remainingUnmasteredCount = $derived(
		data.flashcardPreviews.filter((c) => !masteredSet.has(c.id)).length
	);

	function refreshLocalData() {
		bestStats = getBestStatsMap();
		history = loadExamHistory();
		studyProgress = loadStudyProgress();
		const nextDrafts: Record<string, ExamDraft> = {};
		for (const exam of data.exams) {
			const draft = loadExamDraft(exam.id);
			if (draft) {
				nextDrafts[exam.id] = draft;
			}
		}
		drafts = nextDrafts;
		hydrated = true;
	}

	$effect(() => {
		refreshLocalData();
	});

	function handleRestartExam(examId: string) {
		clearExamDraft(examId);
		refreshLocalData();
	}

	function handleClearHistory() {
		clearExamHistory();
		confirmClearHistory = false;
		refreshLocalData();
	}
</script>

<svelte:head>
	<title>EXAMSHEET | 디지털영상편집 온라인 시험 · 학습 스튜디오</title>
	<meta
		name="description"
		content="디지털영상편집 기출복원·연습문제·예상 모의고사 서버 채점과 콤보 퀴즈, 3D 플래시카드, 빈칸 요약 노트를 제공하는 학습 플랫폼"
	/>
</svelte:head>

<div class="min-h-screen bg-slate-50">
	<!-- Top Brand Header -->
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
					aria-current="page"
					class="whitespace-nowrap rounded-lg bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-2xs"
				>
					📝 시험 응시
				</a>
				<a
					href="/study"
					class="whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
				>
					🎮 학습 스튜디오
				</a>
			</nav>
		</div>
	</header>

	<main class="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
		<!-- Compact Streak & Level Dashboard Card -->
		<section
			aria-label="나의 학습 스트릭 및 레벨"
			class="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-wrap items-center gap-2">
					<span
						class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold {effectiveStreak >
						0
							? 'border-amber-200 bg-amber-50 text-amber-800'
							: 'border-slate-200 bg-slate-50 text-slate-600'}"
					>
						🔥 {effectiveStreak > 0 ? `${effectiveStreak}일 연속` : '0일 연속'}
					</span>
					<span
						class="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white"
					>
						Lv.{levelInfo.level}
					</span>
					<span class="text-sm font-bold text-slate-900">{levelInfo.title}</span>
					<span class="font-mono text-xs font-semibold text-emerald-700">
						{studyProgress?.xp ?? 0} XP
					</span>
				</div>

				<div class="flex items-center gap-3 text-xs text-slate-500">
					<span>
						암기 카드 <strong class="font-mono text-slate-900"
							>{studyProgress?.masteredCardIds.length ?? 0}/{data.flashcardPreviews.length}</strong
						>
					</span>
					<span class="text-slate-300">|</span>
					<a href="/study?mode=quiz&filter=mistakes" class="hover:text-slate-900">
						오답 노트 <strong class="font-mono text-rose-700"
							>{studyProgress?.mistakeQuestionIds.length ?? 0}</strong
						>
					</a>
				</div>
			</div>

			<div class="mt-3">
				<div class="flex items-center justify-between text-[11px] text-slate-500">
					<span>레벨업 진행도</span>
					<span class="font-mono tabular-nums">
						{levelInfo.nextLevelXp > 0
							? `${levelInfo.currentXpInLevel} / ${levelInfo.nextLevelXp} XP`
							: 'MAX LEVEL'}
					</span>
				</div>
				<div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
					<div
						class="h-full rounded-full bg-slate-900 transition-all duration-300"
						style="width: {levelInfo.percent}%"
					></div>
				</div>
			</div>
		</section>

		<!-- Today's 3-Minute Quick Study Section -->
		<section
			aria-label="오늘의 3분 퀵 학습"
			class="mt-5 rounded-2xl border border-slate-900 bg-slate-900 p-5 sm:p-6 text-white shadow-xs"
		>
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div>
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
					>
						⚡ 오늘의 3분 퀵 학습
					</span>
					<h2 class="mt-2 text-lg sm:text-xl font-bold tracking-tight">
						자투리 시간에 핵심 카드 5장 + 퀴즈 3문제로 가볍게!
					</h2>
					<p class="mt-1 text-xs sm:text-sm text-slate-300">
						{#if remainingUnmasteredCount > 0}
							아직 암기하지 않은 플래시카드 {remainingUnmasteredCount}장 중 오늘의 5장을 자동
							추출했습니다.
						{:else}
							🎉 모든 플래시카드 50장을 암기했습니다! 3문제 퀵 퀴즈로 실력을 점검해 보세요.
						{/if}
					</p>
				</div>

				<a
					href="/study"
					class="text-xs font-semibold text-slate-300 underline underline-offset-4 hover:text-white"
				>
					학습 스튜디오 전체 보기 →
				</a>
			</div>

			{#if dailyUnmasteredCards.length > 0}
				<div class="mt-4 flex flex-wrap gap-1.5">
					{#each dailyUnmasteredCards as card (card.id)}
						<span
							class="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-100"
						>
							<span class="font-mono text-emerald-300">{card.chapter}강</span>
							<span class="max-w-[160px] truncate">{card.front}</span>
						</span>
					{/each}
				</div>
			{/if}

			<div class="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
				<a
					href="/study?mode=flashcards&quick=5"
					class="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-xs sm:text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
				>
					🃏 미암기 플래시카드 5장 바로 시작
				</a>
				<a
					href="/study?mode=quiz&quick=3"
					class="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-white/20"
				>
					⚡ 3문제 퀵 퀴즈 바로 풀기 (총 {data.totalQuizQuestions}문항 풀)
				</a>
			</div>
		</section>

		<!-- Intro Header -->
		<section class="mt-9 max-w-2xl">
			<h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
				실전 온라인 시험 응시
			</h1>
			<p class="mt-1.5 text-sm leading-relaxed text-slate-600">
				모든 문제는 서버에서 정답과 해설을 제외한 채 안전하게 출제되며, 제출 시 서버에서 즉시
				채점됩니다.
			</p>
		</section>

		<!-- Exam Cards Grid -->
		<section aria-label="응시 가능한 시험 목록" class="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
			{#each data.exams as exam (exam.id)}
				{@const stats = bestStats[exam.id]}
				{@const draft = drafts[exam.id]}
				{@const draftAnsweredCount = draft ? Object.keys(draft.answers).length : 0}
				<article
					class="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
				>
					<div>
						<!-- Top Metadata & Best Score Badge -->
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<span
									class="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
								>
									{exam.category}
								</span>
								<span class="text-xs font-medium text-slate-400">{exam.difficulty}</span>
							</div>

							<!-- Best Score Badge from localStorage -->
							{#if hydrated && stats}
								<span
									class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums {stats.bestPassed
										? 'border-emerald-200 bg-emerald-50 text-emerald-800'
										: 'border-amber-200 bg-amber-50 text-amber-800'}"
								>
									<svg
										class="h-3.5 w-3.5"
										viewBox="0 0 20 20"
										fill="currentColor"
										aria-hidden="true"
									>
										<path
											fill-rule="evenodd"
											d="M10 1a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L10 13.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L2.82 7.124a.75.75 0 01.416-1.28l4.21-.611L9.327 1.42A.75.75 0 0110 1z"
											clip-rule="evenodd"
										/>
									</svg>
									최고 {stats.bestScore}점
								</span>
							{:else}
								<span
									class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-500"
								>
									미응시
								</span>
							{/if}
						</div>

						<!-- Title & Description -->
						<h2 class="mt-4 text-xl font-bold tracking-tight text-slate-900">
							{exam.title}
						</h2>
						<p class="mt-1 text-xs font-medium text-slate-500">{exam.subtitle}</p>
						<p class="mt-3 text-sm leading-relaxed text-slate-600">
							{exam.description}
						</p>

						<!-- Exam Spec Row -->
						<dl
							class="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-center"
						>
							<div>
								<dt class="text-[11px] font-medium text-slate-500">제한 시간</dt>
								<dd class="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
									{formatDurationKorean(exam.durationSeconds)}
								</dd>
							</div>
							<div class="border-x border-slate-200/70">
								<dt class="text-[11px] font-medium text-slate-500">문항 수</dt>
								<dd class="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
									{exam.questionCount}문항
								</dd>
							</div>
							<div>
								<dt class="text-[11px] font-medium text-slate-500">합격 기준</dt>
								<dd class="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
									{exam.passingScore}점 이상
								</dd>
							</div>
						</dl>
					</div>

					<!-- Card Footer Actions -->
					<div class="mt-6 border-t border-slate-100 pt-4">
						{#if hydrated && draft}
							<div
								class="mb-3 flex items-center justify-between rounded-lg bg-slate-100/80 px-3 py-2 text-xs text-slate-700"
							>
								<span class="font-medium">
									진행 중인 답안이 있습니다 ({draftAnsweredCount}/{exam.questionCount} 완료)
								</span>
								<button
									type="button"
									onclick={() => handleRestartExam(exam.id)}
									class="font-medium text-slate-500 underline underline-offset-2 hover:text-slate-900 cursor-pointer"
								>
									초기화
								</button>
							</div>
						{/if}

						<div class="flex items-center gap-2.5">
							<a
								id="start-exam-{exam.id}"
								href="/exam/{exam.id}"
								class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
							>
								{hydrated && draft ? '이어서 응시하기' : '시험 시작하기'}
								<svg
									class="h-4 w-4"
									viewBox="0 0 20 20"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									aria-hidden="true"
								>
									<path stroke-linecap="round" stroke-linejoin="round" d="M7.5 5l5 5-5 5" />
								</svg>
							</a>

							{#if hydrated && stats}
								<a
									href="/exam/{exam.id}/result?attempt={stats.latestAttemptId}"
									class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
								>
									최근 결과
								</a>
							{/if}
						</div>
					</div>
				</article>
			{/each}
		</section>

		<!-- Past Exam History & Wrong Answers Section -->
		{#if hydrated && history.length > 0}
			<section aria-label="최근 응시 이력" class="mt-12">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 class="text-lg font-bold tracking-tight text-slate-900">최근 응시 이력 및 오답 확인</h2>
						<p class="mt-0.5 text-xs text-slate-500">
							이전 응시 기록의 점수, 오답 문항, 해설을 언제든 다시 확인할 수 있습니다.
						</p>
					</div>

					{#if confirmClearHistory}
						<div class="flex items-center gap-2">
							<span class="text-xs text-slate-600">모든 기록을 삭제할까요?</span>
							<button
								type="button"
								onclick={handleClearHistory}
								class="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
							>
								삭제
							</button>
							<button
								type="button"
								onclick={() => (confirmClearHistory = false)}
								class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
							>
								취소
							</button>
						</div>
					{:else}
						<button
							type="button"
							onclick={() => (confirmClearHistory = true)}
							class="text-xs font-medium text-slate-400 transition-colors hover:text-slate-700 cursor-pointer"
						>
							이력 초기화
						</button>
					{/if}
				</div>

				<div class="mt-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
					<div class="divide-y divide-slate-100">
						{#each history.slice(0, 8) as record (record.attemptId)}
							{@const wrongCount = record.totalQuestions - record.correctCount}
							<div
								class="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70"
							>
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-2">
										<span
											class="rounded-full px-2 py-0.5 text-[11px] font-semibold {record.passed
												? 'bg-emerald-50 text-emerald-700'
												: 'bg-rose-50 text-rose-700'}"
										>
											{record.passed ? '합격' : '불합격'}
										</span>
										<h3 class="truncate text-sm font-semibold text-slate-900">
											{record.examTitle}
										</h3>
										{#if record.autoSubmitted}
											<span class="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
												자동 제출
											</span>
										{/if}
									</div>
									<p class="mt-1 font-mono text-xs text-slate-500">
										{formatSubmittedAt(record.submittedAt)} · 소요 {formatDurationKorean(
											record.elapsedSeconds
										)}
										{#if wrongCount > 0}
											· 오답 {wrongCount}문항
										{/if}
									</p>
								</div>

								<div class="flex items-center gap-4">
									<div class="text-right">
										<p class="font-mono text-base font-bold tabular-nums text-slate-900">
											{record.score}점
										</p>
										<p class="font-mono text-[11px] text-slate-400">
											{record.correctCount}/{record.totalQuestions} 정답
										</p>
									</div>
									<a
										href="/exam/{record.examId}/result?attempt={record.attemptId}"
										class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
									>
										정오표 보기
									</a>
								</div>
							</div>
						{/each}
					</div>
				</div>
			</section>
		{/if}
	</main>
</div>
