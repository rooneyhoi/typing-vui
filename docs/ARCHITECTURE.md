# ARCHITECTURE.md — Kiến trúc kỹ thuật

## 1. Quyết định kỹ thuật (đã chốt)

| Hạng mục | Quyết định | Lý do |
|---|---|---|
| Ngôn ngữ | TypeScript strict | An toàn khi mô hình dữ liệu và công thức nhiều |
| Build | Vite + `vite-plugin-singlefile` → `dist/index.html` | `file://` chặn ES module và fetch; cần một file |
| Game render | Canvas 2D thuần | Không framework, nhẹ, chạy tốt trên `file://` |
| UI menu/HUD/bàn phím ảo | DOM + SVG + CSS thuần | Dễ a11y, dễ animate |
| Lưu trữ | `localStorage` qua interface `Storage` | Đơn giản, ≤ vài trăm KB/hồ sơ |
| Âm thanh | Web Audio tổng hợp | Không file âm thanh |
| i18n | Từ điển TS `en`/`vi`, hàm `t()` | Nhúng bundle, kiểm tra key bằng script |
| Test | Vitest + Playwright (`file://` smoke) | Công thức game cần test cứng |
| PWA/Service Worker/IndexedDB/Phaser/Dexie | **Không dùng** | Không chạy hoặc không cần trên `file://` |

Dependency runtime: **không có** (mọi thứ tự viết). Dev dependency: `typescript`, `vite`, `vite-plugin-singlefile`, `vitest`, `@playwright/test`, `fonttools` (pyftsubset, chạy ngoài npm, chỉ dùng khi chuẩn bị font), và tiện ích zip (`archiver` hoặc script hệ điều hành) cho `release`.

## 2. Cấu trúc thư mục

```
typing-fun-game/
├─ CLAUDE.md
├─ docs/                      # các file spec này
├─ index.html                 # entry cho Vite (build sẽ nhúng tất cả)
├─ package.json  tsconfig.json  vite.config.ts  vitest.config.ts
├─ scripts/
│  ├─ validate-words.ts       # kiểm tra danh sách từ
│  ├─ check-i18n.ts           # key en/vi khớp, không chuỗi cứng
│  ├─ verify-file.ts          # Playwright mở file:// kiểm console/network
│  └─ release.ts              # build + zip + README
├─ assets-src/
│  └─ fonts/                  # woff2 đã subset (sẽ nhúng base64 lúc build)
├─ src/
│  ├─ main.ts                 # khởi động, device gate, chọn màn đầu
│  ├─ app/
│  │  ├─ screen-manager.ts    # chuyển màn trong bộ nhớ
│  │  ├─ screens/             # boot, profile-select, home, lesson, game, summary, records, badges, streak, backup, settings
│  │  └─ components/          # keyboard-view, hand-diagram, hud, toast, modal, button...
│  ├─ engine/                 # LOGIC THUẦN (không DOM, không Date.now, không Math.random)
│  │  ├─ prng.ts              # mulberry32
│  │  ├─ clock.ts             # interface Clock (tiêm vào)
│  │  ├─ drill.ts             # sinh bài tập, tiến trình drill
│  │  ├─ rain-game.ts         # state machine của game giọt nước
│  │  ├─ matcher.ts           # logic chọn/khoá target, khớp ký tự
│  │  ├─ difficulty.ts        # độ khó thích ứng
│  │  ├─ scoring.ts           # điểm, combo, sao
│  │  ├─ stats.ts             # accuracy, WPM, weak keys
│  │  ├─ streak.ts            # luật streak/freeze (nhận "today" từ ngoài)
│  │  ├─ badges.ts            # đánh giá điều kiện badge
│  │  └─ unlock.ts            # luật mở khoá
│  ├─ render/
│  │  ├─ canvas-stage.ts      # canvas, scale 1280x720, HiDPI, vòng lặp rAF
│  │  ├─ rain-renderer.ts     # vẽ game giọt nước (implements GameSkin)
│  │  ├─ house.ts             # vẽ ngôi nhà + tâm trạng
│  │  └─ particles.ts         # hạt (có trần số lượng)
│  ├─ input/
│  │  └─ keyboard-input.ts    # keydown → InputEvent chuẩn hoá (xem mục 5)
│  ├─ audio/
│  │  └─ synth.ts             # Web Audio sfx
│  ├─ storage/
│  │  ├─ storage.ts           # interface Storage + LocalStorageImpl + MemoryStorageImpl
│  │  ├─ schema.ts            # kiểu dữ liệu, SCHEMA_VERSION
│  │  ├─ migrate.ts           # migrate theo schemaVersion
│  │  ├─ export-import.ts     # xuất/nhập JSON, checksum, merge
│  │  └─ hash.ts              # cyrb53 (thuần JS)
│  ├─ i18n/
│  │  ├─ index.ts             # t(), setLang(), format số/ngày
│  │  ├─ en.ts
│  │  └─ vi.ts
│  ├─ data/
│  │  ├─ keyboards/qwerty-us.ts   # cấu hình bàn phím (nguồn duy nhất về layout)
│  │  ├─ keyboards/index.ts       # registry layout
│  │  ├─ curriculum.ts            # stage, lesson, game level (từ LEVELS.md)
│  │  ├─ words/                   # danh sách từ theo nhóm
│  │  ├─ badges.ts                # định nghĩa badge
│  │  └─ avatars.ts / nicknames.ts
│  └─ styles/                 # CSS thuần, biến CSS, theme token
└─ tests/
   ├─ engine/*.test.ts
   ├─ storage/*.test.ts
   └─ e2e/file-smoke.spec.ts
```

