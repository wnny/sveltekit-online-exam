import { browser } from '$app/env';
import type { ExamAttemptRecord, ExamDraft, ExamGradeResult } from '#lib/types/exam.ts';

const DRAFT_KEY_PREFIX = 'online_exam_draft_v1:';
const HISTORY_KEY = 'online_exam_history_v1';
const MAX_HISTORY_RECORDS = 50;

function draftKey(examId: string): string {
	return `${DRAFT_KEY_PREFIX}${examId}`;
}

export function loadExamDraft(examId: string): ExamDraft | null {
	if (!browser) return null;
	try {
		const raw = window.localStorage.getItem(draftKey(examId));
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<ExamDraft>;
		if (
			parsed.examId !== examId ||
			typeof parsed.startedAt !== 'number' ||
			typeof parsed.answers !== 'object' ||
			parsed.answers === null
		) {
			return null;
		}
		return {
			examId,
			answers: parsed.answers as Record<string, number>,
			flagged: Array.isArray(parsed.flagged)
				? parsed.flagged.filter((item): item is string => typeof item === 'string')
				: [],
			startedAt: parsed.startedAt,
			currentQuestionIndex:
				typeof parsed.currentQuestionIndex === 'number' && parsed.currentQuestionIndex >= 0
					? parsed.currentQuestionIndex
					: 0
		};
	} catch {
		return null;
	}
}

export function saveExamDraft(draft: ExamDraft): void {
	if (!browser) return;
	try {
		window.localStorage.setItem(draftKey(draft.examId), JSON.stringify(draft));
	} catch {
		// Ignore quota / private browsing errors gracefully
	}
}

export function clearExamDraft(examId: string): void {
	if (!browser) return;
	try {
		window.localStorage.removeItem(draftKey(examId));
	} catch {
		// Ignore storage errors
	}
}

export function loadExamHistory(): ExamAttemptRecord[] {
	if (!browser) return [];
	try {
		const raw = window.localStorage.getItem(HISTORY_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed as ExamAttemptRecord[];
	} catch {
		return [];
	}
}

export function saveExamAttempt(graded: ExamGradeResult): ExamAttemptRecord {
	const attemptId =
		typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
			? crypto.randomUUID()
			: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

	const record: ExamAttemptRecord = {
		...graded,
		attemptId
	};

	if (browser) {
		try {
			const existing = loadExamHistory();
			const updated = [record, ...existing].slice(0, MAX_HISTORY_RECORDS);
			window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
		} catch {
			// Ignore storage errors
		}
	}

	return record;
}

export function getAttemptById(attemptId: string): ExamAttemptRecord | null {
	const history = loadExamHistory();
	return history.find((item) => item.attemptId === attemptId) ?? null;
}

export function getLatestAttemptForExam(examId: string): ExamAttemptRecord | null {
	const history = loadExamHistory();
	return history.find((item) => item.examId === examId) ?? null;
}

export interface ExamBestStats {
	bestScore: number;
	bestPassed: boolean;
	attemptCount: number;
	latestAttemptId: string;
	latestScore: number;
	latestSubmittedAt: string;
}

export function getBestStatsMap(): Record<string, ExamBestStats> {
	const history = loadExamHistory();
	const statsMap: Record<string, ExamBestStats> = {};

	for (const record of history) {
		const current = statsMap[record.examId];
		if (!current) {
			statsMap[record.examId] = {
				bestScore: record.score,
				bestPassed: record.passed,
				attemptCount: 1,
				latestAttemptId: record.attemptId,
				latestScore: record.score,
				latestSubmittedAt: record.submittedAt
			};
		} else {
			current.attemptCount += 1;
			if (record.score > current.bestScore) {
				current.bestScore = record.score;
				current.bestPassed = record.passed;
			}
		}
	}

	return statsMap;
}

export function clearExamHistory(): void {
	if (!browser) return;
	try {
		window.localStorage.removeItem(HISTORY_KEY);
	} catch {
		// Ignore storage errors
	}
}
