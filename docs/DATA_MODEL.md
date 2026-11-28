# DATA_MODEL.md — Dữ liệu, localStorage, xuất/nhập

## 1. Nguyên tắc

- Mọi dữ liệu người chơi ở `localStorage` của trình duyệt. Không gửi đi đâu.
- Dữ liệu là **thống kê tổng hợp**, không lưu nhật ký từng phím của mọi lượt chơi.
- `SCHEMA_VERSION = 1`. Mọi bản ghi và file xuất mang `schemaVersion` để migrate sau này.
- Tiền tố khoá riêng `tfg:v1:` để không đụng các trang `file://` khác (Chrome gộp mọi `file://` vào một kho chung).
- ID là chuỗi ngẫu nhiên 128-bit hex (tự sinh, **không** phụ thuộc `crypto.randomUUID` vì có thể không có trên `file://`; ưu tiên `crypto.getRandomValues` nếu có, fallback `Math.random` ở lớp storage — engine vẫn cấm `Math.random`, nhưng việc sinh ID nằm ngoài engine).
- Ngày dạng chuỗi `YYYY-MM-DD` theo **giờ địa phương**.

## 2. Khoá localStorage

| Key | Nội dung |
|---|---|
| `tfg:v1:index` | `{ schemaVersion, profiles: [{id, name, avatarId, createdAt, lastPlayedAt}], activeId }` |
| `tfg:v1:global` | `{ schemaVersion, lang }` (ngôn ngữ cho màn chọn hồ sơ) |
| `tfg:v1:profile:<id>` | JSON của `Profile` (mục 3) |
| `tfg:v1:quarantine:<timestamp>` | bản sao dữ liệu hỏng chờ cứu |
| `tfg:v1:probe` | khoá thử ghi lúc khởi động (xoá ngay) |

Mỗi hồ sơ một key riêng: hỏng một hồ sơ không kéo theo hồ sơ khác. Ghi `profile` rồi mới cập nhật `index` (nếu ngắt giữa chừng, hồ sơ mồ côi được phát hiện lúc khởi động và thêm lại vào index).

**Dung lượng mục tiêu:** mỗi hồ sơ 50–150 KB, trần mềm 400 KB. Giới hạn: tối đa 100 `sessions` gần nhất; `activity` tối đa 120 ngày; `keyStats` chỉ là tổng số theo phím.

## 3. Kiểu dữ liệu (TypeScript)

