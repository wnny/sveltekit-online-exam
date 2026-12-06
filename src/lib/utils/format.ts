export const CHOICE_LABELS = ['①', '②', '③', '④'] as const;
export const CHOICE_NUMBERS = ['1', '2', '3', '4'] as const;

/**
 * Formats seconds as MM:SS for the exam countdown timer.
 */
export function formatTimer(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const minutes = Math.floor(safe / 60);
	const seconds = safe % 60;
	return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats duration in natural Korean (e.g., "5분", "2분 15초", "45초").
 */
export function formatDurationKorean(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const minutes = Math.floor(safe / 60);
	const seconds = safe % 60;
	if (minutes > 0 && seconds > 0) return `${minutes}분 ${seconds}초`;
	if (minutes > 0) return `${minutes}분`;
	return `${seconds}초`;
}

/**
 * Formats ISO date string into compact Korean date-time.
 */
export function formatSubmittedAt(isoString: string): string {
	const date = new Date(isoString);
	if (Number.isNaN(date.getTime())) return isoString;
	return new Intl.DateTimeFormat('ko-KR', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false
	}).format(date);
}