## 3. Ranh giới module (dependency rule)

```
data  ◀── engine ◀── app (screens) ──▶ render / input / audio
                         │
                         └──▶ storage
```

- `engine` chỉ phụ thuộc `data` (kiểu và hằng số) và các interface tiêm vào (`Clock`, `Rng`). Không import ngược `app`, `render`, `storage`.
- `app` điều phối: lấy input → đưa vào engine → đọc trạng thái engine → render/phát âm → ghi `storage` khi kết thúc session.
- `render` không chứa luật game. `rain-renderer` chỉ đọc snapshot trạng thái của engine.
- `storage` chỉ biết kiểu dữ liệu (`schema.ts`), không biết luật game.

## 4. Vòng lặp game

- **Fixed timestep 60 Hz** cho `engine.update(dt)` (dt cố định 1/60 s, cộng dồn bằng accumulator, trần 5 bước/khung để tránh "spiral of death"). Render chạy theo `requestAnimationFrame`, nội suy vị trí cho mượt.
- **Input không đi qua khung hình:** `keydown` gọi thẳng `engine.handleKey(key, tMs)` (đồng bộ). Engine lưu sự kiện và xử lý ở lần `update` kế hoặc ngay lập tức nếu thiết kế yêu cầu (đề xuất: xử lý ngay trong `handleKey` để phản hồi tức thì; `update` chỉ lo chuyển động, spawn, nước, thời gian).
- Engine nhận `Clock` (thời gian logic = tổng dt, không phải đồng hồ hệ thống) và `Rng` (seeded). Test chạy engine headless, bước thời gian bằng tay.
- Khi tạm dừng: dừng accumulator, không cộng thời gian chủ động.

### Snapshot cho renderer

Engine phơi ra `getSnapshot(): GameSnapshot` (đối tượng bất biến theo quy ước, tái sử dụng buffer để giảm GC) gồm: danh sách target {id, text, typedCount, x, y, state}, mực nước, combo, điểm, thời gian, sự kiện trong khung (pop, miss, wrong, comboUp, ...). Renderer và audio **đọc sự kiện** từ snapshot để phát hiệu ứng, không tự suy diễn từ trạng thái.

## 5. Input pipeline

```
window.keydown ─▶ keyboard-input.ts (chuẩn hoá) ─▶ InputEvent ─▶ app ─▶ engine
```

