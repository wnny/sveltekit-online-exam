/**
 * Server-only schema matching src/lib/data/exams.json.
 * NEVER return RawExam or RawExamQuestion directly to the client.
 */
export interface RawExamQuestion {
	id: string;
	number: number;
	category: string;
	question: string;
	codeSnippet?: string;
	choices: [string, string, string, string];
	answer: number;
	explanation: string;
}

export interface RawExam {
	id: string;
	title: string;
	subtitle: string;
	description: string;
	category: string;
	difficulty: string;
	durationSeconds: number;
	passingScore: number;
	questions: RawExamQuestion[];
}

export interface RawExamsFile {
	exams: RawExam[];
}

/**
 * Client-safe types (strictly stripped of `answer` and `explanation`).
 */
export interface ExamSummary {
	id: string;
	title: string;
	subtitle: string;
	description: string;
	category: string;
	difficulty: string;
	durationSeconds: number;
	passingScore: number;
	questionCount: number;
}

export interface PublicExamQuestion {
	id: string;
	number: number;
	category: string;
	question: string;
	codeSnippet?: string;
	choices: [string, string, string, string];
}

export interface PublicExam extends ExamSummary {
	questions: PublicExamQuestion[];
}

/**
 * Grading & Result types returned ONLY after server-side Form Action submission.
 */
export interface GradedQuestionResult {
	questionId: string;
	number: number;
	category: string;
	question: string;
	codeSnippet?: string;
	choices: [string, string, string, string];
	selectedIndex: number | null;
	correctIndex: number;
	isCorrect: boolean;
	explanation: string;
}

export interface ExamGradeResult {
	examId: string;
	examTitle: string;
	examCategory: string;
	score: number;
	passingScore: number;
	passed: boolean;
	correctCount: number;
	totalQuestions: number;
	elapsedSeconds: number;
	durationSeconds: number;
	autoSubmitted: boolean;
	submittedAt: string;
	results: GradedQuestionResult[];
}

/**
 * Client localStorage persistence types.
 */
export interface ExamDraft {
	examId: string;
	answers: Record<string, number>;
	flagged: string[];
	startedAt: number;
	currentQuestionIndex: number;
}

export interface ExamAttemptRecord extends ExamGradeResult {
	attemptId: string;
}
