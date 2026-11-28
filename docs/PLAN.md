# PLAN.md — Kế hoạch build theo milestone

Cách dùng: Claude Code làm **từng milestone một**, tick checklist, chạy đủ lệnh kiểm tra (CLAUDE.md), rồi báo cáo. Không bắt đầu milestone sau khi milestone trước chưa xanh.

Ký hiệu: `[ ]` chưa làm · `[x]` xong. Mã tiêu chí nghiệm thu: `AC-Mx.y`.

---

## Tổng quan

| Milestone | Mục tiêu | Kết quả demo được | Trạng thái |
|---|---|---|---|
| **M0** | Nền móng chạy được từ `file://` | Mở `index.html`, tạo hồ sơ, đổi ngôn ngữ, xuất/nhập JSON | **Xong** (2026-11-28) |
| **M1** | Chế độ Học: Stage 0–1 | Làm Lesson 0 và L1.1–L1.7 với bàn phím ảo màu ngón | Chưa bắt đầu |
| **M2** | Engine game Giọt Nước | Chơi G1.1 trọn vẹn: nước dâng, điểm, combo, tổng kết | Chưa bắt đầu |
| **M3** | Nội dung Stage 1–3 + boss + mờ dần bàn phím | Chơi toàn bộ lộ trình MVP | Chưa bắt đầu |
| **M4** | Giữ chân người chơi | Streak, badge, kỷ lục, heatmap, luyện phím yếu, nhắc sao lưu | Chưa bắt đầu |
| **M5** | Hoàn thiện và phát hành | Âm thanh, a11y, device gate, ma trận trình duyệt, zip + README | Chưa bắt đầu |
| **M6** | (sau MVP) Stage 4–5 | Từ dài, số, dấu câu, câu | Chưa bắt đầu |

**Trạng thái hiện tại (2026-11-28):** M0 hoàn tất. Bộ kiểm tra sau milestone đều xanh: `test` (110 test), `build` (`dist/index.html` 152 KB), `verify:file` (11 test Playwright trên Chromium), `check:i18n` (111 key), `validate:words` (chưa có danh sách từ, script mới là bản tạm), `lint`. **Chưa bắt đầu M1.** Các câu hỏi mở đã được trả lời (xem bên dưới); sẵn sàng bắt đầu M1 khi chủ sản phẩm yêu cầu.

---

## M0 — Nền móng

**Phạm vi:** build một file chạy từ `file://`, khung i18n, tầng storage, hồ sơ, xuất/nhập.

- [x] Khởi tạo repo: TypeScript strict, Vite, `vite-plugin-singlefile`, Vitest, Playwright, ESLint/Prettier
- [x] `index.html` có thẻ CSP đúng theo CLAUDE.md; build ra `dist/index.html` một file, không `type="module"`
- [x] Script `verify:file` (Playwright mở `file://`, không lỗi console, không request mạng)
- [x] Screen manager, màn Boot → Profile Select → Create Profile → Home (khung trống) _(Boot là bước khởi động trong `main.ts`, không có màn riêng)_
- [x] i18n `en`/`vi` + `t()` + `check:i18n`; đổi ngôn ngữ tức thì; nhận diện `navigator.language`
- [x] Font nhúng base64 (đủ dấu tiếng Việt), kiểm hiển thị
- [x] `schema.ts`, `Storage` interface, `LocalStorageImpl`, `MemoryStorageImpl`, quarantine key hỏng
- [x] Hồ sơ: tạo (nickname + avatar + gợi ý tên), chọn, đổi tên, xoá (2 bước), tối đa 8 hồ sơ mềm _(chỉ hiện lời nhắc, không chặn)_
- [x] Xuất JSON (một/tất cả), nhập JSON (validate, sanitize, checksum, xem trước, Gộp/Thay thế)
- [x] `hash.ts` (cyrb53), `migrate.ts` khung, fixtures v1
- [x] Hiển thị "Sao lưu gần nhất" trên Home (giá trị thật)
- [x] Unit test: schema validation, export/import round trip, merge (idempotent + giao hoán), checksum, key hỏng, localStorage đầy/bị chặn

