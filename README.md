# EXAMSHEET — SvelteKit 온라인 시험 웹사이트

외부 데이터베이스(DB) 없이 정적 JSON 파일(`src/lib/data/exams.json`)과 SvelteKit 서버 라우트(Server Load + Form Actions), 브라우저 `localStorage`만으로 안전하게 출제·채점하는 경량 온라인 시험 웹사이트입니다.

## 주요 특징

- **프레임워크:** SvelteKit (Svelte 5 Runes) + TypeScript (`strict`)
- **스타일링:** 순수 Tailwind CSS v4 (외부 UI 컴포넌트 라이브러리 미사용)
- **정답 은닉 보안:** `src/lib/server/exams.ts` 및 `+page.server.ts`에서 클라이언트 전달 데이터에 `answer`, `explanation` 필드가 포함되지 않도록 서버 측에서 엄격하게 필터링
- **브라우저 저장(`localStorage`):** 시험 진행 중 답안·남은 시간 임시 저장(새로고침 유지) 및 과거 응시 성적·오답 이력 저장

## 구현된 기능

1. **시험 선택 메인 페이지 (`/`)**
   - 시험 목록 카드(제목, 설명, 제한 시간, 문항 수, 합격 기준)
   - `localStorage` 기반 이전 최고 점수 뱃지 및 진행 중 답안 이어서 풀기
   - 최근 응시 이력 및 정오표·오답 다시 보기
2. **시험 응시 페이지 (`/exam/[id]`)**
   - 상단 고정 헤더: 시험 제목, 실시간 `MM:SS` 카운트다운 타이머, 진행률 바, 제출 버튼
   - 전체 시험지 보기 / 한 문항씩 집중 보기 전환 (키보드 `1~4`, `←`/`→` 단축키 지원)
   - 우측(모바일 하단) OMR 답안 표기란: 문항 번호 그리드 즉시 이동 및 미풀이 문항 바로가기
   - 타이머 `00:00` 도달 시 확인 창 없이 자동 제출
3. **서버 채점 및 결과 페이지 (`/exam/[id]/result`)**
   - SvelteKit `Form Actions` (`?/submit`)에서 `exams.json` 정답과 대조해 서버 측 채점
   - 총점, 합격/불합격 판정, 소요 시간, 문항별 정오표(내 선택, 실제 정답, 해설), 오답 필터 제공

## 프로젝트 구조

```text
src/
├── lib/
│   ├── components/
│   │   ├── ExamResultView.svelte   # 채점 결과 및 문항별 정오표/해설
│   │   ├── OmrPanel.svelte         # OMR 답안 표기란
│   │   └── QuestionCard.svelte     # 객관식 문항 카드
│   ├── data/
│   │   └── exams.json              # 샘플 시험 2세트 (웹 개발 기초 / IT·CS 핵심 상식, 각 5문항)
│   ├── server/
│   │   └── exams.ts                # 서버 전용 문제 로더(정답/해설 은닉) 및 채점 로직
│   ├── types/
│   │   └── exam.ts                 # 서버/클라이언트 분리 TypeScript 타입 정의
│   └── utils/
│       ├── format.ts               # 타이머/시간/날짜 포맷터
│       └── storage.ts              # localStorage 임시 저장 및 응시 이력 관리
└── routes/
    ├── +page.server.ts             # 시험 목록 메타데이터 로드
    ├── +page.svelte                # 메인 시험 선택 페이지
    └── exam/[id]/
        ├── +page.server.ts         # 정답 은닉 문제 로드 & Form Action 서버 채점
        ├── +page.svelte            # 시험 응시 페이지
        └── result/
            ├── +page.server.ts     # 결과 페이지 안전 메타데이터 로드
            └── +page.svelte        # 채점 결과 및 오답 확인 페이지
```

## 로컬 실행

```bash
npm install
npm run dev
```

타입 검사 및 프로덕션 빌드:

```bash
npm run check
npm run build
```
