# Web Push 연동 협의안

> 본 문서는 PWA 및 Web Push 기술 사전 검증 결과를 기반으로 작성한
> 프론트엔드·백엔드 연동 협의 초안입니다.
> API 경로, 데이터 구조 및 세부 정책은 백엔드와 협의 후 확정합니다.

- 관련 문서: [PWA 및 Web Push 기술 사전 검증](./pwa-web-push-poc.md)

## 1. 개요

Petmily의 돌봄 공백 발생, 돌봄 담당 요청, 요청 결과 등의 이벤트에 대해
사용자가 서비스를 실행하고 있지 않은 상태에서도 알림을 수신할 수 있도록
Web Push 기능을 도입한다.

macOS 및 iOS 환경에서 PWA 기반 Web Push의 실제 발송, 수신,
알림 클릭 후 화면 이동까지 정상 동작을 확인했다.

Android 환경은 추후 실기기 검증을 진행할 예정이다.

## 2. 기술 구성

| 기술              | 용도                                        |
| ----------------- | ------------------------------------------- |
| PWA               | 웹 애플리케이션 설치 및 독립 실행           |
| Service Worker    | 백그라운드 푸시 이벤트 수신 및 처리         |
| Push API          | 푸시 구독 생성 및 관리                      |
| Notifications API | 운영체제 알림 표시                          |
| Web Push Protocol | 서버에서 브라우저 푸시 서비스로 메시지 발송 |
| VAPID             | 푸시 발송 서버 인증                         |

표준 Web Push 프로토콜을 기반으로 구현하는 것을 제안한다.

현재 검증 범위에서는 별도의 Firebase Cloud Messaging(FCM) SDK
연동 없이 실제 푸시 발송 및 수신이 가능함을 확인했다.

## 3. 프론트엔드 및 백엔드 역할 분담

| 작업                                 | Frontend | Backend |
| ------------------------------------ | :------: | :-----: |
| PWA 설치 환경 구성                   |    ✅    |         |
| Service Worker 등록 및 관리          |    ✅    |         |
| 사용자 알림 권한 요청                |    ✅    |         |
| VAPID 키 발급 및 관리                |          |   ✅    |
| VAPID 공개키 적용                    |    ✅    |         |
| Push 구독 생성                       |    ✅    |         |
| Push 구독 정보 서버 전달             |    ✅    |         |
| 사용자별 구독 정보 저장              |          |   ✅    |
| 사용자 알림 설정 관리                |    ✅    |   ✅    |
| 알림 발송 조건 및 대상 판단          |          |   ✅    |
| Web Push 메시지 발송                 |          |   ✅    |
| Push 이벤트 수신 및 알림 표시        |    ✅    |         |
| 알림 클릭 및 관련 화면 이동          |    ✅    |         |
| 구독 해제 처리                       |    ✅    |   ✅    |
| 만료 및 유효하지 않은 구독 정보 정리 |          |   ✅    |

## 4. Web Push 동작 흐름

### 4.1. 푸시 구독 등록

```mermaid
sequenceDiagram
    actor User as 사용자
    participant FE as Frontend
    participant PS as Push Service
    participant BE as Backend
    participant DB as Database

    User->>FE: 알림 활성화 요청
    FE->>User: 알림 권한 요청
    User-->>FE: 알림 권한 허용
    FE->>FE: Service Worker 활성화 확인
    FE->>PS: VAPID 공개키를 이용한 구독 요청
    PS-->>FE: PushSubscription 반환
    FE->>BE: 구독 등록 API 호출
    BE->>DB: 사용자별 구독 정보 저장 및 갱신
    DB-->>BE: 저장 완료
    BE-->>FE: 구독 등록 결과 반환
```

### 4.2. 푸시 메시지 발송 및 수신

```mermaid
sequenceDiagram
    participant BE as Backend
    participant DB as Database
    participant PS as Push Service
    participant SW as Service Worker
    actor User as 사용자

    BE->>BE: 돌봄 관련 이벤트 발생
    BE->>DB: 알림 대상 및 사용자 알림 설정 조회
    DB-->>BE: 발송 대상 및 구독 정보 반환
    BE->>PS: VAPID 인증 및 Web Push 발송
    PS-->>BE: 발송 요청 접수 결과 반환
    PS->>SW: Push 메시지 전달
    SW->>User: 운영체제 알림 표시
    User->>SW: 알림 클릭
    SW->>User: 관련 화면 실행 및 이동
```

## 5. VAPID 키 관리

VAPID(Voluntary Application Server Identification)는
Web Push 발송 서버를 식별하고 인증하기 위한 방식이다.

