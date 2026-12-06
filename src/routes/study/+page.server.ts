import type { PageServerLoad } from './$types';
import examsJson from '#lib/data/exams.json';
import studyJson from '#lib/data/study.json';
import type { RawExamsFile } from '#lib/types/exam.ts';
import type { StudyDataFile, StudyQuestion } from '#lib/types/study.ts';

function extractChapter(category: string): number {
	const match = category.match(/(\d+)\s*강/);
	return match ? Number(match[1]) : 1;
}

export const prerender = true;

export const load: PageServerLoad = () => {
	const rawExams = examsJson as RawExamsFile;
	const studyData = studyJson as StudyDataFile;

	const studyQuestions: StudyQuestion[] = [];
	for (const exam of rawExams.exams) {
		for (const q of exam.questions) {
			studyQuestions.push({
				id: q.id,
				examId: exam.id,
				examTitle: exam.title,
				chapter: extractChapter(q.category),
				category: q.category,
				question: q.question,
				choices: [...q.choices] as [string, string, string, string],
				answer: q.answer,
				explanation: q.explanation
			});
		}
	}

	return {
		chapters: studyData.chapters,
		flashcards: studyData.flashcards,
		matchPairs: studyData.matchPairs,
		studyQuestions
	};
};
