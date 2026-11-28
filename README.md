# 🧱 단어탑

단어를 입력해서 탑을 높이 쌓는 한국어 단어 게임입니다. PC와 모바일에서 모두 플레이할 수 있어요.

## 게임 모드
- **🏛️ 클래식**: 10라운드 동안 라운드마다 주제가 바뀝니다(46개 주제 중 무작위). 주제에 맞는 단어를 입력하면 **글자 수만큼** 탑이 올라가고, 10라운드가 끝났을 때 가장 높은 사람이 이깁니다. 라운드당 제한시간은 15, 20, 30초 중에서 고릅니다.
- **⚡ 초성러시**: 두 글자 초성(예: ㅅㄱ)에 맞는 두 글자 단어를 제한시간(30, 60, 90초) 안에 최대한 많이 입력합니다. 판정에는 약 1.6만 개 단어가 든 사전을 씁니다.

## 기능
- 싱글 플레이와 멀티 플레이(방 만들기/참가, 최대 6명)를 지원합니다. 멀티에서는 방장 기기가 서버 역할을 하고, 먼저 쓴 사람만 그 단어를 인정받습니다.
- 스킨 상점이 있습니다. 코인으로 배경 테마 9종과 쌓기 효과 10종을 살 수 있습니다.
- 효과음과 배경음악은 코드로 합성하며, 켜고 끌 수 있습니다.
- 모바일 전체화면 버튼, 홈 화면 추가(PWA), 키보드 대응을 지원합니다.
- 우클릭과 개발자도구 단축키를 차단하고, 배포본에는 난독화를 적용합니다.

## 폴더 구조
```
src/            원본 코드 (수정은 여기서)
  index.html
  css/style.css
  js/           게임 코드 (guard, util, hangul, store, audio, data, skins, render, server, net, ui, main)
  data/topics.txt   클래식 주제·단어 목록 (직접 편집 가능)
  data/dict2.txt    초성러시용 두 글자 사전
tools/build.mjs  빌드 스크립트 (난독화 포함)
tools/make_dict.py  사전 생성 스크립트
docs/           배포용 빌드 결과물 (GitHub Pages가 여기서 서비스)
```

## 수정 후 다시 빌드하기
```bash
npm install
npm run build
```
`docs/` 폴더가 새로 만들어지면 커밋하고 푸시하면 됩니다.

## 배포 (GitHub Pages)
1. 저장소 **Settings → Pages**로 이동합니다.
2. Source를 **Deploy from a branch**로 고릅니다.
3. Branch를 `main`, 폴더를 `/docs`로 정하고 저장합니다.
4. 1~2분 뒤 `https://0611gareddug.github.io/wordbuild/` 에서 접속할 수 있습니다.

## 주제 단어 추가하는 법
`src/data/topics.txt`를 열고 형식에 맞게 단어를 추가한 다음 `npm run build`를 실행합니다.
- `@주제이름|이모지`: 새 주제를 만듭니다.
- 단어는 공백으로 구분합니다. 같은 단어의 다른 표기는 `|`로 묶습니다. (예: `남아프리카공화국|남아공`)

## 라이선스 참고
초성러시 사전은 [hunspell-dict-ko](https://github.com/spellcheck-ko/hunspell-dict-ko)(MPL/GPL/LGPL)에서 두 글자 단어를 뽑아 만들었습니다. 멀티플레이 연결에는 [PeerJS](https://peerjs.com)(MIT)를 씁니다.