### 5.1. 키별 역할

| 구분        | 사용 위치         | 역할                             |
| ----------- | ----------------- | -------------------------------- |
| Public Key  | Frontend, Backend | Push 구독 생성 및 발송 서버 식별 |
| Private Key | Backend           | Web Push 발송 요청 인증 서명     |

### 5.2. 관리 정책

- 서비스용 VAPID 키는 백엔드에서 발급 및 관리한다.
- 프론트엔드에는 공개키만 전달한다.
- 개인키는 서버의 환경변수 또는 별도의 비밀 관리 시스템에서 관리한다.
- 개인키는 클라이언트 코드 및 Git 저장소에 포함하지 않는다.
- 개발 환경과 운영 환경의 VAPID 키는 분리하여 관리하는 것을 권장한다.
- VAPID 키 변경 시 기존 구독의 재등록이 필요할 수 있으므로 변경 정책을 협의한다.

### 5.3. 프론트엔드 공개키 적용 방식

환경변수를 통해 공개키를 관리하는 방식을 우선 제안한다.

```dotenv
VITE_VAPID_PUBLIC_KEY=YOUR_VAPID_PUBLIC_KEY
```

필요한 경우 백엔드에서 공개키 조회 API를 제공하는 방식도 고려할 수 있다.

| 방식            | 장점                             | 단점                                  |
| --------------- | -------------------------------- | ------------------------------------- |
| 환경변수        | 구현 및 관리가 간단함            | 공개키 변경 시 프론트엔드 재빌드 필요 |
| 공개키 조회 API | 백엔드에서 공개키 중앙 관리 가능 | 추가 API 요청 및 예외 처리 필요       |

## 6. API 명세 초안

### 6.1. Push 구독 등록

로그인한 사용자의 현재 브라우저 및 기기에서 생성한 Push 구독 정보를 등록한다.

| 항목         | 내용                      |
| ------------ | ------------------------- |
| Method       | POST                      |
| URL          | `/api/push/subscriptions` |
| 인증         | 필요                      |
| Content-Type | application/json          |

#### Request Body

```json
{
  "endpoint": "https://web.push.apple.com/...",
  "expirationTime": null,
  "keys": {
    "p256dh": "PUBLIC_ENCRYPTION_KEY",
    "auth": "AUTH_SECRET"
  }
}
```

#### Request 필드

| 필드           | 타입             | 필수 여부 | 설명                               |
| -------------- | ---------------- | :-------: | ---------------------------------- |
| endpoint       | String           |     O     | 푸시 메시지를 발송할 구독 주소     |
| expirationTime | Number 또는 null |     X     | 구독 만료 시각(Epoch milliseconds) |
| keys           | Object           |     O     | 메시지 암호화 관련 정보            |
| keys.p256dh    | String           |     O     | 메시지 암호화에 사용되는 공개키    |
| keys.auth      | String           |     O     | 메시지 암호화에 사용되는 인증 정보 |

#### Response 예시

```json
{
  "subscriptionId": 1
}
```

#### 처리 조건

- 로그인 인증 정보를 통해 사용자를 식별한다.
- 요청 본문에서 별도의 사용자 ID를 전달받지 않는다.
- 동일한 구독 정보의 중복 등록을 방지한다.
- 동일 사용자의 기존 구독 정보가 변경된 경우 갱신한다.
- 한 사용자가 여러 기기에서 구독할 수 있도록 지원한다.
- 요청된 endpoint의 유효성과 허용된 발송 대상 여부를 검증한다.
- 다른 사용자에게 연결된 구독 정보의 처리 정책은 별도로 협의한다.

### 6.2. Push 구독 해제

현재 사용자의 특정 기기에 등록된 Push 구독 정보를 삭제한다.

| 항목   | 내용                                       |
| ------ | ------------------------------------------ |
| Method | DELETE                                     |
| URL    | `/api/push/subscriptions/{subscriptionId}` |
| 인증   | 필요                                       |

#### Path Parameter

| 필드           | 타입 | 필수 여부 | 설명                              |
| -------------- | ---- | :-------: | --------------------------------- |
| subscriptionId | Long |     O     | 구독 등록 시 발급받은 구독 식별자 |

#### Response 예시

```http
204 No Content
```

#### 처리 조건

- 로그인한 사용자에게 속한 구독 정보만 삭제할 수 있다.
- 현재 기기의 구독 해제 시 다른 기기의 구독은 유지한다.
- 프론트엔드에서 구독 식별자를 관리하거나 복구할 수 있는 방식을 협의한다.
- 이미 해제된 구독에 대한 중복 요청 처리 정책을 협의한다.

