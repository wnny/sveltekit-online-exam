import { getExamSummaries } from '#lib/server/exams.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return {
		exams: getExamSummaries()
	};
};