```ts
type InputEvent =
  | { type: 'char'; key: string; code: string; shift: boolean; tMs: number }
  | { type: 'control'; name: 'Escape' | 'Enter' | 'Space' | 'Tab' | 'Backspace' | 'Arrow'; tMs: number }
  | { type: 'ime-warning' }            // isComposing / Process / Dead
  | { type: 'capslock'; on: boolean }; // getModifierState('CapsLock')
```

Quy tắc chi tiết ở SPEC.md mục 9. `keyboard-input.ts` là nơi duy nhất gọi `addEventListener('keydown')` cho gameplay.

## 6. Theme/Skin (chuẩn bị mở rộng, KHÔNG làm thêm theme ở MVP)

Engine game sinh ra **target chuyển động** (vị trí, vận tốc, văn bản). "Giọt nước rơi" chỉ là một skin.

```ts
interface GameSkin {
  id: 'rain' | 'fire';        // sau này: 'balloons' | 'rocks'
  direction: 'down' | 'up';   // MVP chỉ 'down'
  hazardLabel: string;        // i18n key: "water" / ...
  render(ctx: CanvasRenderingContext2D, snap: GameSnapshot, t: number): void;
  sfx: SfxMap;
}
```

MVP: cài `rain` và `fire` (khác nhau về bảng màu, hình giọt và cách vẽ mực nước; cùng một engine, `RainRenderer` nhận `theme`). Đừng trừu tượng hoá quá mức: chỉ giữ interface này và `direction` để khỏi phải viết lại engine khi thêm bong bóng/đá.

## 7. Thiết kế storage

```ts
interface Storage {
  listProfiles(): ProfileSummary[];
  getActiveProfileId(): string | null;
  setActiveProfileId(id: string | null): void;
  createProfile(name: string, avatarId: string): Profile;
  getProfile(id: string): Profile | null;
  saveProfile(p: Profile): SaveResult;       // ghi atomic 1 key
  deleteProfile(id: string): void;
  getGlobalSettings(): GlobalSettings;
  setGlobalSettings(s: GlobalSettings): void;
  isPersistent(): boolean;                   // false nếu đang dùng MemoryStorage
}
```

- `LocalStorageImpl`: chi tiết khoá trong DATA_MODEL.md. Bọc `try/catch`; khi `setItem` ném lỗi (đầy/bị chặn) → trả `SaveResult {ok:false, reason}` để UI báo cho người dùng và gợi ý Xuất file ngay.
- `MemoryStorageImpl`: dùng khi localStorage không có (ẩn danh/bị chặn). Banner "Dữ liệu sẽ mất khi đóng tab, hãy Xuất file".
- **Đa tab:** lắng nghe sự kiện `storage`; nếu profile đang mở bị tab khác sửa → hiện toast "Hồ sơ đã được cập nhật ở tab khác, đang tải lại" và nạp lại (last-write-wins; không merge tự động).
- **Ghi dữ liệu:** chỉ ghi khi **kết thúc session/drill** và khi đổi cài đặt, không ghi mỗi phím (tránh chậm và hao).
- **Chống hỏng:** mỗi key có `revision`; đọc lỗi JSON → đưa key hỏng vào `tfg:v1:quarantine:<ts>` rồi tạo hồ sơ trống nếu cần, kèm thông báo; **không bao giờ xoá âm thầm**.

## 8. i18n

- `t(key, params?)`; key kiểu `home.continue`, `lesson.drillN`; tham số `{n}`, hỗ trợ số nhiều qua helper (`plural(n, {one, other})`; tiếng Việt không chia số nhiều).
- `en.ts` là nguồn chuẩn của **kiểu** key (`type MessageKey = keyof typeof en`); `vi.ts` phải đủ key, nếu thiếu thì `check:i18n` và TypeScript đều lỗi.
- `check:i18n` còn quét `src/**` (trừ `src/i18n/**` và `tests/**`) tìm chuỗi tiếng Việt có dấu viết cứng và các chuỗi hiển thị nghi vấn; báo lỗi.
- Đổi ngôn ngữ **tức thì** (render lại màn hiện tại), không reload trang.
- Dữ liệu bài gõ (chữ, từ, câu) là **tiếng Anh** và nằm ngoài i18n. Lời hướng dẫn và tên bài là i18n.
- Định dạng ngày: `Intl.DateTimeFormat` với `lang`. Số: `Intl.NumberFormat`.

