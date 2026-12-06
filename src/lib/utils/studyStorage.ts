import { browser } from '$app/env';
import type { StudyProgress } from '#lib/types/study.ts';
import { loadExamHistory } from '#lib/utils/storage.ts';

const STUDY_PROGRESS_KEY = 'online_exam_study_progress_v1';

const DEFAULT_PROGRESS: StudyProgress = {
	xp: 0,
	bestCombo: 0,
	totalSolved: 0,
	totalCorrect: 0,
	masteredCardIds: [],
	mistakeQuestionIds: [],
	bestMatchTimeMs: null,
	matchRoundsCleared: 0
};

export function loadStudyProgress(): StudyProgress {
	if (!browser) return { ...DEFAULT_PROGRESS };
	try {
		const raw = window.localStorage.getItem(STUDY_PROGRESS_KEY);
		const parsed: Partial<StudyProgress> = raw ? JSON.parse(raw) : {};
		const mergedMistakes = new Set<string>(
			Array.isArray(parsed.mistakeQuestionIds)
				? parsed.mistakeQuestionIds.filter((x): x is string => typeof x === 'string')
				: []
		);

		// Also pull wrong questions from recent official exam attempts
		const examHistory = loadExamHistory();
		for (const attempt of examHistory) {
			for (const res of attempt.results) {
				if (!res.isCorrect) {
					mergedMistakes.add(res.questionId);
				}
			}
		}

		return {
			xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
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
			bestMatchTimeMs:
				typeof parsed.bestMatchTimeMs === 'number' && parsed.bestMatchTimeMs > 0
					? parsed.bestMatchTimeMs
					: null,
			matchRoundsCleared:
				typeof parsed.matchRoundsCleared === 'number' && parsed.matchRoundsCleared >= 0
					? parsed.matchRoundsCleared
					: 0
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
	{ minXp: 150, title: '러프컷 편집자' },
	{ minXp: 400, title: '몽타주 연출가' },
	{ minXp: 800, title: 'VFX 아티스트' },
	{ minXp: 1400, title: '마스터 디렉터' }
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
