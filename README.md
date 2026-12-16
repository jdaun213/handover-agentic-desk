# Handover — the move-out deposit desk

**Devpost: Cognizant Open Agentic Web Challenge** · individual entry · free · deadline
2027-01-11 08:00 PST (= 2027-01-12 01:00 KST)

Half of Korea's housing-lease mediations are one question: when does the deposit come back?
This site answers it from the visitor's own lease, then asks the landlord office's own agent —
on the office's own origin — for the rest.

## 한눈에

전세·월세 보증금을 돌려받는 일은 날짜와 "상대가 뭐라고 했는지"에서 갈립니다. Handover는 임차인이 자기 계약서의 날짜만 넣으면
① 퇴거까지의 날짜표, ② 여덟 단계 체크리스트, ③ 한국어/영어 통지서·촉구서, ④ 상대가 한 말을 해시로 연결해 남기는 기록을 만들고,
⑤ **건물주 사무소의 자기 에이전트에게 직접 물어봅니다** — 다른 사이트, 다른 오리진에서, 방문자가 동의 카드로 허락한 뒤에.

여기에 602호 업그레이드로 세 가지가 더해졌습니다:
⑥ **법정 통지창**(주택임대차보호법 제6조①: 6개월~2개월 전)을 계약서상 기한과 나란히 계산해 **더 이른 날짜가 구속력이 있다**고 알려 주고,
⑦ **무엇이 페이지를 떠나는지** JSON으로 그대로 인쇄하며(allowlist 3개 필드), ⑧ 다른 사이트가 쓸 수 있는 **재사용 도구 2종**을 함께 배포합니다.

## The case, in four numbers

| | |
| --- | --- |
| **1,812** | housing-lease mediations filed in 2025 |
| **924 · 51.0%** | of them about getting the deposit (or the home) back |
| **88.3%** | of deposit cases are filed by the tenant (2024: 762 of 863) |
| **46.2%** | of 2025 closures were dismissals, most often because the other side would not take part |

Two official documents say this, and the build compares them: 주택임대차분쟁조정위원회 실적
(tables A1/A2, retrieved 2026-12-16) and 대한법률구조공단 『2025 임대차분쟁조정사례집』
(2025-09). **20 of 20** category-year pairs match; the casebook's 2025 first-half figure sits
under the full-year published figure; each year's type rows sum to the published annual total.
The site prints the caveats too (2017 partial, carried-over cases, H1-only rows).

## 완성된 것 (이 폴더)

| 경로 | 내용 |
| --- | --- |
| `02-소스/handover/` | **배포용 사이트 전체** (정적). 임차인 데스크 + `landlord/` 데모 사무소 |
| `02-소스/handover/js/evidence.js` | 근거 데이터와 파생 계산 — 페이지에 인쇄되는 모든 수치의 단일 출처 |
| `02-소스/handover/assets/evidence/` | 300dpi 그림 5장 (접수 추이·유형·처리결과·신청주체·법정 통지창) |
| `02-소스/handover/community/consent-kit/` | **재사용 도구 ①**: allowlist 기반 요청 생성·감사·동의 문장 (demo.html 포함) |
| `02-소스/handover/community/agentic-conformance/` | **재사용 도구 ②**: 배포된 에이전틱 사이트 외부 검사 CLI (10체크) |
| `02-소스/handover/handover.network.json` | 3개 에이전트 네트워크 + 사이트 액션 7개 |
| `02-소스/handover/landlord/` | 건물주 사무소 사이트 — 자기 네트워크(`office_assistant`)·액션 3개·브리지 |
| `03-문서/project-description-en.md` | Devpost 제출용 영문 설명 (업그레이드판, 그대로 붙여넣기 가능) |
| `03-문서/judge-qa-defense.md` | 심사 4기준 대응 + 예상 질문 14개 답변 |
| `03-문서/demo-script-en.md` | 1분55초 데모 영상 대본 (본인 목소리 필수) |
| `03-문서/submission-checklist.md` | Devpost 등록·제출 체크리스트와 남은 단계 |
| `01-작품/스크린샷/` | 실제 화면 캡처 10장 |
| `01-작품/handover-visual-track.mp4` | 62초 무음 화면 트랙 (본인 내레이션용) |
| `04-증빙/` | `build_network --check` 결과·테스트·배포 검증 기록 |

