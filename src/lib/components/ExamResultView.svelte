<script lang="ts">
	import type { ExamGradeResult } from '#lib/types/exam.ts';
	import {
		CHOICE_LABELS,
		CHOICE_NUMBERS,
		formatDurationKorean,
		formatSubmittedAt
	} from '#lib/utils/format.ts';
	import { clearExamDraft } from '#lib/utils/storage.ts';
	import { goto } from '$app/navigation';

	interface Props {
		result: ExamGradeResult;
	}

	let { result }: Props = $props();

	type FilterMode = 'all' | 'wrong' | 'correct';
	let filter = $state<FilterMode>('all');

	let wrongCount = $derived(result.totalQuestions - result.correctCount);
	let filteredResults = $derived.by(() => {
		if (filter === 'wrong') return result.results.filter((r) => !r.isCorrect);
		if (filter === 'correct') return result.results.filter((r) => r.isCorrect);
		return result.results;
	});

	function handleRetake() {
		clearExamDraft(result.examId);
		goto(`/exam/${result.examId}`);
	}
</script>

<div class="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
	<!-- Top Navigation -->
	<div class="mb-6 flex items-center justify-between">
		<a
			href="/"
			class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
		>
			<svg
				class="h-4 w-4"
				viewBox="0 0 20 20"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				aria-hidden="true"
			>
				<path stroke-linecap="round" stroke-linejoin="round" d="M12.5 5l-5 5 5 5" />
			</svg>
			시험 목록으로 돌아가기
		</a>
		<span class="font-mono text-xs text-slate-400">
			{formatSubmittedAt(result.submittedAt)}
		</span>
	</div>

	<!-- Score Report Sheet -->
	<section
		aria-label="채점 결과 요약"
		class="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
	>
		<div class="border-b border-slate-100 px-6 py-6 sm:px-8 sm:py-7">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<span class="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
							{result.examCategory}
						</span>
						{#if result.autoSubmitted}
							<span
								class="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 border border-amber-200/70"
							>
								제한 시간 만료 · 자동 제출
							</span>
						{/if}
					</div>
					<h1 class="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
						{result.examTitle}
					</h1>
					<p class="mt-1 text-sm text-slate-500">
						서버 채점 결과 및 문항별 정오표입니다. 응시 이력은 브라우저에 자동 저장되었습니다.
					</p>
				</div>

				<!-- Pass / Fail Stamp -->
				<div
					class="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold tracking-wide {result.passed
						? 'border-emerald-200 bg-emerald-50 text-emerald-800'
						: 'border-rose-200 bg-rose-50 text-rose-800'}"
				>
					{#if result.passed}
						<svg class="h-4.5 w-4.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path
								fill-rule="evenodd"
								d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
								clip-rule="evenodd"
							/>
						</svg>
						합격 (PASS)
					{:else}
						<svg class="h-4.5 w-4.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path
								fill-rule="evenodd"
								d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
								clip-rule="evenodd"
							/>
						</svg>
						불합격 (FAIL)
					{/if}
				</div>
			</div>

			<!-- Key Metrics Grid -->
			<div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
					<p class="text-xs font-medium text-slate-500">최종 점수</p>
					<p class="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-900">
						{result.score}<span class="ml-0.5 text-sm font-medium text-slate-400">점</span>
					</p>
				</div>
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
					<p class="text-xs font-medium text-slate-500">정답 문항</p>
					<p class="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-900">
						{result.correctCount}<span class="ml-0.5 text-sm font-medium text-slate-400"
							>/{result.totalQuestions}</span
						>
					</p>
				</div>
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
					<p class="text-xs font-medium text-slate-500">합격 기준</p>
					<p class="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-700">
						{result.passingScore}<span class="ml-0.5 text-sm font-medium text-slate-400">점 이상</span>
					</p>
				</div>
				<div class="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
					<p class="text-xs font-medium text-slate-500">소요 시간</p>
					<p class="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-700 leading-8">
						{formatDurationKorean(result.elapsedSeconds)}
					</p>
				</div>
			</div>

			<!-- Visual Score Progress Bar with Passing Marker -->
			<div class="mt-5">
				<div class="flex items-center justify-between text-xs text-slate-500">
					<span>득점률 {result.score}%</span>
					<span>합격선 {result.passingScore}%</span>
				</div>
				<div class="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
					<div
						class="h-full rounded-full transition-all duration-500 {result.passed
							? 'bg-emerald-600'
							: 'bg-rose-500'}"
						style="width: {result.score}%"
					></div>
					<div
						class="absolute top-0 bottom-0 w-0.5 bg-slate-900/50"
						style="left: {result.passingScore}%"
						title="합격 기준선 {result.passingScore}점"
					></div>
				</div>
			</div>
		</div>

		<!-- Quick OMR Result Summary Strip -->
		<div class="flex flex-wrap items-center justify-between gap-4 bg-slate-50/60 px-6 py-4 sm:px-8">
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-xs font-medium text-slate-500">문항별 정오:</span>
				{#each result.results as item (item.questionId)}
					<a
						href="#review-{item.number}"
						class="inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums transition-transform hover:scale-105 {item.isCorrect
							? 'bg-emerald-100 text-emerald-800'
							: 'bg-rose-100 text-rose-800'}"
						title="{item.number}번: {item.isCorrect ? '정답' : '오답'}"
					>
						{item.number}
					</a>
				{/each}
			</div>

			<div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
				<button
					type="button"
					onclick={handleRetake}
					class="flex-1 sm:flex-none rounded-xl bg-slate-900 px-4 py-2.5 sm:py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
				>
					다시 응시하기
				</button>
				<a
					href="/study"
					class="flex-1 sm:flex-none text-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 sm:py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
				>
					🎮 학습 스튜디오
				</a>
				<a
					href="/"
					class="w-full sm:w-auto text-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
				>
					다른 시험 보기
				</a>
			</div>
		</div>
	</section>

	<!-- Filter Controls for Breakdown -->
	<div class="mt-8 flex flex-wrap items-center justify-between gap-3">
		<h2 class="text-lg font-bold tracking-tight text-slate-900">문항별 정오표 및 해설</h2>

		<div
			class="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-medium shadow-2xs"
			role="tablist"
			aria-label="문항 필터"
		>
			<button
				type="button"
				role="tab"
				aria-selected={filter === 'all'}
				onclick={() => (filter = 'all')}
				class="rounded-lg px-3 py-1.5 transition-colors cursor-pointer {filter === 'all'
					? 'bg-slate-900 text-white'
					: 'text-slate-600 hover:text-slate-900'}"
			>
				전체 ({result.totalQuestions})
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={filter === 'wrong'}
				onclick={() => (filter = 'wrong')}
				class="rounded-lg px-3 py-1.5 transition-colors cursor-pointer {filter === 'wrong'
					? 'bg-rose-600 text-white'
					: 'text-slate-600 hover:text-slate-900'}"
			>
				오답 ({wrongCount})
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={filter === 'correct'}
				onclick={() => (filter = 'correct')}
				class="rounded-lg px-3 py-1.5 transition-colors cursor-pointer {filter === 'correct'
					? 'bg-emerald-600 text-white'
					: 'text-slate-600 hover:text-slate-900'}"
			>
				정답 ({result.correctCount})
			</button>
		</div>
	</div>

	<!-- Per-question Review List -->
	<div class="mt-4 space-y-5">
		{#if filteredResults.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500"
			>
				{filter === 'wrong'
					? '틀린 문항이 없습니다. 모든 문항을 완벽하게 맞혔습니다!'
					: '해당 조건에 맞는 문항이 없습니다.'}
			</div>
		{:else}
			{#each filteredResults as item (item.questionId)}
				<article
					id="review-{item.number}"
					class="scroll-mt-20 rounded-2xl border bg-white p-6 shadow-xs {item.isCorrect
						? 'border-slate-200/90'
						: 'border-rose-200/80'}"
				>
					<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
						<div class="flex items-center gap-2">
							<span
								class="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white"
							>
								Q{String(item.number).padStart(2, '0')}
							</span>
							<span class="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
								{item.category}
							</span>
						</div>

						<div class="flex items-center gap-2 text-xs">
							<span class="text-slate-500">
								내 답안:
								<strong class="font-mono text-slate-800">
									{item.selectedIndex !== null ? CHOICE_LABELS[item.selectedIndex] : '미응답'}
								</strong>
							</span>
							<span class="text-slate-300">|</span>
							<span class="text-slate-500">
								정답:
								<strong class="font-mono text-emerald-700">
									{CHOICE_LABELS[item.correctIndex]}
								</strong>
							</span>
							<span
								class="ml-1 rounded-full px-2.5 py-0.5 font-semibold {item.isCorrect
									? 'bg-emerald-50 text-emerald-700'
									: item.selectedIndex === null
										? 'bg-amber-50 text-amber-800'
										: 'bg-rose-50 text-rose-700'}"
							>
								{item.isCorrect ? '정답' : item.selectedIndex === null ? '미응답' : '오답'}
							</span>
						</div>
					</div>

					<h3 class="mt-4 text-base font-semibold leading-relaxed text-slate-900">
						{item.question}
					</h3>

					{#if item.codeSnippet}
						<pre
							class="mt-3.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100"><code>{item.codeSnippet}</code></pre>
					{/if}

					<!-- Choices Breakdown -->
					<ul class="mt-4 space-y-2">
						{#each item.choices as choice, choiceIdx}
							{@const isCorrectChoice = choiceIdx === item.correctIndex}
							{@const isSelectedChoice = choiceIdx === item.selectedIndex}
							<li
								class="flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm {isCorrectChoice
									? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
									: isSelectedChoice
										? 'border-rose-200 bg-rose-50/70 text-rose-950'
										: 'border-slate-100 bg-slate-50/40 text-slate-600'}"
							>
								<div class="flex items-start gap-2.5">
									<span
										class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold {isCorrectChoice
											? 'bg-emerald-600 text-white'
											: isSelectedChoice
												? 'bg-rose-600 text-white'
												: 'border border-slate-300 bg-white text-slate-500'}"
									>
										{CHOICE_NUMBERS[choiceIdx]}
									</span>
									<span class={isCorrectChoice || isSelectedChoice ? 'font-medium' : ''}>
										{choice}
									</span>
								</div>

								{#if isCorrectChoice && isSelectedChoice}
									<span
										class="shrink-0 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white"
									>
										내 선택 · 정답
									</span>
								{:else if isCorrectChoice}
									<span
										class="shrink-0 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white"
									>
										정답
									</span>
								{:else if isSelectedChoice}
									<span
										class="shrink-0 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white"
									>
										내 선택
									</span>
								{/if}
							</li>
						{/each}
					</ul>

					<!-- Explanation Box -->
					<div class="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3.5">
						<p class="text-xs font-semibold tracking-wide text-slate-500">해설</p>
						<p class="mt-1 text-sm leading-relaxed text-slate-700">
							{item.explanation}
						</p>

						{#if !item.isCorrect}
							{@const chMatch = item.category.match(/(\d+)\s*강/)}
							{@const chNum = chMatch ? Number(chMatch[1]) : 1}
							<div class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3">
								<a
									href="/study?chapter={chNum}&mode=summary"
									class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
								>
									📖 {chNum}강 관련 개념 바로 학습하기 →
								</a>
								<a
									href="/study?chapter={chNum}&mode=flashcard"
									class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
								>
									🃏 {chNum}강 플래시카드 복습
								</a>
							</div>
						{/if}
					</div>
				</article>
			{/each}
		{/if}
	</div>
</div>
