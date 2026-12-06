<script lang="ts">
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	import type { ExamAttemptRecord } from '#lib/types/exam.ts';
	import ExamResultView from '#lib/components/ExamResultView.svelte';
	import { getAttemptById, getLatestAttemptForExam } from '#lib/utils/storage.ts';

	let { data }: PageProps = $props();

	let record = $state<ExamAttemptRecord | null>(null);
	let hydrated = $state(false);

	$effect(() => {
		const attemptId = page.url.searchParams.get('attempt');
		const found = attemptId
			? getAttemptById(attemptId)
			: getLatestAttemptForExam(data.exam.id);

		record = found && found.examId === data.exam.id ? found : getLatestAttemptForExam(data.exam.id);
		hydrated = true;
	});
</script>

<svelte:head>
	<title>채점 결과 - {data.exam.title} | EXAMSHEET</title>
	<meta name="description" content="{data.exam.title} 서버 채점 결과 및 문항별 해설" />
</svelte:head>

<div class="min-h-screen bg-slate-50">
	{#if !hydrated}
		<div class="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">
			채점 결과를 불러오는 중입니다...
		</div>
	{:else if record}
		<ExamResultView result={record} />
	{:else}
		<div class="mx-auto max-w-lg px-4 py-20">
			<div class="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
				<h1 class="text-lg font-bold text-slate-900">저장된 응시 결과가 없습니다</h1>
				<p class="mt-2 text-sm leading-relaxed text-slate-500">
					<strong>{data.exam.title}</strong>의 채점 이력이 현재 브라우저에 존재하지 않습니다.
					시험에 응시하고 답안을 제출하면 채점 결과와 해설을 확인할 수 있습니다.
				</p>
				<div class="mt-6 flex items-center justify-center gap-3">
					<a
						href="/exam/{data.exam.id}"
						class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
					>
						시험 응시하기
					</a>
					<a
						href="/"
						class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
					>
						목록으로
					</a>
				</div>
			</div>
		</div>
	{/if}
</div>