**Nghiệm thu**
- AC-M0.1: Mở `dist/index.html` bằng `file://` trên Chrome và Firefox: không trắng trang, không lỗi console.
- AC-M0.2: Không có request mạng nào (kiểm bằng `verify:file`); CSP có `connect-src 'none'`.
- AC-M0.3: Tạo 2 hồ sơ, đổi ngôn ngữ, tải lại trang → dữ liệu còn nguyên.
- AC-M0.4: Xuất rồi xoá hồ sơ rồi nhập lại → hồ sơ khôi phục giống hệt (so sánh deep-equal trừ `revision`/`updatedAt`).
- AC-M0.5: Nhập file bị sửa tay (checksum sai) → cảnh báo; file sai định dạng/quá 5MB/JSON hỏng → thông báo dễ hiểu và **dữ liệu hiện có không đổi**.
- AC-M0.6: Nickname chứa `<img src=x onerror=alert(1)>` (nhập tay hoặc qua file) hiển thị dạng văn bản, không chạy script.
- AC-M0.7: `localStorage` bị chặn (mô phỏng ném lỗi) → app vẫn chạy với `MemoryStorage` và hiện banner.
- AC-M0.8: `en.ts` và `vi.ts` cùng bộ key; `check:i18n` xanh.

**Kết quả nghiệm thu M0 (2026-11-28)**

| AC | Kết quả | Ghi chú |
|---|---|---|
| M0.1 | PASS (Chromium) / **NOT RUN** (Firefox, Chrome thật) | Chỉ có Chromium của Playwright trên máy phát triển |
| M0.2 | PASS | `verify:file` chặn mọi request ngoài `file:`/`data:`/`blob:`; CSP kiểm trong bản build |
| M0.3 | PASS | 2 hồ sơ + ngôn ngữ sau tải lại; mọi khoá đều có tiền tố `tfg:v1:` |
| M0.4 | PASS | Xuất → xoá 2 bước → nhập lại, cùng `id`; deep-equal ở mức unit test |
| M0.5 | PASS | Checksum sai, JSON hỏng, sai app, phiên bản mới hơn, > 5 MB; `localStorage` không đổi |
| M0.6 | PASS | Cả nhập tay lẫn qua file; không có dialog, không có `<img>`/`<script>` trong DOM |
| M0.7 | PASS | `localStorage` ném `SecurityError` → `MemoryStorage` + banner; có kiểm cả trường hợp đầy bộ nhớ |
| M0.8 | PASS | Có thêm kiểm placeholder `{...}` và cặp `.one`/`.other` |

Kiểm tay đã làm: ảnh chụp giao diện tiếng Việt (đủ dấu). **Chưa làm:** kiểm tay trên Firefox/Safari, kiểm bàn phím ảo/IME (thuộc M1).

**Câu hỏi trước khi sang M1: đã trả lời (2026-11-28)**
1. Thêm devDependency `tsx`: **đồng ý**.
2. Ghim Vitest `4.1.12`: chưa được trả lời rõ, tạm giữ nguyên (không ảnh hưởng gì, đổi lại được bất cứ lúc nào).
3. Dời sự kiện `storage` giữa nhiều tab sang M5: **đồng ý**.
4. Chuỗi tiếng Việt nháp và tên ứng dụng tạm `app.title`: **tạm chấp nhận**, vẫn giữ nhãn `REVIEW: needs native check`; đổi tên chính thức sau.
5. Spec nằm trong `docs/`: **đồng ý**.

---

## M1 — Chế độ Học (Stage 0–1)

**Phạm vi:** layout bàn phím, bàn phím ảo, sơ đồ tay, bộ sinh drill, lesson flow, input pipeline.

- [ ] `qwerty-us.ts` đầy đủ (phím, ngón, gờ F/J, `charToKey`) + test layout
- [ ] `keyboard-input.ts` theo SPEC mục 9 (key/code, repeat, modifiers, IME, Caps Lock, preventDefault, blur)
- [ ] Component `keyboard-view` (màu ngón, mẫu ngón, nhãn ngón, phím kế tiếp sáng, phím sai nháy, Shift tay đối diện)
- [ ] Component `hand-diagram` (SVG 2 bàn tay, ngón nhấp nháy)
- [ ] `drill.ts` + test thuộc tính (GAME_RULES mục 15) + test tất định theo seed
- [ ] `stats.ts`: accuracy, WPM, clean/dirty, keyStats gộp theo phiên (+ T6)
- [ ] Màn `L0` (4 bước) và màn Lesson (3 drill), Lesson Result, ngưỡng qua bài 90%
- [ ] Lưu `Progress` + `SessionSummary` + `keyStats` sau mỗi bài; ghi `activeMs`
- [ ] `unlock.ts` cho Stage 0–1 + hiển thị khoá/lý do trên Home (bản đồ hành trình sơ bộ)
- [ ] Dữ liệu `curriculum.ts` cho Stage 0–1 (từ LEVELS.md), lời hướng dẫn song ngữ
- [ ] Unit test: drill generator, accuracy/WPM, matcher của lesson, unlock

