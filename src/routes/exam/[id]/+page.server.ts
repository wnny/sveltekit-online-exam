import { error, fail } from '@sveltejs/kit';
import { getPublicExamById, gradeExam } from '#lib/server/exams.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const exam = getPublicExamById(params.id);

	if (!exam) {
		error(404, '요청한 시험을 찾을 수 없습니다.');
	}

	return {
		exam
	};
};

export const actions: Actions = {
	submit: async ({ params, request }) => {
		const formData = await request.formData();
		const rawAnswers = formData.get('answers');
		const rawElapsed = formData.get('elapsedSeconds');
		const rawAutoSubmitted = formData.get('autoSubmitted');

		let parsedAnswers: Record<string, unknown> = {};
		if (typeof rawAnswers === 'string' && rawAnswers.trim().length > 0) {
			try {
				const decoded = JSON.parse(rawAnswers);
				if (decoded && typeof decoded === 'object' && !Array.isArray(decoded)) {
					parsedAnswers = decoded as Record<string, unknown>;
				} else {
					return fail(400, { message: '제출된 답안 형식이 올바르지 않습니다.' });
				}
			} catch {
				return fail(400, { message: '제출된 답안을 해석할 수 없습니다.' });
			}
		}

		const elapsedSeconds =
			typeof rawElapsed === 'string' && !Number.isNaN(Number(rawElapsed)) ? Number(rawElapsed) : 0;
		const autoSubmitted = rawAutoSubmitted === 'true';

		const graded = gradeExam(params.id, parsedAnswers, elapsedSeconds, autoSubmitted);

		if (!graded) {
			return fail(404, { message: '채점할 시험 정보를 찾을 수 없습니다.' });
		}

		return {
			graded
		};
	}
};
