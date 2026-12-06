<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status} 오류 | EXAMSHEET</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-slate-50 px-4">
	<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
		<span
			class="inline-flex rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-600"
		>
			ERROR {page.status}
		</span>
		<h1 class="mt-4 text-xl font-bold tracking-tight text-slate-900">
			{page.error?.message ?? '페이지를 찾을 수 없습니다.'}
		</h1>
		<p class="mt-2 text-sm text-slate-500">
			요청하신 시험 주소가 올바른지 확인하거나 시험 목록으로 돌아가 다시 선택해 주세요.
		</p>
		<a
			href="/"
			class="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
		>
			시험 목록으로 이동
		</a>
	</div>
</div>
