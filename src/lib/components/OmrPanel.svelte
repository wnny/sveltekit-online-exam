<script lang="ts">
	import type { PublicExamQuestion } from '#lib/types/exam.ts';
	import { CHOICE_LABELS } from '#lib/utils/format.ts';

	interface Props {
		questions: PublicExamQuestion[];
		answers: Record<string, number>;
		flagged: string[];
		activeIndex: number;
		onSelectQuestion: (index: number) => void;
		onJumpToUnanswered: () => void;
		onRequestSubmit: () => void;
		isSubmitting?: boolean;
	}

	let {
		questions,
		answers,
		flagged,
		activeIndex,
		onSelectQuestion,
		onJumpToUnanswered,
		onRequestSubmit,
		isSubmitting = false
	}: Props = $props();

	let answeredCount = $derived(
		questions.filter((q) => typeof answers[q.id] === 'number').length
	);
	let unansweredCount = $derived(questions.length - answeredCount);
	let flaggedSet = $derived(new Set(flagged));
</script>

<aside
	aria-label="OMR 답안 표기란"
	class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
>
	<div class="flex items-center justify-between border-b border-slate-100 pb-3.5">
		<div>
			<h2 class="text-sm font-semibold tracking-tight text-slate-900">OMR 답안 표기란</h2>
			<p class="mt-0.5 text-xs text-slate-500">번호를 클릭해 문항으로 이동</p>
		</div>
		<span
			class="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-slate-700"
		>
			{answeredCount}/{questions.length}
		</span>
	</div>

	<!-- Legend / Summary -->
	<div class="mt-3.5 grid grid-cols-2 gap-2 text-xs">
		<div class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
			<span class="flex items-center gap-1.5 text-slate-600">
				<span class="h-2 w-2 rounded-full bg-slate-900"></span>
				풀이 완료
			</span>
			<span class="font-mono font-semibold tabular-nums text-slate-900">{answeredCount}</span>
		</div>
		<div class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
			<span class="flex items-center gap-1.5 text-slate-600">
				<span class="h-2 w-2 rounded-full border border-slate-400 bg-white"></span>
				미풀이
			</span>
			<span
				class="font-mono font-semibold tabular-nums {unansweredCount > 0
					? 'text-amber-700'
					: 'text-slate-400'}"
			>
				{unansweredCount}
			</span>
		</div>
	</div>

	<!-- OMR Number Grid -->
	<div
		class="mt-4 grid max-h-52 grid-cols-5 gap-2 overflow-y-auto pr-1"
		role="list"
		aria-label="문항 번호 목록"
	>
		{#each questions as question, index (question.id)}
			{@const selected = answers[question.id]}
			{@const isAnswered = typeof selected === 'number'}
			{@const isActive = index === activeIndex}
			{@const isFlagged = flaggedSet.has(question.id)}
			<button
				type="button"
				id="omr-btn-{question.number}"
				onclick={() => onSelectQuestion(index)}
				aria-label="{question.number}번 문항 ({isAnswered
					? `${selected + 1}번 선택됨`
					: '미풀이'})"
				aria-current={isActive ? 'step' : undefined}
				class="group relative flex flex-col items-center justify-center rounded-xl border py-2.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer
					{isAnswered
					? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
					: 'border-dashed border-slate-300 bg-white text-slate-700 hover:border-slate-500 hover:bg-slate-50'}
					{isActive ? 'ring-2 ring-slate-900 ring-offset-2' : ''}"
			>
				{#if isFlagged}
					<span
						title="다시 확인 표시됨"
						class="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-500"
					></span>
				{/if}
				<span class="font-mono text-xs font-semibold tabular-nums leading-none">
					{String(question.number).padStart(2, '0')}
				</span>
				<span
					class="mt-1 text-[11px] leading-none {isAnswered
						? 'text-slate-200'
						: 'text-slate-400'}"
				>
					{isAnswered ? CHOICE_LABELS[selected] : '·'}
				</span>
			</button>
		{/each}
	</div>

	<!-- Detailed OMR Row Preview for fast scanning -->
	<div class="mt-4 border-t border-slate-100 pt-3.5">
		<div class="max-h-52 space-y-1.5 overflow-y-auto pr-1">
			{#each questions as question, index (question.id)}
				{@const selected = answers[question.id]}
				{@const isActive = index === activeIndex}
				<button
					type="button"
					onclick={() => onSelectQuestion(index)}
					class="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer {isActive
						? 'bg-slate-100 text-slate-900'
						: 'text-slate-600 hover:bg-slate-50'}"
				>
					<span class="flex items-center gap-2 font-mono font-medium tabular-nums">
						<span class="w-5 text-slate-400">{String(question.number).padStart(2, '0')}</span>
						<span class="max-w-[92px] truncate font-sans text-slate-600">{question.category}</span>
					</span>
					<span class="flex items-center gap-1">
						{#each [0, 1, 2, 3] as choiceIdx}
							<span
								class="flex h-4.5 w-4.5 items-center justify-center rounded-full text-[10px] font-mono transition-colors {selected ===
								choiceIdx
									? 'bg-slate-900 font-bold text-white'
									: 'border border-slate-200 bg-white text-slate-400'}"
							>
								{choiceIdx + 1}
							</span>
						{/each}
					</span>
				</button>
			{/each}
		</div>
	</div>

	<!-- Helper actions -->
	<div class="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
		{#if unansweredCount > 0}
			<button
				type="button"
				onclick={onJumpToUnanswered}
				class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
			>
				안 푼 문항 바로가기 ({unansweredCount}개 남음)
			</button>
		{:else}
			<div
				class="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
			>
				<svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
					<path
						fill-rule="evenodd"
						d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
						clip-rule="evenodd"
					/>
				</svg>
				모든 문항의 답안을 선택했습니다
			</div>
		{/if}

		<button
			type="button"
			disabled={isSubmitting}
			onclick={onRequestSubmit}
			class="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
		>
			{isSubmitting ? '채점 중...' : '답안지 제출하기'}
		</button>
	</div>
</aside>
