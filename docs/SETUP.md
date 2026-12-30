# 짐싸 연결 안내

아래 순서대로 하면 실제 카카오·구글 로그인이 되는 짐싸를 켤 수 있어요. 모두 무료로 할 수 있고, 카드 등록이 필요한 단계는 없어요. 도중에 카드 정보를 묻는 화면이 나오면 멈추세요.

비밀값(Client Secret, Secret key, 구글 키)은 채팅이나 저장소에 올리지 말고 `.env.local` 또는 배포 서비스의 환경 변수에만 넣어요.

## 0. 준비

https://nodejs.org 에서 Node.js LTS를 설치해요. 22.12 이상이어야 하고, `node -v`로 확인할 수 있어요. 버전을 올린 뒤에는 `npm install`을 다시 실행해요.

## 1. Supabase 프로젝트

1. https://supabase.com 에서 Free 플랜으로 새 프로젝트를 만들어요. 지역은 Seoul을 골라요. Grant API access to new tables automatically는 끄고, Enable RLS on new tables automatically는 켜요. GitHub 저장소를 연결한다면 Automatic branching은 요금이 붙을 수 있으니 꺼요.
2. 이 저장소 폴더에서 DB 구조를 올려요. `<project-ref>`는 대시보드 주소에 있는 프로젝트 ID예요.

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote
   ```

   `--remote`를 빼면 내 컴퓨터의 연습용 DB로 올리려고 해서 연결 오류가 나요.

3. Project Settings의 API Keys에서 Project URL, Publishable key, Secret key를 확인해요.

Free 플랜은 1주일 동안 쓰지 않으면 프로젝트가 잠시 멈춰요. 대시보드에서 다시 켤 수 있어요.

## 2. 카카오 로그인

1. https://developers.kakao.com 에서 앱을 만들어요.
2. 앱 설정 > 앱 > 플랫폼 키에서 REST API 키를 확인하고, 그 키의 카카오 로그인 Client Secret을 켜요.
3. 같은 화면의 카카오 로그인 Redirect URI에 `https://<project-ref>.supabase.co/auth/v1/callback`을 넣어요.
4. 제품 설정 > 카카오 로그인에서 사용 상태를 ON으로 바꿔요.
5. 동의항목에서 닉네임만 켜요. 짐싸는 이메일과 프로필 사진을 요청하지 않아요.
6. Supabase 대시보드 Authentication > Sign In / Providers > Kakao를 켜고 REST API 키와 Client Secret을 넣어요. **Allow users without an email**도 꼭 켜요.

## 3. 구글 로그인

1. https://console.cloud.google.com 에서 프로젝트를 만들고 Google Auth Platform의 동의 화면을 채워요. 결제 계정은 연결하지 않아요.
2. 웹 애플리케이션 유형의 OAuth 클라이언트를 만들고, 승인된 리디렉션 URI에 `https://<project-ref>.supabase.co/auth/v1/callback`을 넣어요.
3. Supabase의 Google 제공자를 켜고 클라이언트 ID와 보안 비밀번호를 넣어요.

## 4. Supabase 로그인 설정

1. Authentication > URL Configuration에서 Site URL을 서비스 주소로 정하고, Redirect URLs에 `<서비스 주소>/auth/callback`을 넣어요. 내 컴퓨터에서 켤 때는 `http://localhost:3000/auth/callback`도 넣어요.
2. Sign In / Providers에서 **Email 제공자를 꺼요**. 짐싸는 카카오와 구글만 쓰므로, 켜 두면 필요 없는 가입 통로가 남아요.

## 5. 구글 지도

지금은 결제 등록이 없는 Maps Demo Key를 써요. API마다 하루 100번까지 무료이고, 넘으면 돈이 나가는 대신 다음 날까지 멈춰요. 시험용 키라서 정식 공개에는 쓸 수 없어요.

- `GOOGLE_MAPS_SERVER_KEY`: 장소 검색과 길찾기에 서버가 써요. 브라우저로 나가지 않아요.
- `GOOGLE_MAPS_BROWSER_KEY`: 지도를 그릴 때 브라우저가 써요. 지도의 원리상 브라우저에 보이는 키예요.
- `GOOGLE_DAILY_LIMIT`: 서비스가 스스로 멈추는 하루 횟수예요. 데모 키에서는 90을 그대로 둬요.

나중에 결제 계정이 연결된 키로 바꾼다면 서버 키와 브라우저 키를 따로 만들고, 브라우저 키에는 웹사이트(HTTP 리퍼러) 제한을, 두 키 모두에 API 제한과 하루 할당량을 걸어요. 두 값을 비워 두면 지도 대신 순서 그림이 나오고, 장소와 이동 시간은 직접 적어서 쓸 수 있어요.

## 6. 내 컴퓨터에서 켜기

`.env.example`을 `.env.local`로 복사해 값을 채워요.

| 이름 | 값 |
| --- | --- |
| `SITE_URL` | 서비스 주소. 내 컴퓨터에서는 `http://localhost:3000` |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key. 환율 저장과 구글 사용량 제한에 써요 |
| `GOOGLE_MAPS_SERVER_KEY`, `GOOGLE_MAPS_BROWSER_KEY`, `GOOGLE_DAILY_LIMIT` | 5번 참고 |

```bash
npm install
npm run dev
```

지도 대신 순서 그림이 나오면 `GOOGLE_MAPS_BROWSER_KEY`와 `SUPABASE_SECRET_KEY`에 모두 값이 있는지, 같은 이름이 아래에 빈칸으로 한 번 더 있지 않은지 확인해요.

## 7. 인터넷에 올리기

Next.js 서버가 필요해서 정적 호스팅만으로는 안 돼요. Vercel에 저장소를 연결하고 위의 환경 변수를 그대로 넣으면 돼요. Hobby 플랜은 무료이고 사용량을 넘으면 요금 대신 멈추지만, 개인적이고 비상업적인 용도로만 쓸 수 있어요.

올린 뒤에는 `SITE_URL`, Supabase의 Site URL과 Redirect URLs를 새 주소로 바꿔요.

## 알아 둘 점

- 일본 대중교통은 구글이 길찾기 API로 경로를 주지 않는 것으로 알려져 있어요. 결과가 없으면 "구글 지도에서 대중교통 경로 보기"로 확인하고 시간과 요금을 직접 적을 수 있어요.
- 택시 요금은 일본만 예상 금액을 계산해요. 실제 요금과 다를 수 있어요.
- 환율은 무료 공개 자료를 하루 한 번 기준으로 써요. 카드사 환율과는 조금 달라요.
