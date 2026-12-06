import examsJson from '#lib/data/exams.json';
import type {
	ExamGradeResult,
	ExamSummary,
	GradedQuestionResult,
	PublicExam,
	PublicExamQuestion,
	RawExam,
	RawExamsFile
} from '#lib/types/exam.ts';

const data = examsJson as RawExamsFile;

function findRawExam(examId: string): RawExam | undefined {
	return data.exams.find((exam) => exam.id === examId);
}

function toExamSummary(exam: RawExam): ExamSummary {
	return {
		id: exam.id,
		title: exam.title,
		subtitle: exam.subtitle,
		description: exam.description,
		category: exam.category,
		difficulty: exam.difficulty,
		durationSeconds: exam.durationSeconds,
		passingScore: exam.passingScore,
		questionCount: exam.questions.length
	};
}

/**
 * Returns metadata list for all available exams.
 * Never includes questions, answers, or explanations.
 */
export function getExamSummaries(): ExamSummary[] {
	return data.exams.map(toExamSummary);
}

/**
 * Returns safe metadata for a single exam (no questions, answers, or explanations).
 */
export function getExamSummaryById(examId: string): ExamSummary | null {
	const exam = findRawExam(examId);
	return exam ? toExamSummary(exam) : null;
}

/**
 * Returns exam questions for the test taker.
 * Security invariant: explicitly picks ONLY public fields so `answer` and `explanation`
 * are NEVER serialized or transmitted to the browser.
 */
export function getPublicExamById(examId: string): PublicExam | null {
	const exam = findRawExam(examId);
	if (!exam) return null;

	const safeQuestions: PublicExamQuestion[] = exam.questions.map((q) => {
		const publicQuestion: PublicExamQuestion = {
			id: q.id,
			number: q.number,
			category: q.category,
			question: q.question,
			choices: [...q.choices] as [string, string, string, string]
		};
		if (q.codeSnippet) {
			publicQuestion.codeSnippet = q.codeSnippet;
		}
		return publicQuestion;
	});

	return {
		...toExamSummary(exam),
		questions: safeQuestions
	};
}

/**
 * Grades submitted answers strictly on the server against exams.json.
 */
export function gradeExam(
	examId: string,
	submittedAnswers: Record<string, unknown>,
	elapsedSeconds: number,
	autoSubmitted: boolean
): ExamGradeResult | null {
	const exam = findRawExam(examId);
	if (!exam) return null;

	let correctCount = 0;

	const results: GradedQuestionResult[] = exam.questions.map((q) => {
		const rawSelected = submittedAnswers[q.id];
		const selectedIndex =
			typeof rawSelected === 'number' &&
			Number.isInteger(rawSelected) &&
			rawSelected >= 0 &&
			rawSelected < q.choices.length
				? rawSelected
				: null;

		const isCorrect = selectedIndex === q.answer;
		if (isCorrect) {
			correctCount += 1;
		}

		const graded: GradedQuestionResult = {
			questionId: q.id,
			number: q.number,
			category: q.category,
			question: q.question,
			choices: [...q.choices] as [string, string, string, string],
			selectedIndex,
			correctIndex: q.answer,
			isCorrect,
			explanation: q.explanation
		};

		if (q.codeSnippet) {
			graded.codeSnippet = q.codeSnippet;
		}

		return graded;
	});

	const totalQuestions = exam.questions.length;
	const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
	const clampedElapsed = Math.max(0, Math.min(exam.durationSeconds, Math.round(elapsedSeconds)));

	return {
		examId: exam.id,
		examTitle: exam.title,
		examCategory: exam.category,
		score,
		passingScore: exam.passingScore,
		passed: score >= exam.passingScore,
		correctCount,
		totalQuestions,
		elapsedSeconds: clampedElapsed,
		durationSeconds: exam.durationSeconds,
		autoSubmitted,
		submittedAt: new Date().toISOString(),
		results
	};
}