#### 구독 해제가 필요한 상황

- 사용자가 해당 기기의 푸시 알림을 비활성화한 경우
- 로그아웃
- 계정 전환
- 회원 탈퇴

회원 탈퇴 시에는 해당 사용자의 모든 구독 정보를 삭제한다.

### 6.3. VAPID 공개키 조회 (선택)

백엔드에서 VAPID 공개키를 관리하고 프론트엔드에 제공하는 방식을
채택할 경우 사용한다.

| 항목   | 내용                         |
| ------ | ---------------------------- |
| Method | GET                          |
| URL    | `/api/push/vapid-public-key` |
| 인증   | 협의 필요                    |

#### Response 예시

```json
{
  "publicKey": "VAPID_PUBLIC_KEY"
}
```

프론트엔드 환경변수를 통해 공개키를 관리하는 경우 해당 API는 생략할 수 있다.

## 7. 구독 정보 저장 구조

### 7.1. 테이블 구조 제안

**push_subscription**

| 컬럼            | 타입 예시          | 설명                    |
| --------------- | ------------------ | ----------------------- |
| id              | BIGINT             | 구독 식별자(PK)         |
| user_id         | BIGINT             | 사용자 식별자(FK)       |
| endpoint        | TEXT               | 푸시 발송 주소          |
| p256dh          | TEXT               | 메시지 암호화 공개키    |
| auth            | TEXT               | 메시지 암호화 인증 정보 |
| expiration_time | DATETIME, nullable | 구독 만료 시각          |
| created_at      | DATETIME           | 최초 등록 시각          |
| updated_at      | DATETIME           | 마지막 갱신 시각        |

실제 테이블 및 컬럼명은 백엔드 프로젝트의 데이터베이스 설계 규칙을 따른다.

### 7.2. 사용자와 구독 정보의 관계

한 사용자가 여러 기기 및 브라우저에서 서비스를 이용할 수 있으므로
사용자와 Push 구독 정보는 1:N 관계로 설계하는 것을 제안한다.

```mermaid
erDiagram
    USER ||--o{ PUSH_SUBSCRIPTION : has

    USER {
        bigint id PK
    }

    PUSH_SUBSCRIPTION {
        bigint id PK
        bigint user_id FK
        text endpoint
        text p256dh
        text auth
        datetime expiration_time
        datetime created_at
        datetime updated_at
    }
```

#### 다중 기기 구독 예시

```text
사용자 A
├── Mac Safari 구독
├── iPhone PWA 구독
└── Android Chrome 구독
```

사용자 A에게 알림을 발송하는 경우 해당 사용자의 활성화된 구독 정보를
조회하여 각 기기에 개별적으로 발송한다.

### 7.3. 데이터 관리 정책

- 동일한 endpoint의 중복 저장을 방지한다.
- 구독 정보 변경 시 기존 데이터를 갱신한다.
- 만료되거나 유효하지 않은 구독 정보는 정리한다.
- 사용자 탈퇴 시 관련 구독 정보를 모두 삭제한다.
- endpoint 및 인증 정보는 민감한 정보로 취급한다.
- 구독 정보 원문이 서버 로그에 노출되지 않도록 관리한다.

## 8. 푸시 메시지 데이터 구조

### 8.1. 메시지 형식 제안

백엔드에서 프론트엔드의 Service Worker로 전달할 메시지 형식이다.

```json
{
  "notificationId": 123,
  "type": "CARE_REQUEST",
  "title": "돌봄 요청",
  "body": "초코의 산책 담당 요청이 도착했어요.",
  "url": "/care"
}
```

### 8.2. 필드 설명

| 필드           | 타입   | 설명                                 |
| -------------- | ------ | ------------------------------------ |
| notificationId | Long   | 알림 식별자                          |
| type           | String | 알림 유형                            |
| title          | String | 알림 제목                            |
| body           | String | 알림 본문                            |
| url            | String | 알림 클릭 시 이동할 서비스 내부 경로 |

현재 PoC에서는 `title`, `body`, `url` 필드를 사용하여 동작을 검증했다.

`notificationId`와 `type` 필드는 실제 서비스 연동 시 추가하는 것을 제안한다.

### 8.3. 알림 유형 예시

| 알림 유형      | type          | 이동 경로 예시 |
| -------------- | ------------- | -------------- |
| 돌봄 공백 발생 | CARE_GAP      | `/`            |
| 돌봄 담당 요청 | CARE_REQUEST  | `/care`        |
| 담당 요청 수락 | CARE_ACCEPTED | `/care`        |
| 담당 요청 거절 | CARE_REJECTED | `/care`        |