**Nghiệm thu**
- AC-M1.1: Làm L0 → mở L1.1 → qua L1.1…L1.7 theo thứ tự; bài sau khoá cho đến khi bài trước qua.
- AC-M1.2: Gõ sai: con trỏ không tiến, ký tự được tính dirty đúng 1 lần cho vị trí đó dù gõ sai nhiều lần.
- AC-M1.3: Accuracy 89.9% → không qua; 90.0% → qua (test biên).
- AC-M1.4: Bộ gõ IME/Telex (mô phỏng sự kiện `isComposing`/`Process`) → hiện banner song ngữ, không phạt lỗi.
- AC-M1.5: Caps Lock bật → banner cảnh báo, không tạo bão lỗi.
- AC-M1.6: Phím Space/`'`/`/` không kích hoạt hành vi trình duyệt (cuộn, tìm nhanh) trong bài.
- AC-M1.7: Bàn phím ảo đúng ngón cho mọi phím chữ; highlight đúng Shift đối diện cho chữ hoa.
- AC-M1.8: Đóng tab giữa chừng bài → tiến độ các bài **đã hoàn tất** được giữ; bài dở dang không làm hỏng dữ liệu.

---

## M2 — Engine game Giọt Nước

**Phạm vi:** engine thuần, renderer canvas, game loop, HUD, tổng kết. Chỉ cần chơi được `G1.1` và `G1.2` trước.

- [ ] `prng.ts` (mulberry32), `clock.ts`, `constants.ts`
- [ ] `matcher.ts` (khớp/khoá target, hoa/thường), `scoring.ts`, `difficulty.ts`, `rain-game.ts` (state machine: pre → countdown → playing → paused → won/flooded)
- [ ] Spawner (làn, tránh trùng ký tự đầu, jitter) tất định theo seed
- [ ] `canvas-stage.ts`: scale 1280×720, HiDPI, rAF + fixed timestep, nội suy
- [ ] `rain-renderer.ts` + `house.ts`: giọt nước, nước dâng, ngôi nhà đổi tâm trạng, tia nước khi vỡ, hạt có trần
- [ ] HUD: điểm, combo, độ chính xác, mực nước %
- [ ] Pre-level, Countdown, Pause (Esc/blur), Resume countdown
- [ ] Summary (thắng/ngập), nút Chơi lại bằng Enter, 3 phím cần luyện
- [ ] Ghi `SessionSummary` + `records.top` + sao + `progress`
- [ ] Unit test đầy đủ T1–T5, T8, T9, T11, T12 (GAME_RULES.md mục 13)
- [ ] Cơ chế Assist (Settings) + gợi ý Assist sau 2 lần ngập liên tiếp

**Nghiệm thu**
- AC-M2.1: Tất cả test vector T1–T5, T8, T9, T11, T12 xanh.
- AC-M2.2: `G1.1` chơi trọn từ Home → Summary → Chơi lại, không lỗi console.
- AC-M2.3: Cùng `seed` ⇒ cùng chuỗi target (kiểm bằng test headless).
- AC-M2.4: Mất focus cửa sổ → tự tạm dừng; tiếp tục có countdown; thời gian pause không tính vào `activeMs`.
- AC-M2.5: Giữ ≥ 55 FPS trên máy phát triển và ≥ 30 FPS khi bị throttle CPU 4× trong DevTools.
- AC-M2.6: Khi ngập, Summary dùng giọng điệu tích cực, hiện thời gian giữ nhà và 3 phím cần luyện; Enter chơi lại ngay.
- AC-M2.7: Gõ lúc không có target nào → không tính lỗi, không trừ điểm.
- AC-M2.8: Không rò bộ nhớ rõ rệt: chơi liên tục 10 màn, heap ổn định (kiểm tay bằng DevTools).

---

## M3 — Nội dung Stage 1–3, Boss, mờ dần bàn phím

**Phạm vi:** toàn bộ lộ trình MVP.

