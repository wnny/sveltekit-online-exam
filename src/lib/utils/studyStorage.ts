import { browser } from '$app/env';
import type { StudyProgress } from '#lib/types/study.ts';
import { loadExamHistory } from '#lib/utils/storage.ts';

const STUDY_PROGRESS_KEY = 'online_exam_study_progress_v1';

const DEFAULT_PROGRESS: StudyProgress = {
	xp: 0,
	streakCount: 0,
	lastStudyDate: null,
	bestCombo: 0,
	totalSolved: 0,
	totalCorrect: 0,
	masteredCardIds: [],
	mistakeQuestionIds: [],
	mistakeCounts: {},
	bestMatchTimeMs: null,
	bestMatchAttempts: null,
	matchRoundsCleared: 0,
	soundEnabled: true
};

/**
 * Returns local calendar date as YYYY-MM-DD.
 */
export function getLocalDateString(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function getYesterdayDateString(now = new Date()): string {
	const prev = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
	return getLocalDateString(prev);
}

/**
 * Computes active streak count for display (returns 0 if more than 1 day has elapsed since last study).
 */
export function getEffectiveStreakCount(progress: StudyProgress): number {
	if (!progress.lastStudyDate || progress.streakCount <= 0) return 0;
	const today = getLocalDateString();
	const yesterday = getYesterdayDateString();
	if (progress.lastStudyDate === today || progress.lastStudyDate === yesterday) {
		return progress.streakCount;
	}
	return 0;
}

/**
 * Updates streak when the user completes any study activity today.
 * - Same day: keeps current streak (minimum 1)
 * - Consecutive day (yesterday): increments streak by 1
 * - Gap > 1 day or first time: resets streak to 1
 */
export function touchStudyStreak(progress: StudyProgress): Pick<StudyProgress, 'streakCount' | 'lastStudyDate'> {
	const today = getLocalDateString();
	const yesterday = getYesterdayDateString();

	if (progress.lastStudyDate === today) {
		return {
			streakCount: Math.max(1, progress.streakCount),
			lastStudyDate: today
		};
	}
	if (progress.lastStudyDate === yesterday) {
		return {
			streakCount: Math.max(1, progress.streakCount) + 1,
			lastStudyDate: today
		};
	}
	return {
		streakCount: 1,
		lastStudyDate: today
	};
}

export function loadStudyProgress(): StudyProgress {
	if (!browser) return { ...DEFAULT_PROGRESS };
	try {
		const raw = window.localStorage.getItem(STUDY_PROGRESS_KEY);
		const parsed: Partial<StudyProgress> = raw ? JSON.parse(raw) : {};

		const mistakeCounts: Record<string, number> = {};
		if (parsed.mistakeCounts && typeof parsed.mistakeCounts === 'object') {
			for (const [k, v] of Object.entries(parsed.mistakeCounts)) {
				if (typeof v === 'number' && v > 0) {
					mistakeCounts[k] = Math.floor(v);
				}
			}
		}

		const mergedMistakes = new Set<string>(
			Array.isArray(parsed.mistakeQuestionIds)
				? parsed.mistakeQuestionIds.filter((x): x is string => typeof x === 'string')
				: []
		);

		// Ensure every mistakeQuestionId has at least count 1
		for (const id of mergedMistakes) {
			if (!mistakeCounts[id]) mistakeCounts[id] = 1;
		}

		// Also pull wrong questions from recent official exam attempts
		const examHistory = loadExamHistory();
		for (const attempt of examHistory) {
			for (const res of attempt.results) {
				if (!res.isCorrect) {
					mergedMistakes.add(res.questionId);
					if (!mistakeCounts[res.questionId]) {
						mistakeCounts[res.questionId] = 1;
					}
				}
			}
		}

		return {
			xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
			streakCount:
				typeof parsed.streakCount === 'number' && parsed.streakCount >= 0
					? parsed.streakCount
					: 0,
			lastStudyDate: typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : null,
			bestCombo:
				typeof parsed.bestCombo === 'number' && parsed.bestCombo >= 0 ? parsed.bestCombo : 0,
			totalSolved:
				typeof parsed.totalSolved === 'number' && parsed.totalSolved >= 0
					? parsed.totalSolved
					: 0,
			totalCorrect:
				typeof parsed.totalCorrect === 'number' && parsed.totalCorrect >= 0
					? parsed.totalCorrect
					: 0,
			masteredCardIds: Array.isArray(parsed.masteredCardIds)
				? parsed.masteredCardIds.filter((x): x is string => typeof x === 'string')
				: [],
			mistakeQuestionIds: [...mergedMistakes],
			mistakeCounts,
			bestMatchTimeMs:
				typeof parsed.bestMatchTimeMs === 'number' && parsed.bestMatchTimeMs > 0
					? parsed.bestMatchTimeMs
					: null,
			bestMatchAttempts:
				typeof parsed.bestMatchAttempts === 'number' && parsed.bestMatchAttempts > 0
					? parsed.bestMatchAttempts
					: null,
			matchRoundsCleared:
				typeof parsed.matchRoundsCleared === 'number' && parsed.matchRoundsCleared >= 0
					? parsed.matchRoundsCleared
					: 0,
			soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true
		};
	} catch {
		return { ...DEFAULT_PROGRESS };
	}
}

export function saveStudyProgress(progress: StudyProgress): void {
	if (!browser) return;
	try {
		window.localStorage.setItem(STUDY_PROGRESS_KEY, JSON.stringify(progress));
	} catch {
		// Ignore quota/storage errors
	}
}

export function resetStudyProgress(): StudyProgress {
	if (browser) {
		try {
			window.localStorage.removeItem(STUDY_PROGRESS_KEY);
		} catch {
			// Ignore storage errors
		}
	}
	return { ...DEFAULT_PROGRESS };
}

export interface StudyLevelInfo {
	level: number;
	title: string;
	currentXpInLevel: number;
	nextLevelXp: number;
	percent: number;
}

const LEVEL_TIERS = [
	{ minXp: 0, title: '영상 입문자' },
	{ minXp: 120, title: '편집 테크니션' },
	{ minXp: 350, title: '몽타주 연출가' },
	{ minXp: 700, title: 'VFX 아티스트' },
	{ minXp: 1200, title: '디지털영상 마스터' }
];

export function getStudyLevel(xp: number): StudyLevelInfo {
	let idx = 0;
	for (let i = 0; i < LEVEL_TIERS.length; i++) {
		if (xp >= LEVEL_TIERS[i].minXp) {
			idx = i;
		}
	}
	const currentTier = LEVEL_TIERS[idx];
	const nextTier = LEVEL_TIERS[idx + 1];

	if (!nextTier) {
		return {
			level: idx + 1,
			title: currentTier.title,
			currentXpInLevel: xp - currentTier.minXp,
			nextLevelXp: 0,
			percent: 100
		};
	}

	const span = nextTier.minXp - currentTier.minXp;
	const gained = xp - currentTier.minXp;
	return {
		level: idx + 1,
		title: currentTier.title,
		currentXpInLevel: gained,
		nextLevelXp: span,
		percent: Math.min(100, Math.round((gained / span) * 100))
	};
}
