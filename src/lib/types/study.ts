export interface StudyChapter {
	chapter: number;
	title: string;
	bookRef: string;
	tagline: string;
	/**
	 * Bullet points supporting `{{keyword}}` syntax for interactive blank-fill mode.
	 */
	points: string[];
	shortcuts?: { key: string; desc: string }[];
}

export interface Flashcard {
	id: string;
	chapter: number;
	tag: '개념' | '단축키' | '인물·이론' | '소프트웨어';
	front: string;
	hint?: string;
	back: string;
}

export interface MatchPair {
	id: string;
	chapter: number;
	term: string;
	definition: string;
}

export interface StudyDataFile {
	chapters: StudyChapter[];
	flashcards: Flashcard[];
	matchPairs: MatchPair[];
}

export interface StudyQuestion {
	id: string;
	examId: string;
	examTitle: string;
	chapter: number;
	category: string;
	question: string;
	choices: [string, string, string, string];
	answer: number;
	explanation: string;
}

export interface StudyProgress {
	xp: number;
	streakCount: number;
	lastStudyDate: string | null;
	bestCombo: number;
	totalSolved: number;
	totalCorrect: number;
	masteredCardIds: string[];
	mistakeQuestionIds: string[];
	mistakeCounts: Record<string, number>;
	bestMatchTimeMs: number | null;
	bestMatchAttempts: number | null;
	matchRoundsCleared: number;
	soundEnabled: boolean;
}
