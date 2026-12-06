import { error } from '@sveltejs/kit';
import { getExamSummaryById } from '#lib/server/exams.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const exam = getExamSummaryById(params.id);

	if (!exam) {
		error(404, '요청한 시험을 찾을 수 없습니다.');
	}

	return {
		exam
	};
};