## 검증한 것

- **요강 원문**(`cognizant-agenticweb.devpost.com` + `/rules`, 2026-12-16 재확인): 마감 2027-01-11
  08:00 PST, 심사 01-11~01-18, 발표 01-19 무렵. 상금 $10,000(1위 5,000·2위 3,000·3위 2,000) +
  Otari 크레딧. 개인 참가·만 19세 이상·**한국 참가 제한 없음**·참가비 0. 필수물: 공개 URL의
  conforming `.json` 네트워크 + 런타임 + 인터페이스, 설명 텍스트, **2분 미만 영상(본인 설명, AI 생성 금지)**, 스크린샷.
- **`node --test "tests/*.test.mjs"` → 55 pass / 0 fail** — 날짜·법정 통지창(월말 클립·윤일·6개월
  미만 리스), 모든 거절, 한/영 서신, 해시 체인 변조 탐지, 액션 7개 등록·local-only, `runAgent`
  한 턴, 근거 모듈 내부 합계, consent-kit allowlist, conformance 픽스처.
- **챌린지 자체 검증**: `build_network.mjs --check` OK (placeholder·데모모드·미등록 툴 없음, 파트너 URL·peer 정책 유효).
- **외부 검사**: `node community/agentic-conformance/check_site.mjs https://jdaun213.github.io/handover-agentic-desk`
  → **10 pass · 0 warn · 0 fail** (CORS `*`, 네트워크 11,220 bytes, 런타임 6,156 bytes 등).
- **동작 확인**: 실제 Chromium에서 데스크 → 조력자 에이전트 → (동의 카드) → 다른 오리진의 사무소
  에이전트 → 답변 → 기록 저장까지 통과(2026-12-13), 2026-12-16 업그레이드 후 라이브 화면 재확인.

## 배포 (공개 URL)

- **데스크**: https://jdaun213.github.io/handover-agentic-desk/
- **건물주 사무소(데모)**: https://jdaun213.github.io/handover-agentic-desk/landlord/
- **에이전트 네트워크**: https://jdaun213.github.io/handover-agentic-desk/handover.network.json
- **GitHub 리포지토리**: https://github.com/jdaun213/handover-agentic-desk

```shell
cd 02-소스/handover
python3 scripts/build_site.py --origin https://jdaun213.github.io/handover-agentic-desk --landlord same
node --test "tests/*.test.mjs"
node community/agentic-conformance/check_site.mjs https://jdaun213.github.io/handover-agentic-desk
git add -A && git commit -m "…" && git push
```

## 남은 두 가지 (사람만 할 수 있는 일)

1. **2분 영상 녹화** — `03-문서/demo-script-en.md` 대본대로 본인 목소리로. 요강이 "응모자가 직접
   설명"을 요구하므로 대신 만들 수 없습니다. Otari 무료 키(otari.ai)를 만들면 실제 모델로 그대로 시연됩니다.
2. **Devpost 등록·제출** — 계정으로 "Join Hackathon" 후 제출 폼 작성(`03-문서/submission-checklist.md`).

## 메모

- 데모 건물주 사무소(Hanbit Housing Office)의 건물·전화번호·정책은 **가상**입니다. 프로토콜과 코드는 실제입니다.
- 임차인 쪽 액션에는 되돌릴 수 없는 것이 없어 확인 대화상자가 없습니다(사무소의 `request_slot`은 되돌릴 수 없어 확인 대화상자가 뜹니다).
- 법정 통지창은 **날짜 계산**이며 법률 자문이 아닙니다. 조정위원회(132)가 적용 여부를 판단합니다.
- 공공 링크로 안내한 곳: 주택임대차분쟁조정위원회(hldcc.or.kr), 정부24, 대한법률구조공단(132).
- 커뮤니티 도구 2종은 의존성 없는 순수 ES 모듈이며, MIT 라이선스로 이 저장소와 함께 배포됩니다.