- [ ] `curriculum.ts` đủ Stage 1–3 (bài học, game level, boss, tham số theo LEVELS.md)
- [ ] Bài học Stage 2 (L2.1–L2.13) và Stage 3 (L3.1–L3.4), bao gồm Shift/chữ hoa và `caseSensitive`
- [ ] Target dạng từ (khoá target, `typedCount`, đổi màu chữ đã gõ), giọt dạng "viên thuốc"
- [ ] Danh sách từ `WORDS_3/4/5/NAMES` + từ hàng cơ sở + `blocklist.ts` + script `validate:words`
- [ ] **Cổng kiểm duyệt nội dung:** xuất toàn bộ danh sách từ ra một file để chủ sản phẩm duyệt tay trước khi sang M4
- [ ] Boss (bão) cho Stage 1–3 (không thích ứng, quy tắc qua ≥ 85%)
- [ ] Bàn phím ảo mờ dần theo Stage (SPEC mục 6) + cài đặt Gợi ý (Tự động/Luôn hiện/Luôn ẩn) + ghi `hintMode`
- [ ] Gợi ý phím sau 3–4 giây kẹt (Stage 3–4)
- [ ] Màn Home thành **bản đồ hành trình** đầy đủ: trạng thái khoá/mở/sao, boss là đám mây
- [ ] Bài luyện phím yếu `W` bản cơ bản (dựa trên `keyStats`; nếu chưa có thì ẩn nút)
- [ ] Unit test: unlock toàn bộ lộ trình, level config hợp lệ (mọi ký tự ∈ layout), từ vựng hợp lệ

**Nghiệm thu**
- AC-M3.1: Có thể đi hết từ L0 đến B3 theo đúng luật mở khoá LEVELS.md mục 2.
- AC-M3.2: Test tự động khẳng định mọi level/bài chỉ dùng ký tự có trong layout và (với Stage 1–2) chỉ dùng phím đã mở khoá.
- AC-M3.3: `validate:words` xanh; **chủ sản phẩm đã duyệt tay** các danh sách từ (ghi vào Decisions log).
- AC-M3.4: Ở Stage 3 bàn phím ảo chỉ còn sáng phím kế tiếp; ở Stage 4 (khi làm) ẩn; "Luôn ẩn" ghi đè được.
- AC-M3.5: Boss không thích ứng tốc độ (kiểm bằng test: `speedMul` luôn 1.0/0.85 Assist).
- AC-M3.6: Gõ từ có chữ hoa đúng/sai (Shift, Caps Lock) cho kết quả đúng trong level `caseSensitive`.

---

## M4 — Giữ chân người chơi

**Phạm vi:** streak, badge, kỷ lục, heatmap, nhắc sao lưu.

- [ ] `streak.ts` + test T10 + `effectiveStreak`, nạp freeze theo tuần ISO, đồng hồ lùi
- [ ] Theo dõi `activity` theo ngày; vòng tròn tiến độ mục tiêu trên Home; thông báo khi đạt mục tiêu hôm nay
- [ ] Màn Streak (lịch 8 tuần, freeze)
- [ ] `badges.ts` đủ 33 badge (GAME_RULES mục 14) + test từng điều kiện + toast + màn Badges 3 tab
- [ ] Màn **Kỷ lục của tôi**: top 10, tuần này vs tuần trước, kỷ lục level, biểu đồ 14 ngày
- [ ] Heatmap phím yếu trên bàn phím ảo + chi tiết theo phím + `weak keys` (T7)
- [ ] Luyện phím yếu `W` hoàn chỉnh (2 drill, cập nhật `weakPracticeDone`)
- [ ] Luật nhắc sao lưu (DATA_MODEL mục 10) + banner + `lastReminderDismissedAt`
- [ ] Badge `safe_keeper` khi xuất lần đầu

**Nghiệm thu**
- AC-M4.1: T7 và T10 xanh; thêm test: freeze chỉ nạp 1 lần mỗi tuần; chuyển múi giờ/đổi ngày không tạo streak ảo (test với nhiều giá trị `today`).
- AC-M4.2: Chơi 3 phút (mục tiêu 3 phút) → streak tăng đúng; chơi dưới mục tiêu → không tăng.
- AC-M4.3: Mỗi badge có test điều kiện (đủ mốc → nhận, thiếu mốc → không nhận, không nhận hai lần).
- AC-M4.4: Heatmap không dùng đỏ tươi; phím < 10 mẫu hiển thị trung tính.
- AC-M4.5: Banner nhắc sao lưu xuất hiện theo từng điều kiện, đóng được, không hiện lại trong 24 giờ.
- AC-M4.6: Hồ sơ sau 100+ phiên vẫn ≤ 400 KB serialize (test với dữ liệu giả lớn) và `sessions` bị cắt đúng 100.

