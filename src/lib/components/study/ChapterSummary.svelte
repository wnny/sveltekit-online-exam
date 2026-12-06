<script lang="ts">
	import { tick } from 'svelte';
	import type { StudyChapter } from '#lib/types/study.ts';

	interface Props {
		chapters: StudyChapter[];
		initialChapter?: number | null;
		onPracticeChapter: (chapter: number) => void;
	}

	let { chapters, initialChapter = null, onPracticeChapter }: Props = $props();

	let searchQuery = $state('');
	let blankMode = $state(false);
	let revealedKeys = $state<Record<string, boolean>>({});
	let expandedChapters = $state<Record<number, boolean>>({ 1: true });
	let lastAutoChapter = $state<number | null>(null);

	$effect(() => {
		if (initialChapter && initialChapter >= 1 && initialChapter <= 15 && initialChapter !== lastAutoChapter) {
			lastAutoChapter = initialChapter;
			expandedChapters = {
				...expandedChapters,
				[initialChapter]: true
			};
			tick().then(() => {
				const el = document.getElementById(`summary-chapter-${initialChapter}`);
				el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			});
		}
	});

	interface Segment {
		text: string;
		isKeyword: boolean;
		keyId: string;
	}

	function parseSegments(point: string, chapterNum: number, pointIdx: number): Segment[] {
		const parts = point.split(/(\{\{[^}]+\}\})/g);
		return parts
			.filter((p) => p.length > 0)
			.map((part, segIdx) => {
				if (part.startsWith('{{') && part.endsWith('}}')) {
					return {
						text: part.slice(2, -2),
						isKeyword: true,
						keyId: `${chapterNum}-${pointIdx}-${segIdx}`
					};
				}
				return {
					text: part,
					isKeyword: false,
					keyId: `${chapterNum}-${pointIdx}-${segIdx}`
				};
			});
	}

	let filteredChapters = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return chapters;
		return chapters.filter((ch) => {
			if (`${ch.chapter}강`.includes(q)) return true;
			if (ch.title.toLowerCase().includes(q)) return true;
			if (ch.tagline.toLowerCase().includes(q)) return true;
			if (ch.points.some((p) => p.toLowerCase().includes(q))) return true;
			if (
				ch.shortcuts?.some(
					(s) => s.key.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)
				)
			) {
				return true;
			}
			return false;
		});
	});

	function toggleChapter(chapterNum: number) {
		expandedChapters = {
			...expandedChapters,
			[chapterNum]: !expandedChapters[chapterNum]
		};
	}

	function expandAll(open: boolean) {
		const next: Record<number, boolean> = {};
		for (const ch of chapters) {
			next[ch.chapter] = open;
		}
		expandedChapters = next;
	}

	function toggleReveal(keyId: string) {
		revealedKeys = {
			...revealedKeys,
			[keyId]: !revealedKeys[keyId]
		};
	}

	function toggleBlankMode() {
		blankMode = !blankMode;
		if (blankMode) {
			revealedKeys = {};
		}
	}
</script>

