<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';
	import type { ExamGradeResult } from '#lib/types/exam.ts';
	import OmrPanel from '#lib/components/OmrPanel.svelte';
	import QuestionCard from '#lib/components/QuestionCard.svelte';
	import ExamResultView from '#lib/components/ExamResultView.svelte';
	import { formatTimer } from '#lib/utils/format.ts';
	import {
		clearExamDraft,
		loadExamDraft,
		saveExamAttempt,
		saveExamDraft
	} from '#lib/utils/storage.ts';

	let { data, form }: PageProps = $props();

	let answers = $state<Record<string, number>>({});
	let flagged = $state<string[]>([]);
	let startedAt = $state<number>(Date.now());
	let activeIndex = $state<number>(0);
	let viewMode = $state<'all' | 'single'>('all');
	let remainingSeconds = $state<number>(0);
	let hydrated = $state(false);
	let isSubmitting = $state(false);
	let autoSubmittedFlag = $state(false);
	let showSubmitModal = $state(false);
	let showMobileOmr = $state(false);
	let hasTriggeredAutoSubmit = $state(false);
	let lastSavedText = $state<string | null>(null);

	let submitFormEl = $state<HTMLFormElement | null>(null);

	// Derived progress metrics
	let totalQuestions = $derived(data.exam.questions.length);
	let answeredCount = $derived(
		data.exam.questions.filter((q) => typeof answers[q.id] === 'number').length
	);
	let unansweredCount = $derived(totalQuestions - answeredCount);
	let progressPercent = $derived(
		totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0
	);
	let elapsedSeconds = $derived(
		Math.max(0, Math.min(data.exam.durationSeconds, data.exam.durationSeconds - remainingSeconds))
	);
	let timerUrgency = $derived<'normal' | 'warning' | 'critical'>(
		remainingSeconds <= 20 ? 'critical' : remainingSeconds <= 60 ? 'warning' : 'normal'
	);
	let serializedAnswers = $derived(JSON.stringify(answers));
	let currentQuestion = $derived(data.exam.questions[activeIndex] ?? data.exam.questions[0]);

	function persistDraft() {
		if (!hydrated) return;
		saveExamDraft({
			examId: data.exam.id,
			answers: { ...answers },
			flagged: [...flagged],
			startedAt,
			currentQuestionIndex: activeIndex
		});
		const now = new Date();
		lastSavedText = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} 자동 저장됨`;
	}

	// Restore or initialize localStorage draft for the current exam
	$effect(() => {
		const examId = data.exam.id;
		const durationSeconds = data.exam.durationSeconds;

		const existingDraft = loadExamDraft(examId);
		if (existingDraft) {
			answers = { ...existingDraft.answers };
			flagged = [...existingDraft.flagged];
			startedAt = existingDraft.startedAt;
			activeIndex = Math.min(
				Math.max(0, existingDraft.currentQuestionIndex),
				Math.max(0, data.exam.questions.length - 1)
			);
			const diffMs = existingDraft.startedAt + durationSeconds * 1000 - Date.now();
			remainingSeconds = Math.max(0, Math.ceil(diffMs / 1000));
		} else {
			const now = Date.now();
			answers = {};
			flagged = [];
			startedAt = now;
			activeIndex = 0;
			remainingSeconds = durationSeconds;
			saveExamDraft({
				examId,
				answers: {},
				flagged: [],
				startedAt: now,
				currentQuestionIndex: 0
			});
		}

		hasTriggeredAutoSubmit = false;
		autoSubmittedFlag = false;
		isSubmitting = false;
		hydrated = true;
	});

	// Real-time drift-free countdown timer & zero-confirmation auto-submit
	$effect(() => {
		if (!hydrated || form?.graded) return;

		const deadlineMs = startedAt + data.exam.durationSeconds * 1000;

		const checkTimer = () => {
			const left = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
			remainingSeconds = left;

			if (left <= 0 && !hasTriggeredAutoSubmit && !isSubmitting) {
				hasTriggeredAutoSubmit = true;
				autoSubmittedFlag = true;
				showSubmitModal = false;
				tick().then(() => {
					submitFormEl?.requestSubmit();
				});
			}
		};

		checkTimer();
		const intervalId = window.setInterval(checkTimer, 250);

		return () => {
			window.clearInterval(intervalId);
		};
	});

	function selectChoice(questionId: string, questionIndex: number, choiceIndex: number) {
		answers = { ...answers, [questionId]: choiceIndex };
		activeIndex = questionIndex;
		persistDraft();
	}

	function toggleFlag(questionId: string) {
		if (flagged.includes(questionId)) {
			flagged = flagged.filter((id) => id !== questionId);
		} else {
			flagged = [...flagged, questionId];
		}
		persistDraft();
	}

	function jumpToQuestion(index: number) {
		activeIndex = index;
		persistDraft();
		if (viewMode === 'all') {
			const target = document.getElementById(`question-${index + 1}`);
			target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		} else {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	function jumpToNextUnanswered() {
		const len = data.exam.questions.length;
		for (let offset = 1; offset <= len; offset++) {
			const candidateIdx = (activeIndex + offset) % len;
			const q = data.exam.questions[candidateIdx];
			if (typeof answers[q.id] !== 'number') {
				jumpToQuestion(candidateIdx);
				return;
			}
		}
	}

	function openSubmitModal() {
		if (isSubmitting) return;
		autoSubmittedFlag = false;
		showSubmitModal = true;
	}

	function confirmManualSubmit() {
		if (isSubmitting) return;
		showSubmitModal = false;
		autoSubmittedFlag = false;
		tick().then(() => {
			submitFormEl?.requestSubmit();
		});
	}

	function handleKeydown(event: KeyboardEvent) {
		if (showSubmitModal) {
			if (event.key === 'Escape') {
				showSubmitModal = false;
			}
			return;
		}
		if (form?.graded || isSubmitting) return;
		const tag = (event.target as HTMLElement | null)?.tagName;
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

		if (viewMode === 'single' && currentQuestion) {
			if (event.key >= '1' && event.key <= '4') {
				const idx = Number(event.key) - 1;
				selectChoice(currentQuestion.id, activeIndex, idx);
			} else if (event.key === 'ArrowRight' && activeIndex < totalQuestions - 1) {
				jumpToQuestion(activeIndex + 1);
			} else if (event.key === 'ArrowLeft' && activeIndex > 0) {
				jumpToQuestion(activeIndex - 1);
			}
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<svelte:head>
	<title>{data.exam.title} | EXAMSHEET</title>
	<meta name="description" content={data.exam.description} />
</svelte:head>

{#if form?.graded}
	<!-- Progressive enhancement fallback if submitted without JS redirect -->
	<div class="min-h-screen bg-slate-50">
		<ExamResultView result={form.graded} />
	</div>
{:else}
	<div class="min-h-screen bg-slate-50 pb-28 lg:pb-16">
		<!-- Sticky Top Exam Header -->
		<header
			class="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-xs"
		>
			<div class="mx-auto max-w-6xl px-3.5 py-2.5 sm:px-6 sm:py-3">
				<div class="flex items-center justify-between gap-2 sm:gap-3">
					<!-- Left: Back + Exam Title -->
					<div class="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
						<a
							href="/"
							title="시험 목록으로 이동 (현재 답안은 자동 저장됩니다)"
							class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
							aria-label="시험 목록으로 이동"
						>
							<svg
								class="h-4 w-4"
								viewBox="0 0 20 20"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								aria-hidden="true"
							>
								<path stroke-linecap="round" stroke-linejoin="round" d="M12.5 5l-5 5 5 5" />
							</svg>
						</a>
						<div class="min-w-0 flex-1">
							<h1 class="truncate text-sm sm:text-base font-bold tracking-tight text-slate-900">
								{data.exam.title}
							</h1>
							<p class="hidden sm:block text-xs text-slate-500">
								{data.exam.category} · {totalQuestions}문항 · 합격 기준 {data.exam.passingScore}점
							</p>
						</div>
					</div>

					<!-- Right: Countdown Timer + Progress + Submit Button -->
					<div class="flex shrink-0 items-center gap-2 sm:gap-4">
						<!-- Desktop Progress Bar -->
						<div class="hidden md:flex items-center gap-3">
							<div class="w-36">
								<div class="flex items-center justify-between text-[11px] font-medium">
									<span class="text-slate-500">진행률</span>
									<span class="font-mono font-semibold tabular-nums text-slate-800">
										{answeredCount}/{totalQuestions} 완료
									</span>
								</div>
								<div
									class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
									role="progressbar"
									aria-valuenow={answeredCount}
									aria-valuemin={0}
									aria-valuemax={totalQuestions}
									aria-label="풀이 진행률"
								>
									<div
										class="h-full rounded-full bg-slate-900 transition-all duration-300"
										style="width: {progressPercent}%"
									></div>
								</div>
							</div>
						</div>

						<!-- Live Countdown Timer -->
						<div
							id="exam-timer"
							role="timer"
							aria-live="off"
							aria-label="남은 시간 {formatTimer(hydrated ? remainingSeconds : data.exam.durationSeconds)}"
							class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold tabular-nums transition-colors {timerUrgency ===
							'critical'
								? 'border-rose-200 bg-rose-50 text-rose-700'
								: timerUrgency === 'warning'
									? 'border-amber-200 bg-amber-50 text-amber-800'
									: 'border-slate-200 bg-slate-50 text-slate-900'}"
						>
							<svg
								class="h-4 w-4 shrink-0"
								viewBox="0 0 20 20"
								fill="none"
								stroke="currentColor"
								stroke-width="1.8"
								aria-hidden="true"
							>
								<circle cx="10" cy="10" r="7.25" />
								<path stroke-linecap="round" stroke-linejoin="round" d="M10 6v4l2.5 1.5" />
							</svg>
							<span>{formatTimer(hydrated ? remainingSeconds : data.exam.durationSeconds)}</span>
						</div>

						<!-- Submit CTA -->
						<button
							id="header-submit-btn"
							type="button"
							disabled={isSubmitting}
							onclick={openSubmitModal}
							class="rounded-xl bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
						>
							{isSubmitting ? '채점 중...' : '제출하기'}
						</button>
					</div>
				</div>

				<!-- Mobile Progress Bar -->
				<div class="mt-2.5 md:hidden">
					<div class="flex items-center justify-between text-[11px] font-medium">
						<span class="text-slate-500">풀이 진행률</span>
						<span class="font-mono font-semibold tabular-nums text-slate-800">
							{answeredCount}/{totalQuestions} 완료 ({progressPercent}%)
						</span>
					</div>
					<div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
						<div
							class="h-full rounded-full bg-slate-900 transition-all duration-300"
							style="width: {progressPercent}%"
						></div>
					</div>
				</div>
			</div>
		</header>

		<!-- Error Banner if Form Action failed -->
		{#if form?.message}
			<div class="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
				<div
					role="alert"
					class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
				>
					{form.message}
				</div>
			</div>
		{/if}

		<!-- Main Exam Body + Right/Bottom OMR -->
		<main class="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
			<!-- Toolbar: View Mode Toggle + Auto-save Status -->
			<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
				<div
					class="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium shadow-2xs"
					role="group"
					aria-label="문제 보기 방식"
				>
					<button
						type="button"
						onclick={() => (viewMode = 'all')}
						class="rounded-lg px-3 py-1.5 transition-colors cursor-pointer {viewMode === 'all'
							? 'bg-slate-900 text-white'
							: 'text-slate-600 hover:text-slate-900'}"
					>
						전체 시험지 보기
					</button>
					<button
						type="button"
						onclick={() => (viewMode = 'single')}
						class="rounded-lg px-3 py-1.5 transition-colors cursor-pointer {viewMode === 'single'
							? 'bg-slate-900 text-white'
							: 'text-slate-600 hover:text-slate-900'}"
					>
						한 문항씩 집중 보기
					</button>
				</div>

				<div class="flex items-center gap-2 text-xs text-slate-500">
					<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
					<span>{lastSavedText ?? '선택 시 자동 임시 저장됩니다'}</span>
				</div>
			</div>

			<!-- Two-column layout: Questions Left, OMR Right (Mobile: Questions Top, OMR Bottom) -->
			<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]">
				<!-- Question Sheet Column -->
				<section aria-label="시험 문제 영역" class="space-y-5">
					{#if viewMode === 'all'}
						{#each data.exam.questions as question, index (question.id)}
							<QuestionCard
								{question}
								{totalQuestions}
								selectedIndex={answers[question.id]}
								isFlagged={flagged.includes(question.id)}
								isActive={activeIndex === index}
								onSelectChoice={(choiceIdx) => selectChoice(question.id, index, choiceIdx)}
								onToggleFlag={() => toggleFlag(question.id)}
								onFocus={() => {
									activeIndex = index;
								}}
							/>
						{/each}
					{:else if currentQuestion}
						<QuestionCard
							question={currentQuestion}
							{totalQuestions}
							selectedIndex={answers[currentQuestion.id]}
							isFlagged={flagged.includes(currentQuestion.id)}
							isActive={true}
							onSelectChoice={(choiceIdx) =>
								selectChoice(currentQuestion.id, activeIndex, choiceIdx)}
							onToggleFlag={() => toggleFlag(currentQuestion.id)}
						/>

						<!-- Prev / Next Navigation for Focus Mode -->
						<div class="flex items-center justify-between pt-1">
							<button
								type="button"
								disabled={activeIndex === 0}
								onclick={() => jumpToQuestion(activeIndex - 1)}
								class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
							>
								<svg
									class="h-4 w-4"
									viewBox="0 0 20 20"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									aria-hidden="true"
								>
									<path stroke-linecap="round" stroke-linejoin="round" d="M12.5 5l-5 5 5 5" />
								</svg>
								이전 문항
							</button>

							<span class="hidden sm:inline text-xs text-slate-400">
								단축키: 1~4 선택 · ←/→ 이동
							</span>

							{#if activeIndex < totalQuestions - 1}
								<button
									type="button"
									onclick={() => jumpToQuestion(activeIndex + 1)}
									class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
								>
									다음 문항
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
								</button>
							{:else}
								<button
									type="button"
									onclick={openSubmitModal}
									class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
								>
									답안지 제출하기
								</button>
							{/if}
						</div>
					{/if}
				</section>

				<!-- Right Sticky OMR Panel (Desktop) -->
				<div class="hidden lg:block lg:sticky lg:top-24">
					<OmrPanel
						questions={data.exam.questions}
						{answers}
						{flagged}
						{activeIndex}
						onSelectQuestion={jumpToQuestion}
						onJumpToUnanswered={jumpToNextUnanswered}
						onRequestSubmit={openSubmitModal}
						{isSubmitting}
					/>
				</div>
			</div>
		</main>

		<!-- Mobile Sticky Bottom Action Bar -->
		<div
			class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-xs lg:hidden"
		>
			<div class="mx-auto flex max-w-xl items-center gap-2">
				<button
					type="button"
					onclick={() => (showMobileOmr = true)}
					class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-900 active:scale-95 cursor-pointer"
				>
					<span>OMR</span>
					<span class="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white">
						{answeredCount}/{totalQuestions}
					</span>
				</button>

				{#if viewMode === 'single'}
					<button
						type="button"
						disabled={activeIndex === 0}
						onclick={() => jumpToQuestion(activeIndex - 1)}
						class="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 active:scale-95 cursor-pointer"
					>
						← 이전
					</button>
					{#if activeIndex < totalQuestions - 1}
						<button
							type="button"
							onclick={() => jumpToQuestion(activeIndex + 1)}
							class="flex-1 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white active:scale-95 cursor-pointer"
						>
							다음 →
						</button>
					{:else}
						<button
							type="button"
							disabled={isSubmitting}
							onclick={openSubmitModal}
							class="flex-1 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white active:scale-95 cursor-pointer"
						>
							제출하기
						</button>
					{/if}
				{:else}
					{#if unansweredCount > 0}
						<button
							type="button"
							onclick={jumpToNextUnanswered}
							class="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 active:scale-95 cursor-pointer"
						>
							미풀이 이동 ({unansweredCount})
						</button>
					{:else}
						<span
							class="flex-1 rounded-xl bg-emerald-50 px-3 py-2.5 text-center text-xs font-semibold text-emerald-700"
						>
							전체 풀이 완료 ✓
						</span>
					{/if}
					<button
						type="button"
						disabled={isSubmitting}
						onclick={openSubmitModal}
						class="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white active:scale-95 cursor-pointer"
					>
						제출
					</button>
				{/if}
			</div>
		</div>

		<!-- Mobile Slide-up OMR Bottom Sheet -->
		{#if showMobileOmr}
			<div
				class="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/45 backdrop-blur-[1px] lg:hidden"
				role="dialog"
				aria-modal="true"
				aria-label="모바일 OMR 답안 표기란"
			>
				<button
					type="button"
					aria-label="OMR 닫기"
					onclick={() => (showMobileOmr = false)}
					class="flex-1 cursor-default"
				></button>
				<div
					class="max-h-[84vh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
				>
					<div class="mb-2 flex items-center justify-between">
						<div class="mx-auto h-1 w-10 rounded-full bg-slate-300"></div>
					</div>
					<div class="mb-2 flex justify-end">
						<button
							type="button"
							onclick={() => (showMobileOmr = false)}
							class="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
						>
							닫기 ✕
						</button>
					</div>
					<OmrPanel
						questions={data.exam.questions}
						{answers}
						{flagged}
						{activeIndex}
						onSelectQuestion={(idx) => {
							showMobileOmr = false;
							jumpToQuestion(idx);
						}}
						onJumpToUnanswered={() => {
							showMobileOmr = false;
							jumpToNextUnanswered();
						}}
						onRequestSubmit={() => {
							showMobileOmr = false;
							openSubmitModal();
						}}
						{isSubmitting}
					/>
				</div>
			</div>
		{/if}

		<!-- Hidden SvelteKit Form Action for Server Grading -->
		<form
			bind:this={submitFormEl}
			method="POST"
			action="?/submit"
			class="hidden"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					if (result.type === 'success' && result.data?.graded) {
						const graded = result.data.graded as ExamGradeResult;
						const saved = saveExamAttempt(graded);
						clearExamDraft(data.exam.id);
						await goto(`/exam/${data.exam.id}/result?attempt=${saved.attemptId}`, {
							replaceState: true
						});
						return;
					}
					isSubmitting = false;
					hasTriggeredAutoSubmit = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="answers" value={serializedAnswers} />
			<input type="hidden" name="elapsedSeconds" value={elapsedSeconds} />
			<input type="hidden" name="autoSubmitted" value={autoSubmittedFlag ? 'true' : 'false'} />
		</form>

		<!-- Manual Submit Confirmation Modal (Bypassed completely on auto-submit at 00:00) -->
		{#if showSubmitModal}
			<div
				class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
				role="dialog"
				aria-modal="true"
				aria-labelledby="submit-modal-title"
			>
				<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
					<h2 id="submit-modal-title" class="text-lg font-bold tracking-tight text-slate-900">
						답안지를 제출하시겠습니까?
					</h2>
					<p class="mt-2 text-sm leading-relaxed text-slate-600">
						제출하면 서버에서 즉시 채점이 진행되며, 이후에는 현재 응시 답안을 수정할 수 없습니다.
					</p>

					<div class="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm">
						<div class="flex items-center justify-between">
							<span class="text-slate-500">풀이 완료 문항</span>
							<span class="font-mono font-semibold tabular-nums text-slate-900">
								{answeredCount} / {totalQuestions}문항
							</span>
						</div>
						<div class="mt-2 flex items-center justify-between">
							<span class="text-slate-500">남은 시간</span>
							<span class="font-mono font-semibold tabular-nums text-slate-900">
								{formatTimer(remainingSeconds)}
							</span>
						</div>
						{#if unansweredCount > 0}
							<div
								class="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800"
							>
								아직 풀지 않은 문항이 {unansweredCount}개 있습니다. 미응답 문항은 오답 처리됩니다.
							</div>
						{/if}
					</div>

					<div class="mt-6 flex items-center justify-end gap-2.5">
						<button
							type="button"
							onclick={() => (showSubmitModal = false)}
							class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
						>
							계속 풀기
						</button>
						<button
							id="confirm-submit-btn"
							type="button"
							disabled={isSubmitting}
							onclick={confirmManualSubmit}
							class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
						>
							{isSubmitting ? '채점 중...' : '최종 제출하기'}
						</button>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}