---

## M5 — Hoàn thiện và phát hành

- [ ] Âm thanh tổng hợp đủ danh sách (SPEC mục 11), nút tắt tiếng, tôn trọng cài đặt
- [ ] Accessibility: điều hướng bàn phím, focus ring, aria, tương phản, cỡ chữ, giảm chuyển động, mẫu ngón tay, kiểm tra CVD
- [ ] Device gate + nhắc kích thước cửa sổ
- [ ] Hiệu năng: profile trên Chromebook/giả lập, tối ưu pool/offscreen canvas
- [ ] `release`: `typing-fun-game-vX.Y.Z.zip` gồm `index.html` + `README.txt` song ngữ
- [ ] README: giải nén, mở file, **giữ cùng thư mục và trình duyệt**, cách sao lưu/khôi phục, bộ gõ tiếng Việt phải chuyển EN, xử lý sự cố thường gặp
- [ ] Trang "Giới thiệu/Quyền riêng tư" trong game (không thu thập dữ liệu, dữ liệu ở máy)
- [ ] Ma trận kiểm thử thủ công (bảng dưới) và ghi kết quả vào `docs/TEST_REPORT.md`
- [ ] Dọn dẹp: gỡ debug overlay, kiểm tra dung lượng bundle ≤ 2.5 MB

**Ma trận kiểm thử thủ công (`file://`)**

| Trình duyệt | Mở file | Lưu/đọc dữ liệu sau tải lại | Xuất/Nhập JSON | Âm thanh | Gõ có IME EN/VI | Ghi chú |
|---|---|---|---|---|---|---|
| Chrome (Win/Mac/ChromeOS) | | | | | | |
| Edge | | | | | | |
| Firefox | | | | | | kiểm tra origin theo thư mục |
| Safari (macOS) | | | | | | |

Kịch bản bổ sung: đổi tên thư mục giải nén rồi mở lại (ghi lại hành vi từng trình duyệt); xoá dữ liệu duyệt web rồi nhập lại file; hai tab cùng mở; thu nhỏ/phóng to cửa sổ; Caps Lock; màn hình 1280×720 và 1024×600; mở bằng iPad/điện thoại (device gate).

**Nghiệm thu**
- AC-M5.1: Ma trận kiểm thử hoàn tất, mọi lỗi chặn (blocker) đã sửa; hành vi origin của từng trình duyệt được ghi lại trong README.
- AC-M5.2: Giải nén zip trên máy sạch, double-click `index.html`: chơi từ đầu đến hết Stage 1 mà không cài gì.
- AC-M5.3: Lighthouse/axe (chạy được trên bản host tĩnh) không có lỗi a11y nghiêm trọng; điều hướng menu hoàn toàn bằng bàn phím.
- AC-M5.4: Thiết bị cảm ứng nhỏ thấy màn "Hãy mở trên máy tính"; nút "Tôi có bàn phím rời" cho phép tiếp tục.
- AC-M5.5: `dist/index.html` ≤ 2.5 MB; `verify:file` xanh trên Chromium (và Firefox nếu cấu hình).
- AC-M5.6: Chạy thử với **ít nhất 3 trẻ 10–12 tuổi** (nếu có thể): quan sát (a) có hiểu cách chơi mà không cần giải thích, (b) có nhìn xuống phím không, (c) có muốn chơi lại không. Ghi nhận vào TEST_REPORT.md.

---

## M6 — Stage 4–5 (sau MVP, không bắt buộc cho Phase 1.0)

- [ ] Bài học và game level Stage 4–5 theo LEVELS.md mục 8–9
- [ ] Số và dấu câu (Shift cho `? !`), nháy đơn, cụm/câu dài với giọt "viên thuốc"
- [ ] Danh sách từ dài, cụm từ, câu (qua `validate:words` và duyệt tay)
- [ ] Bàn phím ẩn hoàn toàn + "nhìn trộm" (Tab)
- [ ] Badge/Stage clear cho Stage 4–5