```ts
export const SCHEMA_VERSION = 1;

export interface Profile {
  schemaVersion: number;
  id: string;                  // hex ngẫu nhiên
  name: string;                // 2–16 ký tự, đã sanitize
  avatarId: string;            // thuộc danh sách avatar có sẵn
  createdAt: string;           // ISO 8601 UTC
  updatedAt: string;           // ISO 8601 UTC
  revision: number;            // tăng 1 mỗi lần ghi

  settings: ProfileSettings;
  progress: Progress;
  keyStats: Record<string, KeyStat>;   // khoá = ký tự hoặc code chuẩn hoá (xem mục 5)
  sessions: SessionSummary[];          // tối đa 100, mới nhất cuối
  records: Records;
  streak: StreakState;
  activity: Record<string, DayActivity>; // khoá = 'YYYY-MM-DD', tối đa 120 ngày
  badges: Record<string, BadgeEarned>;   // khoá = badgeId
  totals: Totals;
  backup: BackupState;
}

export interface ProfileSettings {
  lang: 'en' | 'vi';
  soundOn: boolean;
  volume: number;              // 0..1
  keyboardHint: 'auto' | 'always' | 'never';
  dailyGoalMin: 3 | 5 | 10;
  assist: boolean;
  fontScale: 'm' | 'l' | 'xl';
  reducedMotion: boolean;
  fingerPatterns: boolean;
  layoutId: string;            // 'qwerty-us'
}

export interface Progress {
  units: Record<string, UnitProgress>; // khoá = unitId: 'L0', 'L1.1', 'G1.1', 'B1', ...
  lesson0Done: boolean;
}

export interface UnitProgress {
  attempts: number;
  passed: boolean;
  bestStars: 0 | 1 | 2 | 3;     // lesson: 0 chưa đạt, 1 đạt ≥90%, 2 ≥95%, 3 ≥98%
  bestScore: number;            // lesson có thể = 0
  bestAccuracy: number;         // 0..1
  bestWpm: number;
  firstPassedAt?: string;       // ISO
  lastPlayedAt?: string;
}

export interface KeyStat {
  n: number;        // số lần gõ (lần đầu tại mỗi ký tự yêu cầu)
  err: number;      // số lần sai
  ms: number;       // tổng thời gian phản ứng (ms) của các lần đúng
  msN: number;      // số mẫu thời gian phản ứng
}

export interface SessionSummary {
  id: string;
  at: string;                  // ISO UTC lúc kết thúc
  localDate: string;           // 'YYYY-MM-DD' lúc kết thúc (giờ địa phương)
  mode: 'lesson' | 'game' | 'weak';
  unitId: string;
  score: number;
  accuracy: number;            // 0..1
  wpm: number;
  maxCombo: number;
  activeMs: number;            // thời gian chủ động
  result: 'passed' | 'failed' | 'flooded' | 'quit';
  stars: 0 | 1 | 2 | 3;
  maxWater?: number;           // 0..100 (game)
  hintMode: 'full' | 'color' | 'next' | 'hidden';
  assist: boolean;
  peeks: number;               // số lần "nhìn trộm"
  speedMulEnd?: number;        // độ khó thích ứng cuối phiên
}

export interface Records {
  top: TopEntry[];             // tối đa 10, sắp xếp điểm giảm dần
  perUnit: Record<string, { score: number; accuracy: number; wpm: number; at: string }>;
  bestCombo: number;
  bestWpm: number;
  bestAccuracy: number;        // chỉ tính phiên có ≥ 30 ký tự
}
export interface TopEntry { unitId: string; score: number; accuracy: number; wpm: number; at: string; localDate: string }

export interface StreakState {
  current: number;
  best: number;
  lastGoalDate: string | null;  // ngày gần nhất đạt mục tiêu
  freezes: number;              // 0..1 (xem GAME_RULES: tối đa 1)
  freezeWeek: string;           // 'YYYY-Www' tuần đã nạp freeze gần nhất
  frozenDates: string[];        // các ngày đã dùng freeze (tối đa 60)
}

export interface DayActivity { ms: number; sessions: number; goalMet: boolean }

export interface BadgeEarned { at: string; localDate: string }

export interface Totals {
  points: number;
  activeMs: number;
  sessions: number;
  charsTyped: number;
  wordsTyped: number;
  weakPracticeDone: number;
  maxStageReached: number;
}

export interface BackupState {
  lastExportAt: string | null;
  lastExportSessions: number;       // totals.sessions tại lần xuất gần nhất
  lastExportStreak: number;         // streak.current tại lần xuất gần nhất
  lastReminderDismissedAt: string | null;
}
```

## 4. Định nghĩa phím yếu & thống kê

- `KeyStat` ghi theo **ký tự yêu cầu** (ví dụ `'a'`, `'A'` tách riêng, `' '`, `','`).
- Cập nhật khi kết thúc phiên (gộp từ buffer trong bộ nhớ). Thời gian phản ứng chỉ lấy ở lần gõ đúng đầu tiên cho ký tự đó, bỏ mẫu > 5000 ms (người chơi ngừng nghỉ).
- **Trọng số mới:** khi `n > 400`, co lại: `n = n*0.5, err = err*0.5, ms = ms*0.5, msN = msN*0.5` (làm "phai" dần lịch sử để phím đã cải thiện thoát khỏi danh sách yếu).
- Công thức phím yếu: xem GAME_RULES.md mục 9.

## 5. Định dạng file xuất

```json
{
  "app": "typing-fun-game",
  "format": "profile-export",
  "schemaVersion": 1,
  "appVersion": "0.1.0",
  "exportedAt": "2026-12-05T08:30:00.000Z",
  "profiles": [ { "...Profile..." } ],
  "checksum": "cyrb53:7f3a9c1e2b4d5"
}
```