## 9. Font

- Subset woff2 chỉ Latin + Latin Extended Additional (đủ dấu tiếng Việt) + ký tự bài tập (ASCII + dấu câu). Hai họ font tối đa; mỗi họ ≤ 2 weight. Nhúng bằng `@font-face` với data URI (qua `?inline` import hoặc plugin).
- Kiểm thử hiển thị đầy đủ: `ắ ằ ẳ ẵ ặ ê ế ề ể ễ ệ ơ ờ ớ ở ỡ ợ ư ừ ứ ử ữ ự đ` và chữ in hoa tương ứng.
- Cung cấp stack dự phòng: `system-ui, "Segoe UI", Roboto, Arial, sans-serif`.

## 10. Canvas và scale

- Toạ độ logic 1280×720. Canvas có kích thước CSS theo cửa sổ (giữ 16:9, letterbox), kích thước buffer = CSS × `devicePixelRatio` (trần 2 để tiết kiệm trên màn 4K).
- Lắng nghe `resize` (debounce). Không dùng `ResizeObserver` bắt buộc (nhưng được phép).
- Bàn phím ảo và HUD là DOM đặt chồng/đặt dưới canvas theo bố cục CSS grid; cũng co theo cùng hệ số scale.

## 11. Build và phát hành

- `npm run build` → `dist/index.html`. Plugin singlefile nhúng JS/CSS. Font/ảnh nhỏ nhúng data URI.
- Thẻ CSP nằm trong `index.html` gốc (xem CLAUDE.md luật 9).
- `verify:file`: Playwright (Chromium, thêm Firefox nếu có thể) mở `file:///.../dist/index.html`, đi qua luồng "tạo hồ sơ → làm Lesson 0 → vào game 20 giây → thoát", khẳng định: không lỗi console, không request mạng nào ngoài `file:` và `data:`, `localStorage` có key `tfg:v1:*`.
- `release`: tạo `typing-fun-game-vX.Y.Z.zip` gồm `index.html` + `README.txt` (song ngữ) + `LICENSE`/ghi chú. README hướng dẫn: giải nén, mở `index.html`, **cách sao lưu**, **mở bằng cùng một thư mục/trình duyệt để giữ dữ liệu** (xem rủi ro origin ở DATA_MODEL.md).
- Cùng một file build phải chạy được khi đặt lên host tĩnh (GitHub Pages).

## 12. Chiến lược test

| Lớp | Công cụ | Nội dung |
|---|---|---|
| Unit engine | Vitest | scoring, combo, difficulty, matcher, drill generator, streak, badges, unlock — dùng test vector trong GAME_RULES.md |
| Unit storage | Vitest (mock localStorage) | schema, migrate, export/import, checksum, merge, giới hạn dung lượng, key hỏng |
| Dữ liệu | script | validate-words, i18n parity, layout bàn phím đầy đủ phím (mọi ký tự dùng trong level phải có trong layout) |
| E2E smoke | Playwright | `file://` luồng chính, không request mạng |
| Thủ công | checklist PLAN.md M5 | 4 trình duyệt, Chromebook, bộ gõ tiếng Việt, Caps Lock, khoá màn hình, mở lại sau xoá cache |

Quy tắc: lỗi trong engine tái hiện được bằng test headless với seed cố định. Khi sửa bug luôn thêm test hồi quy.

## 13. Hiệu năng

- Pool đối tượng target, hạt (trần 60), không tạo mảng/đối tượng mới trong `update`/`render`.
- Vẽ nền tĩnh (nền trời, nhà) vào canvas offscreen một lần, chỉ vẽ lại khi đổi mực nước/tâm trạng ngưỡng.
- Đo FPS ở chế độ dev (overlay bật bằng `?debug` hoặc `localStorage` cờ) — nếu dùng query string phải hoạt động cả `file://` (query string trên `file://` hợp lệ).