<div class="space-y-5">
	<!-- Search & Blank Mode Bar -->
	<div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="relative flex-1 min-w-[220px]">
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="키워드 검색 (예: 180도, CMX600, F9, 퀵셀, 블렌딩...)"
					class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
				/>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<button
					type="button"
					onclick={toggleBlankMode}
					class="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer {blankMode
						? 'border-amber-500 bg-amber-50 text-amber-900'
						: 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}"
				>
					<span>{blankMode ? '🫣 빈칸 암기 모드 ON' : '👁️ 빈칸 암기 모드'}</span>
				</button>

				<button
					type="button"
					onclick={() => expandAll(true)}
					class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
				>
					모두 펼치기
				</button>
				<button
					type="button"
					onclick={() => expandAll(false)}
					class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
				>
					모두 접기
				</button>
			</div>
		</div>

		{#if blankMode}
			<p class="mt-3 rounded-xl bg-amber-50/80 px-3.5 py-2 text-xs text-amber-800">
				💡 <strong>빈칸 암기 모드 활성화됨:</strong> 가려진 핵심 키워드 박스를 클릭하면 정답이
				공개됩니다! 시험 직전 셀프 테스트에 활용해 보세요.
			</p>
		{/if}
	</div>

	<!-- Chapters List -->
	<div class="space-y-3">
		{#each filteredChapters as ch (ch.chapter)}
			{@const isOpen = searchQuery.trim().length > 0 || !!expandedChapters[ch.chapter]}
			<section
				id="summary-chapter-{ch.chapter}"
				class="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all"
			>
				<button
					type="button"
					onclick={() => toggleChapter(ch.chapter)}
					aria-expanded={isOpen}
					class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70 cursor-pointer"
				>
					<div class="flex items-start gap-3">
						<span
							class="mt-0.5 flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-bold text-white"
						>
							{String(ch.chapter).padStart(2, '0')}강
						</span>
						<div>
							<div class="flex flex-wrap items-center gap-2">
								<h3 class="text-base font-bold text-slate-900">{ch.title}</h3>
								<span class="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
									{ch.bookRef}
								</span>
							</div>
							<p class="mt-0.5 text-xs text-slate-500">{ch.tagline}</p>
						</div>
					</div>

					<svg
						class="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 {isOpen
							? 'rotate-180'
							: ''}"
						viewBox="0 0 20 20"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						aria-hidden="true"
					>
						<path stroke-linecap="round" stroke-linejoin="round" d="M6 8l4 4 4-4" />
					</svg>
				</button>

				{#if isOpen}
					<div class="border-t border-slate-100 px-5 py-4">
						<ul class="space-y-2.5 text-sm leading-relaxed text-slate-700">
							{#each ch.points as point, pIdx}
								<li class="flex items-start gap-2.5">
									<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"></span>
									<span>
										{#each parseSegments(point, ch.chapter, pIdx) as seg (seg.keyId)}
											{#if seg.isKeyword}
												{#if blankMode}
													{@const isRevealed = !!revealedKeys[seg.keyId]}
													<button
														type="button"
														onclick={() => toggleReveal(seg.keyId)}
														class="mx-0.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-bold transition-all cursor-pointer {isRevealed
															? 'bg-emerald-100 text-emerald-900'
															: 'bg-slate-900 text-transparent select-none hover:bg-slate-700'}"
														title={isRevealed ? '다시 가리기' : '클릭하여 정답 확인'}
													>
														{seg.text}
													</button>
												{:else}
													<mark
														class="rounded bg-slate-100 px-1 py-0.5 font-semibold text-slate-900"
													>
														{seg.text}
													</mark>
												{/if}
											{:else}
												{seg.text}
											{/if}
										{/each}
									</span>
								</li>
							{/each}
						</ul>

						{#if ch.shortcuts && ch.shortcuts.length > 0}
							<div class="mt-4 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
								<span class="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
									⌨️ 핵심 단축키
								</span>
								<div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
									{#each ch.shortcuts as sc}
										<div class="flex items-center gap-2 text-xs">
											<kbd
												class="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-900 shadow-2xs"
											>
												{sc.key}
											</kbd>
											<span class="text-slate-600">{sc.desc}</span>
										</div>
									{/each}
								</div>
							</div>
						{/if}

						<div class="mt-4 flex justify-end border-t border-slate-100 pt-3">
							<button
								type="button"
								onclick={() => onPracticeChapter(ch.chapter)}
								class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
							>
								⚡ {ch.chapter}강 문제 바로 풀기 →
							</button>
						</div>
					</div>
				{/if}
			</section>
		{/each}

		{#if filteredChapters.length === 0}
			<div class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
				"{searchQuery}"에 해당하는 단원 요약이 없습니다.
			</div>
		{/if}
	</div>
</div>