실제 알림 유형 및 이동 경로는 기획과 API 명세에 따라 확정한다.

### 8.4. 알림 클릭 처리

- Service Worker에서 `notificationclick` 이벤트를 처리한다.
- 실행 중인 앱이 있는 경우 기존 화면을 활성화하고 대상 경로로 이동한다.
- 실행 중인 앱이 없는 경우 새로운 화면을 실행한다.
- 이동 경로는 서비스 내부 경로만 허용한다.
- 로그인이 필요한 화면은 인증 상태를 확인한 후 접근하도록 처리한다.
- 알림 클릭 시 읽음 처리 여부는 별도로 협의한다.

## 9. 사용자 알림 설정 관리

운영체제의 알림 권한과 서비스 내부의 알림 설정을 구분하여 관리한다.

| 구분               | 관리 주체          | 설명                                     |
| ------------------ | ------------------ | ---------------------------------------- |
| 운영체제 알림 권한 | 사용자 및 브라우저 | 기기에서 알림 표시 허용 여부             |
| Push 구독 상태     | Frontend, Backend  | 해당 기기의 푸시 구독 등록 여부          |
| 서비스 알림 설정   | Backend            | 사용자별 알림 유형에 따른 발송 허용 여부 |

### 9.1. 발송 조건

백엔드에서 다음 조건을 확인한 후 푸시 메시지를 발송한다.

- 유효한 알림 대상 사용자 존재
- 해당 사용자의 알림 유형별 수신 설정 활성화
- 해당 사용자의 유효한 Push 구독 정보 존재
- 해당 이벤트의 알림 발송 조건 충족

### 9.2. 알림함과 Web Push의 관계

서비스 내 알림함과 운영체제 푸시 알림을 분리하여 관리하는 것을 제안한다.

- 알림 이벤트 발생 시 서비스 정책에 따라 알림 이력을 저장한다.
- 푸시 수신 조건을 충족하는 사용자에게 Web Push를 발송한다.
- 푸시 발송 실패가 서비스 내 알림 이력 저장에 영향을 주지 않도록 한다.
- 푸시 알림을 허용하지 않은 사용자도 정책에 따라 알림함에서 알림을 확인할 수 있도록 한다.

알림 이력 저장 조건과 알림 설정의 적용 범위는 기획 및 백엔드와 협의한다.

## 10. 예외 처리

### 10.1. 프론트엔드 예외 처리

| 상황                     | 처리 방안                                  |
| ------------------------ | ------------------------------------------ |
| Push API 미지원          | 지원하지 않는 환경임을 안내                |
| 알림 권한 미결정         | 사용자 동작을 통해 권한 요청               |
| 알림 권한 거부           | 브라우저 또는 운영체제 설정 변경 방법 안내 |
| Service Worker 등록 실패 | 오류 기록 및 재시도 처리                   |
| Push 구독 생성 실패      | 오류 안내 및 재시도 처리                   |
| 구독 등록 API 실패       | 서버 등록 상태 확인 및 재시도              |
| 기존 구독 만료           | 구독 상태 확인 후 재등록                   |
| 로그아웃 및 계정 전환    | 기존 사용자와 현재 기기의 구독 연결 해제   |

### 10.2. 백엔드 예외 처리

Push Service에서 반환하는 HTTP 응답 코드에 따라 처리한다.

| 응답 코드 | 의미                     | 처리 방안                      |
| --------- | ------------------------ | ------------------------------ |
| 201       | 발송 요청 접수 성공      | 정상 처리                      |
| 400       | 잘못된 요청              | 메시지 및 구독 정보 확인       |
| 401       | 인증 실패                | VAPID 인증 설정 확인           |
| 403       | 인증 또는 권한 오류      | VAPID 키 및 발송 권한 확인     |
| 404       | 구독 주소를 찾을 수 없음 | 구독 유효성 확인 및 정리       |
| 410       | 만료되거나 해제된 구독   | 해당 구독 정보 삭제            |
| 413       | 메시지 크기 초과         | 메시지 크기 조정               |
| 429       | 요청 횟수 제한           | Retry-After 등을 고려한 재시도 |
| 5xx       | Push Service 서버 오류   | 제한된 횟수의 점진적 재시도    |

실제 응답 코드 및 오류 내용은 Push Service에 따라 달라질 수 있다.

HTTP 201 응답은 Push Service가 발송 요청을 정상적으로 접수했음을 의미하며,
최종 사용자의 실제 알림 수신을 보장하지 않는다.

