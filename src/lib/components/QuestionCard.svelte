<script lang="ts">
	import type { PublicExamQuestion } from '#lib/types/exam.ts';
	import { CHOICE_NUMBERS } from '#lib/utils/format.ts';

	interface Props {
		question: PublicExamQuestion;
		totalQuestions: number;
		selectedIndex: number | undefined;
		isFlagged: boolean;
		isActive?: boolean;
		onSelectChoice: (choiceIndex: number) => void;
		onToggleFlag: () => void;
		onFocus?: () => void;
	}

	let {
		question,
		totalQuestions,
		selectedIndex,
		isFlagged,
		isActive = false,
		onSelectChoice,
		onToggleFlag,
		onFocus
	}: Props = $props();
</script>

<article
	id="question-{question.number}"
	onmouseenter={onFocus}
	class="scroll-mt-32 rounded-2xl border bg-white p-4 sm:p-7 shadow-xs transition-all duration-200 {isActive
		? 'border-slate-300 shadow-sm'
		: 'border-slate-200/90'}"
>
	<!-- Question Header -->
	<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 sm:pb-4">
		<div class="flex flex-wrap items-center gap-2">
			<span
				class="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white"
			>
				Q{String(question.number).padStart(2, '0')}
			</span>
			<span class="rounded-md bg-slate-100 px-2 py-1 text-[11px] sm:text-xs font-medium text-slate-600">
				{question.category}
			</span>
			<span class="text-xs font-mono tabular-nums text-slate-400">
				{question.number} / {totalQuestions}
			</span>
		</div>

		<button
			type="button"
			onclick={onToggleFlag}
			aria-pressed={isFlagged}
			class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer {isFlagged
				? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
				: 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'}"
		>
			<svg
				class="h-3.5 w-3.5"
				viewBox="0 0 20 20"
				fill={isFlagged ? 'currentColor' : 'none'}
				stroke="currentColor"
				stroke-width="1.6"
				aria-hidden="true"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					d="M5 3.75A1.75 1.75 0 016.75 2h6.5A1.75 1.75 0 0115 3.75v13.69a.5.5 0 01-.794.404L10 14.75l-4.206 3.094A.5.5 0 015 17.44V3.75z"
				/>
			</svg>
			{isFlagged ? '확인 표시됨' : '다시 확인'}
		</button>
	</div>

	<!-- Question Body -->
	<div class="mt-4 sm:mt-5">
		<h2 class="text-[15px] sm:text-[17px] font-semibold leading-relaxed text-slate-900">
			{question.question}
		</h2>

		{#if question.codeSnippet}
			<pre
				class="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-3.5 sm:p-4 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100"><code>{question.codeSnippet}</code></pre>
		{/if}
	</div>

	<!-- Multiple Choice Options -->
	<fieldset class="mt-5 sm:mt-6 space-y-2.5" aria-label="{question.number}번 문항 보기">
		<legend class="sr-only">{question.number}번 문항 보기 선택</legend>
		{#each question.choices as choice, choiceIdx}
			{@const isSelected = selectedIndex === choiceIdx}
			<button
				type="button"
				id="q{question.number}-choice-{choiceIdx + 1}"
				role="radio"
				aria-checked={isSelected}
				onclick={() => onSelectChoice(choiceIdx)}
				class="group flex min-h-[48px] w-full items-start gap-3 sm:gap-3.5 rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5 text-left transition-all duration-150 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer
					{isSelected
					? 'border-slate-900 bg-slate-900/[0.03] shadow-2xs'
					: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'}"
			>
				<span
					class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors
						{isSelected
						? 'border-slate-900 bg-slate-900 text-white'
						: 'border-slate-300 bg-white text-slate-500 group-hover:border-slate-400 group-hover:text-slate-700'}"
				>
					{CHOICE_NUMBERS[choiceIdx]}
				</span>
				<span
					class="flex-1 text-sm sm:text-[15px] leading-relaxed {isSelected
						? 'font-medium text-slate-950'
						: 'text-slate-700'}"
				>
					{choice}
				</span>
				{#if isSelected}
					<span
						class="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white"
						aria-hidden="true"
					>
						<svg class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
							<path
								fill-rule="evenodd"
								d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
								clip-rule="evenodd"
							/>
						</svg>
					</span>
				{/if}
			</button>
		{/each}
	</fieldset>
</article>
