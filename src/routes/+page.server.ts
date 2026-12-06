import { getExamSummaries } from '#lib/server/exams.ts';
import studyJson from '#lib/data/study.json';
import type { StudyDataFile } from '#lib/types/study.ts';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => {
	const exams = getExamSummaries();
	const studyData = studyJson as StudyDataFile;

	return {
		exams,
		flashcardPreviews: studyData.flashcards.map((f) => ({
			id: f.id,
			chapter: f.chapter,
			tag: f.tag,
			front: f.front
		})),
		totalQuizQuestions: exams.reduce((sum, e) => sum + e.questionCount, 0)
	};
};