## 11. 플랫폼별 제약사항

| 항목              | macOS | iOS  | Android |
| ----------------- | ----- | ---- | ------- |
| 실기기 검증       | 완료  | 완료 | 예정    |
| PWA 설치          | 정상  | 정상 | 미검증  |
| Push 구독         | 정상  | 정상 | 미검증  |
| 백그라운드 수신   | 정상  | 정상 | 미검증  |
| 앱 종료 후 수신   | 정상  | 정상 | 미검증  |
| 알림 클릭 후 이동 | 정상  | 정상 | 미검증  |

### 공통

- 실제 서비스에서는 HTTPS 환경이 필요하다.
- 사용자 동작을 기반으로 알림 권한을 요청한다.
- 운영체제 알림 설정 및 집중 모드에 따라 표시 여부가 달라질 수 있다.
- 기기 및 브라우저 환경에 따라 서로 다른 Push 구독 정보가 생성된다.
- 네트워크 환경 및 기기 상태에 따라 알림 수신이 지연될 수 있다.

### iOS

- iOS 16.4 이상에서 홈 화면에 추가된 웹 앱을 통해 Web Push를 지원한다.
- Safari에서 서비스를 이용하는 사용자에게 홈 화면 추가 방법을 안내할 필요가 있다.
- 사용자에게 표시되는 알림을 전제로 Web Push를 사용한다.

## 12. 보안 고려사항

- VAPID 개인키는 서버에서만 관리한다.
- Push 구독 등록 및 해제 API에 사용자 인증을 적용한다.
- 구독 정보에 대한 사용자별 접근 권한을 검증한다.
- 구독 endpoint를 서버 발송 대상으로 사용하기 전에 유효성을 검증한다.
- 구독 endpoint 및 인증 정보가 외부에 노출되지 않도록 관리한다.
- 푸시 메시지에 민감한 개인정보를 포함하지 않도록 주의한다.
- 알림 클릭 시 외부 URL로의 임의 이동을 제한한다.
- 로그아웃 후 이전 사용자의 알림이 전달되지 않도록 처리한다.

## 13. 백엔드 협의 필요 사항

### 인증 및 구독 관리

- [ ] 서비스용 VAPID 키 발급 및 관리 주체 확정
- [ ] VAPID 공개키 전달 방식 확정
- [ ] Push 구독 등록 및 해제 API 명세 확정
- [ ] 구독 식별자 관리 및 복구 방식 확정
- [ ] 사용자별 다중 기기 구독 관리 방식 확정
- [ ] 로그아웃 및 계정 전환 시 구독 처리 정책 확정
- [ ] 만료 및 유효하지 않은 구독 정보 정리 정책 확정

### 알림 발송

- [ ] 백엔드 Web Push 발송 라이브러리 선정
- [ ] 푸시 발송 대상 및 발송 시점 확정
- [ ] 알림 유형별 메시지 데이터 구조 확정
- [ ] 알림 유형별 이동 경로 확정
- [ ] 알림 발송 실패 및 재시도 정책 확정
- [ ] 메시지 유효기간(TTL) 및 중복 발송 방지 정책 확정

### 서비스 정책

- [ ] 사용자 알림 설정과 Web Push 발송 조건 연동
- [ ] 서비스 내 알림함과 Web Push의 관계 확정
- [ ] 알림 클릭 시 읽음 처리 여부 확정
- [ ] 알림 권한 거부 사용자에 대한 안내 정책 확정

### 추가 검증

- [ ] Android 실기기 Web Push 검증
- [ ] 실제 백엔드 연동 테스트
- [ ] 동일 사용자 다중 기기 발송 테스트
- [ ] 로그아웃 후 알림 미수신 테스트
- [ ] 계정 전환 후 알림 수신 대상 검증
- [ ] 알림 비활성화 및 재활성화 테스트
- [ ] 구독 만료 및 재등록 테스트

## 14. 참고 자료

- [PWA 및 Web Push 기술 사전 검증](./pwa-web-push-poc.md)
- [MDN - Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
- [MDN - Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API)
- [MDN - Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [MDN - PushManager.subscribe()](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)
- [WebKit - Meet Web Push](https://webkit.org/blog/12945/meet-web-push/)
- [WebKit - Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [RFC 8030 - Web Push Protocol](https://www.rfc-editor.org/rfc/rfc8030)
- [RFC 8292 - VAPID](https://www.rfc-editor.org/rfc/rfc8292)
- [web-push - Node.js Library](https://github.com/web-push-libs/web-push)