---

## Prompt khởi động cho Claude Code (copy cho từng milestone)

**Lần đầu:**
```
Đọc CLAUDE.md, docs/PLAN.md, docs/ARCHITECTURE.md và docs/DATA_MODEL.md.
Thực hiện Milestone M0 và CHỈ M0. Tuân thủ tuyệt đối "LUẬT CỨNG" trong CLAUDE.md.
Khi xong, chạy: npm run test, build, verify:file, check:i18n, validate:words.
Báo cáo: đã làm gì, tick checklist trong PLAN.md, điểm chưa chắc chắn, câu hỏi cần quyết định.
Nếu spec mơ hồ, dừng lại hỏi kèm đề xuất mặc định thay vì tự đoán.
```

**Các milestone sau (thay M0 bằng M1…M5):**
```
Đọc CLAUDE.md, docs/PLAN.md và các spec liên quan tới milestone M<n>
(M1: SPEC, ARCHITECTURE, LEVELS, GAME_RULES mục 6/8/15; M2: GAME_RULES, SPEC mục 5.3;
 M3: LEVELS, SPEC mục 6; M4: GAME_RULES mục 9/12/14, DATA_MODEL; M5: SPEC, PLAN M5).
Thực hiện M<n> và CHỈ M<n>. Giữ nguyên các milestone trước đã xanh.
Mọi công thức phải có unit test dùng đúng test vector trong GAME_RULES.md mục 13.
Báo cáo theo mẫu cũ khi xong.
```

---

## Rủi ro và cách xử lý

| # | Rủi ro | Mức | Giảm thiểu |
|---|---|---|---|
| R1 | Mất dữ liệu do origin `file://` (đổi thư mục, Firefox/Safari tách kho, xoá cache) | Cao | Xuất JSON nổi bật + nhắc sao lưu + README; kiểm thử 4 trình duyệt; phương án host tĩnh |
| R2 | Trẻ nhìn xuống bàn phím, game thành "bấm chữ nhanh" | Cao | Mờ dần bàn phím, chính xác trước tốc độ, Lesson tách riêng, thống kê hintMode |
| R3 | Bộ gõ tiếng Việt (Telex/VNI) làm mất phím | Cao (VN) | Phát hiện IME + banner; README; test thủ công |
| R4 | `file://` chặn module/fetch/service worker | Cao | Một file singlefile, không fetch, không PWA; `verify:file` mỗi milestone |
| R5 | Độ khó không hợp lứa tuổi (quá nhanh/chậm) | Trung bình | Độ khó thích ứng + Assist; tham số tách ra `constants.ts`/`curriculum.ts`; thử với 3+ trẻ ở M5 |
| R6 | Streak gây áp lực/khóc khi mất | Trung bình | Freeze, thông điệp động viên, giữ kỷ lục `best` |
| R7 | Danh sách từ có từ không phù hợp | Trung bình | Blocklist + `validate:words` + duyệt tay (cổng ở M3) |
| R8 | Chromebook/laptop trường yếu | Trung bình | Canvas 2D nhẹ, pool đối tượng, profile 4× CPU throttle, trần hạt |
| R9 | Người dùng sửa JSON để "hack" điểm | Thấp | Chấp nhận (chỉ so với chính mình); checksum chỉ phát hiện hỏng file |
| R10 | Màu ngón khó phân biệt (mù màu) | Thấp–TB | Mẫu phụ + nhãn ngón, kiểm tra CVD |
| R11 | Claude Code mở rộng phạm vi/thêm dependency | Trung bình | CLAUDE.md luật 12, danh sách dependency; review diff mỗi milestone |

---

## Decisions log

