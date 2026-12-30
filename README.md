# 짐싸

공항과 숙소만 정하면 동선, 경비, 짐이 한 번에 정리되는 해외여행 계획 웹 서비스예요.

## 구성

- Next.js(React) + TypeScript + Tailwind CSS
- Supabase: Postgres, 카카오·구글 로그인, 실시간 반영
- Google Maps Platform: 지도, 장소 검색, 길찾기 (키가 없어도 직접 입력으로 모든 기능을 쓸 수 있어요)

## 내 컴퓨터에서 실행하기

Node.js 22 이상과 Docker가 필요해요.

```bash
npm install
npm run db:start
cp .env.example .env.local
npm run dev
```

`npm run db:start`가 끝나면 나오는 `PUBLISHABLE_KEY`, `SECRET_KEY`를 `.env.local`에 넣어요.
`.env.local`은 비밀값이 들어가는 파일이라 저장소에 올라가지 않아요.

카카오·구글 로그인을 연결하고 인터넷에 올리는 방법은 [연결 안내](docs/SETUP.md)에 있어요.

## 검사

| 명령 | 하는 일 |
| --- | --- |
| `npm run lint` | 코드 규칙과 주석 검사 |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 계산 로직 테스트 |
| `npm run test:db` | DB 권한과 규칙 테스트 (`npm run db:start` 후) |
| `npm run test:e2e` | 실제 브라우저로 화면 테스트 (`npm run build` 후) |

## 브랜치

`main`은 항상 동작하는 상태로 둬요. 기능마다 `feat/`, 수정은 `fix/` 브랜치에서 작업하고, 검사가 모두 통과하면 PR로 합쳐요.