- Xuất **một hồ sơ** → `profiles` có 1 phần tử. Xuất **tất cả** → nhiều phần tử.
- **Checksum:** `cyrb53` (hàm hash JS thuần 53-bit) trên chuỗi JSON chuẩn hoá của trường `profiles` (khoá sắp xếp, không khoảng trắng). Dùng để phát hiện file hỏng/sửa tay, **không phải chống gian lận**. Checksum sai → cảnh báo "File có thể bị hỏng hoặc đã bị chỉnh sửa. Vẫn nhập?" nhưng vẫn cho nhập sau xác nhận.
- Tên file: `typing-fun_<nickname-slug>_<YYYY-MM-DD>.json` (slug: chữ-số-gạch ngang, bỏ dấu tiếng Việt, fallback `profile`). Tải bằng `Blob` + `URL.createObjectURL` + `<a download>` (chạy được trên `file://`).
- Sau khi xuất thành công: cập nhật `backup.lastExportAt`, `lastExportSessions`, `lastExportStreak`; tặng badge `safe_keeper` lần đầu.

## 6. Nhập file

Trình tự (mọi bước lỗi đều hiện thông báo dễ hiểu, **không** thay đổi dữ liệu hiện có):

1. `<input type="file" accept=".json,application/json">`; chặn file > 5 MB.
2. `JSON.parse` trong `try/catch`.
3. Kiểm tra `app === 'typing-fun-game'`, `format`, `schemaVersion` là số.
4. `schemaVersion` > phiên bản hiện tại → báo "File được tạo bởi phiên bản mới hơn, hãy cập nhật game" và dừng. Nhỏ hơn → chạy chuỗi `migrate()` tuần tự.
5. Kiểm tra checksum (cảnh báo nếu sai).
6. **Validate và sanitize từng hồ sơ:** kiểu dữ liệu, khoảng giá trị (`accuracy` 0..1, `wpm` 0..300, số không âm, độ dài mảng/trần chuỗi), `name` ép về 2–16 ký tự, loại ký tự điều khiển, ép `avatarId` về danh sách hợp lệ; bỏ khoá thừa; cắt `sessions`/`activity` về trần. Giá trị không hợp lệ → thay mặc định, ghi vào báo cáo import.
7. Hiện **xem trước** mỗi hồ sơ: tên, avatar, ngày xuất, streak, số level đã qua, số badge.
8. Với từng hồ sơ, nếu **cùng `id`** đã tồn tại trên máy → hỏi **Gộp** hoặc **Thay thế**. Nếu `id` chưa có → tạo hồ sơ mới (không hỏi).
9. Ghi vào storage (từng hồ sơ một key) rồi mới cập nhật `index`. Báo thành công + tóm tắt.

## 7. Luật Gộp (merge) hai hồ sơ cùng `id`

Mục tiêu: không mất thành tích, không âm thầm giảm tiến độ.

| Trường | Quy tắc gộp |
|---|---|
| `name`, `avatarId`, `settings` | Lấy từ bản có `updatedAt` mới hơn |
| `progress.units[u]` | `passed` = OR; `bestStars/bestScore/bestAccuracy/bestWpm` = max; `attempts` = max; `firstPassedAt` = sớm hơn |
| `progress.lesson0Done` | OR |
| `keyStats` | Cộng `n/err/ms/msN` **không an toàn** (có thể đếm đôi nếu hai bản chung lịch sử). Quy tắc: lấy bản có `n` lớn hơn cho từng ký tự |
| `sessions` | Hợp theo `id` (không trùng), sắp theo `at`, giữ 100 mới nhất |
| `records.top` | Hợp theo (unitId, at, score), sắp điểm giảm, giữ 10 |
| `records.perUnit`, `bestCombo`, `bestWpm`, `bestAccuracy` | max |
| `streak.best` | max |
| `streak.current`, `lastGoalDate`, `freezes`, `freezeWeek`, `frozenDates` | Lấy nguyên khối từ bản có `lastGoalDate` mới hơn (nếu bằng nhau → bản có `current` lớn hơn) |
| `activity` | Hợp theo ngày: `ms` = max, `sessions` = max, `goalMet` = OR |
| `badges` | Hợp, giữ ngày nhận sớm hơn |
| `totals` | Mỗi trường lấy max (tránh đếm đôi) |
| `backup` | Đặt `lastExportAt = now` cho bản gộp nếu nhập từ file xuất mới nhất; các mốc khác giữ max |
| `revision` | max + 1 |

Gộp phải **idempotent** (gộp A với A ra A) và **giao hoán** về dữ liệu kết quả (trừ các trường "lấy bản mới hơn"). Unit test bắt buộc cho các tính chất này.

## 8. Migration