| Ngày | Quyết định | Ghi chú |
|---|---|---|
| 2026-11-28 | Đối tượng Phase 1: 10–12 tuổi; web desktop; gameplay không hỗ trợ mobile | Device gate mềm |
| 2026-11-28 | Frontend-only, dữ liệu localStorage, xuất/nhập JSON; không tài khoản thật, không backend | Hồ sơ cục bộ nhiều/máy |
| 2026-11-28 | Phân phối: giải nén zip, mở `index.html` (`file://`) | Build singlefile; bỏ PWA, Phaser, Dexie |
| 2026-11-28 | Giao diện song ngữ Anh/Việt; nội dung gõ tiếng Anh | i18n từ đầu |
| 2026-11-28 | Bàn phím QWERTY-US, dữ liệu layout dạng cấu hình để thêm QWERTZ sau | |
| 2026-11-28 | Theme MVP: Giọt nước và ngôi nhà (không thua cứng; nước dâng, ngập thì kết thúc kèm tổng kết) | Skin interface để thêm theme sau |
| 2026-11-28 | "Leaderboard" = Bảng kỷ lục cá nhân (tuần này vs tuần trước) | Không so với người khác |
| 2026-11-28 | Thách đấu/mời bạn: hoãn (Phase 1.5: link-seed không cần server) | Engine đã tất định theo seed |
| 2026-11-28 | Các file spec chuyển vào `docs/` đúng như CLAUDE.md mô tả (trước đó nằm ở thư mục gốc) | Claude, chờ chủ sản phẩm xác nhận |
| 2026-11-28 | Vitest ghim `4.1.12` (không dùng 5.x) | Claude. Lỗi `reading 'config'` hoá ra do ổ đĩa `c:` viết thường, không phải do phiên bản; xem ghi chú trong `vitest.config.ts`. Chạy test từ shell có cwd `C:\...` |
| 2026-11-28 | Thêm devDependency `tsx` để chạy `scripts/*.ts` | Claude. Không phải dependency runtime; ARCHITECTURE.md không liệt kê, cần chủ sản phẩm đồng ý |
| 2026-11-28 | Font Nunito 400/700 + Baloo 2 700 (subset latin + vietnamese, woff2) lấy một lần từ `@fontsource`, copy vào `assets-src/fonts/`, rồi gỡ gói | Claude. Giấy phép OFL kèm trong thư mục font |
| 2026-11-28 | Interface `Storage` đặt tên `AppStorage` (tránh trùng kiểu DOM `Storage`); `createProfile` trả `CreateResult` thay vì ném lỗi; thêm `putProfile` (ghi nguyên văn, dùng cho import) và `takeIssues` | Claude |
| 2026-11-28 | Luật gộp `backup.lastExportAt`: lấy max của hai bản và của `exportedAt` trong file nhập (file nhập chính là một bản sao lưu) | Claude, diễn giải mục 7 DATA_MODEL.md vốn hơi mơ hồ |
| 2026-11-28 | Avatar tạm dùng emoji; `streak.freezeWeek` để `''` cho đến M4 (hồ sơ mới vẫn `freezes = 1`) | Claude |
| 2026-11-28 | M0 hoàn tất, chưa commit (thư mục chưa phải git repo); chưa bắt đầu M1 | Claude |
| 2026-11-28 | Chưa làm: lắng nghe sự kiện `storage` giữa nhiều tab (ARCHITECTURE mục 7) vì không nằm trong checklist M0 | Claude, đề xuất làm ở M5 |
| 2026-11-28 | Đồng ý thêm devDependency `tsx` | Chủ sản phẩm |
| 2026-11-28 | Dời lắng nghe sự kiện `storage` giữa nhiều tab sang M5 | Chủ sản phẩm |
| 2026-11-28 | Chấp nhận tạm chuỗi tiếng Việt nháp và `app.title` tạm; tên chính thức quyết định sau | Chủ sản phẩm |
| 2026-11-28 | Xác nhận spec nằm trong `docs/` | Chủ sản phẩm |

*(Claude Code bổ sung các quyết định mới vào bảng này, kèm người quyết định.)*

---

## Backlog (ý tưởng chưa làm — đừng tự triển khai)

- Thách đấu ghost race bằng link chứa seed + điểm (Phase 1.5)
- Bài kiểm tra xếp lớp "Tôi đã biết gõ" để bỏ qua Stage
- Mã chia sẻ ngắn (chuỗi nén) thay vì file để chuyển hồ sơ giữa máy
- Sync bằng File System Access API (Chrome/Edge) vào thư mục Drive/OneDrive đã đồng bộ
- Theme bong bóng bay lên, đá rơi; âm nhạc nền
- Bố cục QWERTZ/AZERTY; gõ tiếng Việt (Telex) cho Phase 2
- Hiển thị nghĩa tiếng Việt của từ sau khi gõ
- Chế độ lớp học (giáo viên), leaderboard thật khi có backend
- Font thân thiện cho người khó đọc (dyslexia)
- Phase 2 (13–18 tuổi): đoạn văn, code đơn giản, thi đấu realtime, theme "người lớn"
