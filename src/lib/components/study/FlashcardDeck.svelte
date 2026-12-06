<script lang="ts">
	import type { Flashcard, StudyProgress } from '#lib/types/study.ts';
	import { playFlipSound } from '#lib/utils/sound.ts';

	interface Props {
		flashcards: Flashcard[];
		progress: StudyProgress;
		initialChapter?: number | null;
		initialQuickCount?: number | null;
		onToggleMastered: (cardId: string, mastered: boolean) => void;
	}

	let {
		flashcards,
		progress,
		initialChapter = null,
		initialQuickCount = null,
		onToggleMastered
	}: Props = $props();

	let tagFilter = $state<'전체' | Flashcard['tag']>('전체');
	let chapterFilter = $state<number>(0);
	let unmasteredOnly = $state(false);
	let quickLimit = $state<number | null>(null);
	let currentIndex = $state(0);
	let isFlipped = $state(false);
	let lastInitKey = $state('');

	$effect(() => {
		const key = `${initialChapter ?? ''}|${initialQuickCount ?? ''}`;
		if (key === lastInitKey) return;
		lastInitKey = key;

		if (initialQuickCount && initialQuickCount > 0) {
			tagFilter = '전체';
			chapterFilter = 0;
			unmasteredOnly = true;
			quickLimit = initialQuickCount;
			currentIndex = 0;
			isFlipped = false;
		} else if (initialChapter && initialChapter >= 1 && initialChapter <= 15) {
			tagFilter = '전체';
			chapterFilter = initialChapter;
			unmasteredOnly = false;
			quickLimit = null;
			currentIndex = 0;
			isFlipped = false;
		}
	});

	let masteredSet = $derived(new Set(progress.masteredCardIds));
	let shuffledOrder = $state<string[] | null>(null);

	function shuffleDeck() {
		const ids = flashcards.map((c) => c.id);
		for (let i = ids.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[ids[i], ids[j]] = [ids[j], ids[i]];
		}
		shuffledOrder = ids;
		currentIndex = 0;
		isFlipped = false;
	}

	function resetDeckOrder() {
		shuffledOrder = null;
		currentIndex = 0;
		isFlipped = false;
	}

	let filteredCards = $derived.by(() => {
		const matched = flashcards.filter((card) => {
			if (tagFilter !== '전체' && card.tag !== tagFilter) return false;
			if (chapterFilter > 0 && card.chapter !== chapterFilter) return false;
			if (unmasteredOnly && masteredSet.has(card.id)) return false;
			return true;
		});

		const ordered = shuffledOrder
			? [...matched].sort(
					(a, b) => shuffledOrder!.indexOf(a.id) - shuffledOrder!.indexOf(b.id)
				)
			: matched;

		return quickLimit ? ordered.slice(0, quickLimit) : ordered;
	});

	let safeIndex = $derived(
		filteredCards.length === 0 ? 0 : Math.min(currentIndex, filteredCards.length - 1)
	);
	let currentCard = $derived(filteredCards[safeIndex] ?? null);
	let isCurrentMastered = $derived(currentCard ? masteredSet.has(currentCard.id) : false);

	function flipCard() {
		if (!currentCard) return;
		isFlipped = !isFlipped;
		playFlipSound(progress.soundEnabled);
	}

	function goNext() {
		if (filteredCards.length === 0) return;
		isFlipped = false;
		currentIndex = (safeIndex + 1) % filteredCards.length;
	}

	function goPrev() {
		if (filteredCards.length === 0) return;
		isFlipped = false;
		currentIndex = (safeIndex - 1 + filteredCards.length) % filteredCards.length;
	}

	function markCard(mastered: boolean) {
		if (!currentCard) return;
		onToggleMastered(currentCard.id, mastered);
		isFlipped = false;
		if (!unmasteredOnly || !mastered) {
			if (filteredCards.length > 1) {
				currentIndex = (safeIndex + 1) % filteredCards.length;
			}
		}
	}

	let touchStartX = $state<number | null>(null);
	let touchStartY = $state<number | null>(null);

	function handleTouchStart(event: TouchEvent) {
		const t = event.touches[0];
		if (!t) return;
		touchStartX = t.clientX;
		touchStartY = t.clientY;
	}

	function handleTouchEnd(event: TouchEvent) {
		if (touchStartX === null || touchStartY === null) return;
		const t = event.changedTouches[0];
		if (!t) return;
		const dx = t.clientX - touchStartX;
		const dy = t.clientY - touchStartY;
		touchStartX = null;
		touchStartY = null;

		if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
			if (dx < 0) goNext();
			else goPrev();
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
		if (!currentCard) return;

		if (event.key === ' ') {
			event.preventDefault();
			flipCard();
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			goNext();
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			goPrev();
		} else if (event.key === '1') {
			event.preventDefault();
			markCard(false);
		} else if (event.key === '2') {
			event.preventDefault();
			markCard(true);
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="space-y-5">
	{#if quickLimit}
		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900"
		>
			<span class="font-semibold">
				⚡ 오늘의 3분 퀵 학습 — 미암기 플래시카드 {quickLimit}장 집중 모드
			</span>
			<button
				type="button"
				onclick={() => {
					quickLimit = null;
					unmasteredOnly = false;
				}}
				class="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
			>
				전체 50장 보기
			</button>
		</div>
	{/if}

	<!-- Controls Bar -->
	<div class="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
				{#each ['전체', '개념', '단축키', '인물·이론', '소프트웨어'] as tag}
					<button
						type="button"
						onclick={() => {
							tagFilter = tag as '전체' | Flashcard['tag'];
							currentIndex = 0;
							isFlipped = false;
						}}
						class="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer {tagFilter ===
						tag
							? 'border-slate-900 bg-slate-900 text-white'
							: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
					>
						{tag}
					</button>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<select
					aria-label="단원 필터"
					bind:value={chapterFilter}
					onchange={() => {
						currentIndex = 0;
						isFlipped = false;
					}}
					class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
				>
					<option value={0}>전체 단원</option>
					{#each Array.from({ length: 15 }, (_, i) => i + 1) as ch}
						<option value={ch}>{ch}강</option>
					{/each}
				</select>

				<label
					class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
				>
					<input
						type="checkbox"
						bind:checked={unmasteredOnly}
						onchange={() => {
							currentIndex = 0;
							isFlipped = false;
						}}
						class="h-3.5 w-3.5 rounded border-slate-300 accent-slate-900"
					/>
					미암기만 보기
				</label>

				<button
					type="button"
					onclick={shuffleDeck}
					class="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors active:scale-95 cursor-pointer {shuffledOrder
						? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
						: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
				>
					🔀 {shuffledOrder ? '다시 섞기' : '순서 섞기'}
				</button>

				{#if shuffledOrder}
					<button
						type="button"
						onclick={resetDeckOrder}
						class="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
					>
						단원순
					</button>
				{/if}
			</div>
		</div>

		<!-- Progress Bar -->
		<div class="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
			<span>
				전체 암기율: <strong class="font-mono text-slate-900"
					>{progress.masteredCardIds.length} / {flashcards.length}</strong
				>장 ({Math.round((progress.masteredCardIds.length / flashcards.length) * 100)}%)
			</span>
			<span class="font-mono tabular-nums">
				{filteredCards.length > 0 ? `${safeIndex + 1} / ${filteredCards.length}` : '0 / 0'}
			</span>
		</div>
		<div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
			<div
				class="h-full rounded-full bg-emerald-500 transition-all duration-300"
				style="width: {(progress.masteredCardIds.length / flashcards.length) * 100}%"
			></div>
		</div>
	</div>

	<!-- 3D Flip Card -->
	{#if !currentCard}
		<div class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center">
			<p class="text-lg font-bold text-slate-900">🎉 선택한 조건의 카드를 모두 암기했습니다!</p>
			<p class="mt-1.5 text-sm text-slate-600">
				'미암기만 보기'를 해제하거나 다른 단원/태그를 선택해 복습해 보세요.
			</p>
		</div>
	{:else}
		<div class="mx-auto max-w-2xl">
			<button
				type="button"
				onclick={flipCard}
				ontouchstart={handleTouchStart}
				ontouchend={handleTouchEnd}
				class="group relative block h-72 w-full text-left [perspective:1200px] cursor-pointer focus:outline-none sm:h-80"
				aria-label="카드 뒤집기"
			>
				<div
					class="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] {isFlipped
						? '[transform:rotateY(180deg)]'
						: ''}"
				>
					<!-- Front Face -->
					<div
						class="absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-sm [backface-visibility:hidden]"
					>
						<div class="flex items-center justify-between gap-2">
							<div class="flex items-center gap-2">
								<span
									class="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white"
								>
									{currentCard.chapter}강
								</span>
								<span
									class="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
								>
									{currentCard.tag}
								</span>
							</div>
							{#if isCurrentMastered}
								<span
									class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
								>
									✅ 암기 완료
								</span>
							{/if}
						</div>

						<div class="my-auto text-center px-1">
							<p class="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
								{currentCard.front}
							</p>
							{#if currentCard.hint}
								<p class="mt-2 text-xs font-medium text-slate-400">
									힌트: {currentCard.hint}
								</p>
							{/if}
						</div>

						<p class="text-center text-xs font-medium text-slate-400">
							<span class="sm:hidden">탭해서 뒤집기 · 좌우 스와이프로 이동</span>
							<span class="hidden sm:inline"
								>카드를 클릭하거나 <kbd class="rounded bg-slate-100 px-1.5 py-0.5 font-mono"
									>Space</kbd
								>를 눌러 정답 확인</span
							>
						</p>
					</div>

					<!-- Back Face -->
					<div
						class="absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-900 bg-slate-900 p-5 sm:p-7 text-white shadow-sm [backface-visibility:hidden] [transform:rotateY(180deg)]"
					>
						<div class="flex items-center justify-between gap-2">
							<span class="shrink-0 rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
								핵심 해설 · {currentCard.chapter}강
							</span>
							<span class="truncate text-xs text-slate-300">{currentCard.front}</span>
						</div>

						<div class="my-auto overflow-y-auto px-1 text-center">
							<p class="text-[15px] font-medium leading-relaxed text-white sm:text-lg">
								{currentCard.back}
							</p>
						</div>

						<p class="text-center text-xs text-slate-400">
							다시 탭하면 앞면으로 돌아갑니다
						</p>
					</div>
				</div>
			</button>

			<!-- Action Buttons -->
			<div class="mt-4 space-y-2.5 sm:mt-5 sm:flex sm:items-center sm:justify-between sm:space-y-0">
				<div class="grid grid-cols-2 gap-2.5 sm:order-2 sm:flex sm:items-center">
					<button
						type="button"
						onclick={() => markCard(false)}
						class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:py-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 active:scale-[0.98] cursor-pointer"
					>
						😅 다시 볼래요<span class="hidden sm:inline"> (1)</span>
					</button>
					<button
						type="button"
						onclick={() => markCard(true)}
						class="rounded-xl border border-emerald-600 bg-emerald-600 px-4 py-3 sm:py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] cursor-pointer"
					>
						✅ 완벽 암기!<span class="hidden sm:inline"> (2)</span>
					</button>
				</div>

				<div class="grid grid-cols-2 gap-2.5 sm:contents">
					<button
						type="button"
						onclick={goPrev}
						class="sm:order-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] cursor-pointer"
					>
						← 이전
					</button>
					<button
						type="button"
						onclick={goNext}
						class="sm:order-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] cursor-pointer"
					>
						다음 →
					</button>
				</div>
			</div>
		</div>
	{/if}
</div>