- Hàm `migrate(profile: unknown): Profile` chạy tuần tự từ `schemaVersion` cũ lên mới; mỗi bước là hàm riêng `vN_to_vN+1` có test với fixture.
- Khi khởi động, nếu `schemaVersion` đang lưu thấp hơn hiện tại: sao lưu bản gốc vào `tfg:v1:quarantine:migrate-<ts>` **trước** khi migrate.
- Phiên bản v1 là khởi điểm; luôn giữ thư mục `tests/fixtures/` với file xuất mẫu mỗi phiên bản.

## 9. Rủi ro nguồn gốc (origin) của `file://` và cách xử lý

- Chrome thường dùng **một kho localStorage chung** cho mọi trang `file://`; Firefox/Safari có thể tách theo đường dẫn file hoặc thư mục. **Đổi thư mục giải nén có thể làm mất dữ liệu** trên một số trình duyệt.
- Xử lý:
  1. README song ngữ nói rõ: "Giữ game trong cùng một thư mục và dùng cùng một trình duyệt."
  2. Nút **Sao lưu** nổi bật, **nhắc sao lưu** (mục 10).
  3. Màn Home luôn hiện "Sao lưu gần nhất: …".
  4. Lúc khởi động, nếu không có hồ sơ nào nhưng `localStorage` có key `tfg:` của schema lạ → cho cứu.
  5. Xin lưu bền bằng `navigator.storage.persist?.()` nếu API tồn tại (bỏ qua lặng lẽ nếu không).
- Cung cấp tài liệu hướng dẫn mở bản host tĩnh (GitHub Pages) như phương án ổn định hơn (ngoài phạm vi code).

## 10. Luật nhắc sao lưu

Hiện banner (đóng được, nhớ `lastReminderDismissedAt`, không hiện lại trong 24 giờ) khi **một** trong các điều kiện đúng:
- Chưa từng xuất và `totals.sessions ≥ 5`.
- `streak.current` đạt mốc 7, 14, 30, 60, 100 và `streak.current > backup.lastExportStreak` ở mốc đó.
- Đã ≥ 14 ngày kể từ `lastExportAt` **và** `totals.sessions - lastExportSessions ≥ 3`.
- Vừa mở khoá một Stage mới (kết thúc boss) và chưa xuất từ khi đó.

Banner không bao giờ chặn việc chơi. Nút hành động: **Sao lưu ngay** (đi thẳng tới tải file).

## 11. Ví dụ rút gọn một hồ sơ

```json
{
  "schemaVersion": 1,
  "id": "9f2c0b6a5e4d3c2b1a0f9e8d7c6b5a4f",
  "name": "Swift Owl",
  "avatarId": "owl",
  "createdAt": "2026-12-01T09:00:00.000Z",
  "updatedAt": "2026-12-05T08:29:10.000Z",
  "revision": 37,
  "settings": { "lang": "vi", "soundOn": true, "volume": 0.6, "keyboardHint": "auto", "dailyGoalMin": 5, "assist": false, "fontScale": "m", "reducedMotion": false, "fingerPatterns": false, "layoutId": "qwerty-us" },
  "progress": { "lesson0Done": true, "units": { "L1.1": { "attempts": 2, "passed": true, "bestStars": 2, "bestScore": 0, "bestAccuracy": 0.96, "bestWpm": 8.4 } } },
  "keyStats": { "f": { "n": 120, "err": 6, "ms": 54000, "msN": 114 } },
  "sessions": [],
  "records": { "top": [], "perUnit": {}, "bestCombo": 31, "bestWpm": 14.2, "bestAccuracy": 0.97 },
  "streak": { "current": 4, "best": 4, "lastGoalDate": "2026-12-05", "freezes": 1, "freezeWeek": "2026-W49", "frozenDates": [] },
  "activity": { "2026-12-05": { "ms": 412000, "sessions": 3, "goalMet": true } },
  "badges": { "first_lesson": { "at": "2026-12-01T09:10:00.000Z", "localDate": "2026-12-01" } },
  "totals": { "points": 4210, "activeMs": 2100000, "sessions": 14, "charsTyped": 3120, "wordsTyped": 0, "weakPracticeDone": 1, "maxStageReached": 1 },
  "backup": { "lastExportAt": null, "lastExportSessions": 0, "lastExportStreak": 0, "lastReminderDismissedAt": null }
}
```
