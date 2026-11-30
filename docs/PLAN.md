# PLAN.md — Kế hoạch build theo milestone

Cách dùng: Claude Code làm **từng milestone một**, tick checklist, chạy đủ lệnh kiểm tra (CLAUDE.md), rồi báo cáo. Không bắt đầu milestone sau khi milestone trước chưa xanh.

Ký hiệu: `[ ]` chưa làm · `[x]` xong. Mã tiêu chí nghiệm thu: `AC-Mx.y`.

---

## Tổng quan

| Milestone | Mục tiêu | Kết quả demo được | Trạng thái |
|---|---|---|---|
| **M0** | Nền móng chạy được từ `file://` | Mở `index.html`, tạo hồ sơ, đổi ngôn ngữ, xuất/nhập JSON | **Xong** (2026-11-28) |
| **M1** | Chế độ Học: Stage 0–1 | Làm Lesson 0 và L1.1–L1.7 với bàn phím ảo màu ngón | **Xong** (2026-11-28) |
| **M2** | Engine game Giọt Nước | Chơi G1.1 trọn vẹn: nước dâng, điểm, combo, tổng kết | **Xong** (2026-11-30), chưa commit |
| **M2_VI** | Gõ tiếng Việt (Telex): track V1–V5 | Gõ `việt`, `hòa`, `trường` đúng chuỗi phím Telex, hai cách đặt dấu thanh đều được | Chưa bắt đầu; **làm trước M3 và M4** |
| **M3** | Nội dung Stage 1–3 + boss + mờ dần bàn phím | Chơi toàn bộ lộ trình MVP | Chưa bắt đầu |
| **M4** | Giữ chân người chơi | Streak, badge, kỷ lục, heatmap, luyện phím yếu, nhắc sao lưu | Chưa bắt đầu |
| **M5** | Hoàn thiện và phát hành | Âm thanh, a11y, device gate, ma trận trình duyệt, zip + README | Chưa bắt đầu |
| **M6** | (sau MVP) Stage 4–5 | Từ dài, số, dấu câu, câu | Chưa bắt đầu |

**Trạng thái hiện tại (2026-11-30):** M0, M1 và M2 hoàn tất, kèm chỉnh sửa M2.1, M2.2 và bão B1 (M2.3) (chưa commit). Bộ kiểm tra sau M2 đều xanh: `test` (435 test, 26 file), `build` (`dist/index.html` 252 KB), `verify:file` (43 test Playwright trên Chromium: 11 của M0 + 15 của M1 + 17 của M2), `check:i18n` (278 key), `validate:words` (27 từ hàng cơ sở; blocklist và duyệt tay là M3), `lint`, `prettier --check`. **Chưa bắt đầu M3** (trừ bão B1 đã làm sớm). Lần chạy cuối của `verify:file` (43 test) là trước khi thêm bão; sau M2.3 chưa chạy lại. Chưa cho trẻ nào thử M1 hay M2; góp ý sau M1 nằm ở `docs/FEEDBACK.md`, chưa đưa vào kế hoạch (xem "Việc mở sau M2").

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

- [x] `qwerty-us.ts` đầy đủ (phím, ngón, gờ F/J, `charToKey`) + test layout
- [x] `keyboard-input.ts` theo SPEC mục 9 (key/code, repeat, modifiers, IME, Caps Lock, preventDefault, blur) _(blur/tạm dừng chỉ áp dụng cho game nên làm ở M2)_
- [x] Component `keyboard-view` (màu ngón, mẫu ngón, nhãn ngón, phím kế tiếp sáng, phím sai nháy, Shift tay đối diện)
- [x] Component `hand-diagram` (SVG 2 bàn tay, ngón nhấp nháy)
- [x] `drill.ts` + test thuộc tính (GAME_RULES mục 15) + test tất định theo seed
- [x] `stats.ts`: accuracy, WPM, clean/dirty, keyStats gộp theo phiên (+ T6)
- [x] Màn `L0` (4 bước) và màn Lesson (3 drill), Lesson Result, ngưỡng qua bài 90%
- [x] Lưu `Progress` + `SessionSummary` + `keyStats` sau mỗi bài; ghi `activeMs`
- [x] `unlock.ts` cho Stage 0–1 + hiển thị khoá/lý do trên Home (bản đồ hành trình sơ bộ)
- [x] Dữ liệu `curriculum.ts` cho Stage 0–1 (từ LEVELS.md), lời hướng dẫn song ngữ
- [x] Unit test: drill generator, accuracy/WPM, matcher của lesson, unlock

**Nghiệm thu**
- AC-M1.1: Làm L0 → mở L1.1 → qua L1.1…L1.7 theo thứ tự; bài sau khoá cho đến khi bài trước qua.
- AC-M1.2: Gõ sai: con trỏ không tiến, ký tự được tính dirty đúng 1 lần cho vị trí đó dù gõ sai nhiều lần.
- AC-M1.3: Accuracy 89.9% → không qua; 90.0% → qua (test biên).
- AC-M1.4: Bộ gõ IME/Telex (mô phỏng sự kiện `isComposing`/`Process`) → hiện banner song ngữ, không phạt lỗi.
- AC-M1.5: Caps Lock bật → banner cảnh báo, không tạo bão lỗi.
- AC-M1.6: Phím Space/`'`/`/` không kích hoạt hành vi trình duyệt (cuộn, tìm nhanh) trong bài.
- AC-M1.7: Bàn phím ảo đúng ngón cho mọi phím chữ; highlight đúng Shift đối diện cho chữ hoa.
- AC-M1.8: Đóng tab giữa chừng bài → tiến độ các bài **đã hoàn tất** được giữ; bài dở dang không làm hỏng dữ liệu.

**Kết quả nghiệm thu M1 (2026-11-28)**

| AC | Kết quả | Ghi chú |
|---|---|---|
| M1.1 | PASS | E2E: tạo hồ sơ → L0 → L1.1…L1.7 theo thứ tự; mỗi bài khoá đến khi bài trước qua; bản đồ ghi lý do khoá. Mở khoá kiểm thêm ở unit test |
| M1.2 | PASS | Unit + E2E: sai không tiến con trỏ; vị trí tính dirty đúng 1 lần dù gõ sai 5 lần |
| M1.3 | PASS | Unit trên số đếm nguyên (899/101 trượt, 900/100 qua, 27/30 qua); E2E: 9 lỗi/86 ký tự trượt, 8 lỗi qua |
| M1.4 | PASS (mô phỏng) | Sự kiện `Process`/`Dead`/`isComposing`/keyCode 229 giả lập; **chưa thử với bộ gõ Telex/Unikey thật: NOT RUN** |
| M1.5 | PASS (mô phỏng) | `modifierCapsLock` giả lập; **chưa thử với phím Caps Lock thật: NOT RUN** |
| M1.6 | PASS | `preventDefault` cho Space, `'`, `/`, Tab, mũi tên, Backspace; Ctrl/Alt/Meta, F5, F11, F12 không bị chặn. Cuộn trang không đổi |
| M1.7 | PASS một phần | Mọi phím trên màn hình đúng ngón, 8 màu khác nhau, phím kế tiếp + ngón sáng. Shift đối diện cho chữ hoa: **chỉ kiểm ở mức logic** (`targetFor`); chưa có bài chữ hoa nào để kiểm trên giao diện (Stage 2, M3) |
| M1.8 | PASS | Tải lại giữa bài: bài đã xong còn nguyên, bài dở không thành lần thử; thoát bằng hộp thoại lưu một phiên `quit` |

Kiểm tay đã làm: ảnh chụp bản đồ, intro, màn gõ 1280×720, kết quả, L0, chế độ "mẫu ngón tay", tiếng Việt. **Chưa làm:** thử với một trẻ 10–12 tuổi (rủi ro R2: nhìn xuống phím; R5: độ khó), Firefox/Safari, bộ gõ tiếng Việt thật.

**Việc mở sau M1:** (1) duyệt tay danh sách từ hàng cơ sở (cổng nội dung ở M3); (2) nhãn ngón `L5…R5` / `T5…P5` trên phím là nháp, cần xem trẻ có hiểu không; (3) khuyến nghị cho một trẻ thử M1 trước khi làm M2 để chỉnh độ dài bài và lời hướng dẫn.

---

## M2 — Engine game Giọt Nước

**Phạm vi:** engine thuần, renderer canvas, game loop, HUD, tổng kết. Chỉ cần chơi được `G1.1` và `G1.2` trước.

- [x] `prng.ts` (mulberry32, từ M1), `clock.ts` (`FixedStepper`: engine không đọc đồng hồ, thời gian = tổng bước), hằng số trong `data/constants.ts`
- [x] `matcher.ts` (khớp/khoá target; so khớp ký tự chính xác nên chữ hoa gõ cho chữ thường vẫn là sai), `scoring.ts`, `difficulty.ts`, `rain-game.ts` (state machine: pre → countdown → playing → paused → won/flooded)
- [x] `spawner.ts`: làn, tránh trùng ký tự đầu và 3 giọt gần nhất, jitter, tất định theo seed
- [x] `canvas-stage.ts`: HiDPI (trần 2), rAF + fixed timestep 60 Hz, nội suy bằng `alpha` _(canvas logic 1280×430 chứ không phải 1280×720: bàn phím và HUD là DOM nằm trên/dưới canvas, xem Decisions log)_
- [x] `rain-renderer.ts` + `house.ts` + `particles.ts`: giọt nước, nước dâng, ngôi nhà đổi tâm trạng (vui/lo/sợ), tia nước khi vỡ và khi chạm nước, hạt có trần 60, nền tĩnh vẽ sẵn vào canvas phụ
- [x] HUD: điểm, combo, độ chính xác, mực nước (số % và thanh), số giọt đã dùng, nút tạm dừng
- [x] Pre-level (phím, mẹo, nút Bắt đầu bằng Enter/Space), Countdown 3-2-1, Pause (Esc, nút, mất focus/ẩn tab), Resume có countdown 3 giây
- [x] Summary (thắng/ngập/"suýt rồi" cho bão), Enter chơi lại ngay, 3 phím cần luyện khi ngập, "Kỷ lục mới!"
- [x] Ghi `SessionSummary` + `records.top` + `records.perUnit` + sao + `progress` + `totals` + `keyStats` (`recordGameSession`); thoát giữa chừng lưu phiên `quit`
- [x] Unit test T1–T5, T8, T9, T11, T12 (GAME_RULES.md mục 13) và test mở rộng cho engine, ghi tiến độ, dữ liệu level
- [x] Cơ chế Assist: ô chọn "Chế độ dễ hơn" ở pre-level (lưu vào `settings.assist`) + gợi ý bật sau 2 lần ngập liên tiếp ở cùng level _(màn Settings đầy đủ chưa có trong milestone nào, xem "Việc mở sau M2")_

**Nghiệm thu**
- AC-M2.1: Tất cả test vector T1–T5, T8, T9, T11, T12 xanh.
- AC-M2.2: `G1.1` chơi trọn từ Home → Summary → Chơi lại, không lỗi console.
- AC-M2.3: Cùng `seed` ⇒ cùng chuỗi target (kiểm bằng test headless).
- AC-M2.4: Mất focus cửa sổ → tự tạm dừng; tiếp tục có countdown; thời gian pause không tính vào `activeMs`.
- AC-M2.5: Giữ ≥ 55 FPS trên máy phát triển và ≥ 30 FPS khi bị throttle CPU 4× trong DevTools.
- AC-M2.6: Khi ngập, Summary dùng giọng điệu tích cực, hiện thời gian giữ nhà và 3 phím cần luyện; Enter chơi lại ngay.
- AC-M2.7: Gõ lúc không có target nào → không tính lỗi, không trừ điểm.
- AC-M2.8: Không rò bộ nhớ rõ rệt: chơi liên tục 10 màn, heap ổn định (kiểm tay bằng DevTools).

**Kết quả nghiệm thu M2 (2026-11-30)**

| AC | Kết quả | Ghi chú |
|---|---|---|
| M2.1 | PASS | T1 (130 điểm, cả qua engine), T2, T3, T4 (1380), T5 (3★/2★/1★/0★, bão 0,84 → `failed`), T8 (1,05 / 0,97 / 0,97 / 0,89, trần/sàn, Assist, bão), T9 (khoá "the", `c` là sai; spawner không tạo trùng ký tự đầu), T11, T12 (ngập đúng 1 lần). `tests/engine/*.test.ts` |
| M2.2 | PASS (Chromium, `file://`) | E2E `game.spec.ts`: Home → Pre-level → countdown → chơi trọn G1.1 (đồng hồ giả) → Summary 3★ → Enter chơi lại. Không lỗi console, không request mạng |
| M2.3 | PASS | Test T11: cùng seed ⇒ cùng (chữ, làn, x, thời điểm); khác seed ⇒ khác |
| M2.4 | PASS (mô phỏng blur) | Esc và sự kiện `blur` giả lập mở menu tạm dừng; 8 giây tạm dừng không đổi `activeMs` hay vị trí giọt; Tiếp tục → countdown 3 giây. **Chưa thử với việc đổi cửa sổ/tab thật: NOT RUN** |
| M2.5 | PASS (chỉ để tham khảo) | Chromium headless trên máy phát triển: 60,1 FPS; throttle CPU 4× qua CDP: 60,2 FPS. **Chưa đo trên Chromebook hay DevTools Performance: NOT RUN.** Chromium headless khoá rAF ở 60 Hz nên con số này chỉ cho biết khung hình rẻ hơn 16 ms |
| M2.6 | PASS | Tiêu đề "Splash! The house got wet.", "giữ nhà an toàn được 29 s", 3 phím cần luyện, nút Chơi lại được focus, Enter chơi lại. Sau 2 lần ngập liên tiếp: gợi ý bật chế độ dễ hơn, bật xong `settings.assist = true` |
| M2.7 | PASS | Unit (`handleKey` trả `ignored`, 0 lỗi, 0 trừ điểm) và E2E (gõ `asd` trước giọt đầu: chính xác 100%, điểm 0) |
| M2.8 | PASS (xấp xỉ tự động) | Heap sau GC: 2,37 MB sau màn 1, 2,68 MB sau màn 10. **Kiểm tay bằng DevTools chưa làm: NOT RUN** |

Kiểm tay đã làm: xem ảnh chụp màn Pre-level, đang chơi, nước 50% (nhà "lo"), ngập (nhà "sợ"), Summary ngập. **Chưa làm:** thử với trẻ 10–12 tuổi (độ khó G1.1/G1.2, tốc độ rơi 55–65 px/s), Firefox/Safari, âm thanh (M5), nhìn lại bản dịch tiếng Việt của màn game.

**Việc mở sau M2:**
1. Màn **Settings** (SPEC mục 5.8) chưa nằm trong checklist của milestone nào. Hiện chỉ có `assist` bật được ở pre-level và sau 2 lần ngập; các cài đặt khác (âm thanh, gợi ý bàn phím, mục tiêu hằng ngày, cỡ chữ, giảm chuyển động, mẫu ngón tay, bố cục) chưa có giao diện. Cần quyết định milestone nào làm.
2. Trọng số phím yếu khi sinh giọt (GAME_RULES mục 11, ×2,5) chưa làm vì cần dữ liệu phím yếu của M4.
3. Góp ý sau M1 trong `docs/FEEDBACK.md` chưa đưa vào kế hoạch (xem phần dưới).
4. (Đã xử lý ở M2.1) Giọt dạng từ ("viên thuốc") nay được G1.3 dùng, với danh sách từ hàng cơ sở tạm thời; danh sách từ đầy đủ, blocklist và duyệt tay vẫn là cổng của M3.

### M2.1 — Chỉnh sau khi chủ sản phẩm chơi thử (2026-11-30)

Yêu cầu của chủ sản phẩm sau khi chơi G1.1 và G1.2. Luật mới đã ghi vào `GAME_RULES.md` (mục 4, 5, 7, 10, T5, T13), `LEVELS.md` (mục 2, 5), `SPEC.md` (mục 3, 5.3) và `ARCHITECTURE.md` (mục 6).

- [x] **Nước rút khi gõ đúng:** mỗi giọt gõ xong đẩy mực nước xuống `waterPerPop` (2, 2, 3 tuỳ game; trước đây cố định 1%, không thấy được). Hình vẽ mực nước/lửa đi theo mức thật với độ trễ 0,14 s nên dâng và rút êm
- [x] **Nhiều chữ hơn, càng về cuối càng khó** (con số cập nhật ở M2.2): quota 40 / 60 / 30 từ (≈ 40, 60, 112 chữ); mỗi level có `ramp` (rơi nhanh hơn, giọt dày hơn, nhiều giọt cùng lúc hơn khi gần hết màn). Game sau nhiều chữ hơn và dày hơn ở cuối màn so với game trước
- [x] **Điều kiện qua theo game:** thắng và chính xác ≥ 90% (G1.1), 80% (G1.2), 70% (G1.3). Thắng mà thấp hơn là "Suýt rồi!" (`failed`, 0 sao, chưa qua). Bão sẽ dùng 85% khi làm M3
- [x] **G1.3 là game lửa:** quả cầu lửa mang từ ngắn (từ hàng cơ sở), lửa dâng quanh nhà (thân lửa trong suốt, ngọn lửa nhiều lớp nhấp nháy), "cháy nhà" khi đầy; chữ và màu riêng cho game lửa; biểu tượng 🔥 trên bản đồ
- [x] **Chỉ 5% điểm cao nhất cần gõ nhanh:** điểm tốc độ (tối đa 5% điểm tối đa) và `scorePct` trên màn tổng kết; "Ngón tay tia chớp" từ 95%. Qua màn và sao không phụ thuộc tốc độ
- [x] **Kiểm bằng người chơi mô phỏng** (`tests/engine/bots.ts`, `balance.test.ts`, 6 seed mỗi người): người thạo phím (24 từ/phút) qua cả 3 game và không chạm 95%; người chính xác tuyệt đối nhưng chậm (18 từ/phút) qua cả 3 game, tối đa khoảng 95%; người cực nhanh qua cả 3 và đạt ≥ 98%; người mới tập không qua được G1.3, và G1.1/G1.2 hầu như không qua
- [x] Test: 413 unit (thêm nước rút, ramp, điểm tốc độ, ngưỡng qua bài, dữ liệu level, bot) và 41 E2E (thêm G1.3 lửa, nước rút, "suýt rồi", tia chớp, cháy nhà)

**Con số thật từ bot** (trung bình 6 seed; "pass" = số lần qua trên 6; "%" = `scorePct`):

| Game | Thạo phím (24 từ/phút) | Chính xác nhưng chậm (18 từ/phút) | Cực nhanh (70 từ/phút) | Mới tập |
|---|---|---|---|---|
| G1.1 (90%) | pass 6, 83% | pass 6, 95% | pass 6, 100% | pass 0, ngập 0 |
| G1.2 (80%) | pass 6, 77% | pass 6, 92% | pass 6, 99% | pass 1 |
| G1.3 (70%) | pass 6, 70% | pass 6, 53% (nước lên tới 67%) | pass 6, 100% | pass 0, ngập 6 |

**Lưu ý trung thực:** số liệu trên là của bot, không phải trẻ thật. Mức "thạo phím", "chậm" và "mới tập" do tôi đặt (thời gian phản ứng, số phím mỗi giây, tỉ lệ gõ nhầm) và chưa kiểm với trẻ 10–12 tuổi (rủi ro R5). Các hằng số điều chỉnh nằm ở `curriculum.ts` (`ramp`, `quota`, `waterPerPop`, `passAccuracyPct`) và `SPEED_BONUS` trong `constants.ts`.

### M2.2 — Gấp đôi số giọt và đợt tăng tốc ×2 (2026-11-30)

Yêu cầu tiếp theo của chủ sản phẩm. Luật mới đã ghi vào `GAME_RULES.md` (mục 10), `LEVELS.md` (mục 5) và `SPEC.md` (mục 5.3). Các con số của M2.1 ở trên (quota 40/60/30, ramp, bảng bot) được thay bằng bảng này.

- [x] **Gấp đôi số giọt/từ:** quota G1.1 40 → **80**, G1.2 60 → **120**, G1.3 30 → **60 từ** (≈ 80, 120, 224 chữ)
- [x] **Đợt tăng tốc cuối màn:** khi đã sinh **75%** số giọt thì **tốc độ rơi ×2, nhịp giọt ×2 và số giọt cùng lúc ×2** (tối đa 8, và không quá số ký tự đầu khác nhau). Màn hình hiện "Nhanh lên!" 1,8 giây và màn giới thiệu báo trước
- [x] Độ dốc dần (ramp) và giá trị khởi đầu được hạ nhẹ để sau khi nhân đôi vẫn vừa sức: G1.1 rơi 50 px/s, giọt cách 2,4 s; G1.2 55 px/s, 2,0 s; G1.3 40 px/s, 4,2 s; game lửa: lọt +8, gõ xong −5
- [x] Test: 422 unit (thêm: đợt tăng tốc trong spawner và engine, giới hạn 8 giọt, dữ liệu level mới, bot) và 43 E2E (thêm: đợt tăng tốc đo tốc độ giọt đến trước/sau 75%, màn giới thiệu báo trước; các màn dài hơn nên timeout E2E nới lên 150 s)

**Cách tôi hiểu yêu cầu.** "Đạt 70–80% số điểm để qua bài": qua bài tính theo độ chính xác chứ không theo điểm, nên tôi lấy **75% tiến độ trong màn** (chọn giữa 70 và 80). Nếu anh/chị muốn mốc khác hoặc tính theo điểm thật thì chỉ cần đổi `SURGE.at` (một dòng, `constants.ts`).

**Con số thật từ bot** (6 seed mỗi ô; "pass" = số lần qua trên 6; "%" = `scorePct`):

| Game | Thạo phím (24 từ/phút) | Chính xác nhưng chậm (18 từ/phút) | Cực nhanh (70 từ/phút) | Mới tập |
|---|---|---|---|---|
| G1.1 (90%) | pass 6, 80% điểm | pass 6, 77% | pass 6, 99% | pass 0 |
| G1.2 (80%) | pass 6, 68% | pass 6, 62% | pass 6, 99% | pass 0 |
| G1.3 (70%) | pass 6, 54% (nước tới ~70%) | pass 2, ngập 4 | pass 6, 100% | pass 0, ngập 6 |

Thời gian một màn của người thạo phím: **2 phút 15 giây (G1.1), 2 phút 45 giây (G1.2), 3 phút (G1.3)**, dài hơn mục tiêu 1–3 phút của SPEC mục 2 vì số giọt đã gấp đôi.

**Điều tôi thấy khi hiệu chỉnh, cần anh/chị biết:**
- Nếu để đợt ×2 chồng lên độ dốc cũ, người thạo phím ngập G1.3 6/6 và người gõ chậm ngập G1.2. Khi tốc độ rơi gấp đôi một giọt chỉ sống khoảng 2,7 giây, trong khi người chơi cần ~1 giây mới nhận ra rồi mới gõ. Vì vậy tôi giảm độ dốc dần và giá trị khởi đầu.
- **G1.3 (từ) đòi nhịp gõ đều khoảng 24 từ/phút trở lên** ở đoạn cuối. Người chính xác nhưng gõ chậm (18 từ/phút) qua G1.1 và G1.2 nhưng hầu như ngập ở G1.3. Đây là hệ quả của "nhân đôi" với từ dài: một từ cần ~3 giây gõ liên tục, còn đợt tăng tốc thả từ mới mỗi ~2 giây.
- Chế độ dễ hơn (Assist) vẫn làm chậm cả đợt tăng tốc.

Số liệu là của bot, chưa phải trẻ thật (rủi ro R5).

### M2.3 — Bão B1, "Storm: the home row" (2026-11-30, làm sớm so với M3)

- [x] **B1 chơi được:** mở khi cả 3 game G1.1 đến G1.3 đã qua (`playable: true`, dữ liệu trong `curriculum.ts`); nút "Tiếp theo" sau G1.3 dẫn thẳng vào bão
- [x] **70% phím lẻ / 30% từ:** level mới có `wordShare`; Spawner chọn loại trước rồi chọn trong loại (vẫn không trùng ký tự đầu). Bộ chữ: 10 phím hàng cơ sở và 27 từ hàng cơ sở tạm thời
- [x] **Không thích ứng:** tốc độ cố định 1,0 (Assist 0,85) để mọi người làm cùng một bài; cần chính xác ≥ 85% (`passAccuracyPct`); quả từ lọt +12, phím lẻ lọt +10, gõ xong −3; có cả đợt tăng tốc ×2 ở 75%; 100 giọt
- [x] **Giao diện giông bão:** theme `storm` (bầu trời tối, mây đen, mưa nặng hơn, chớp thỉnh thoảng; tắt khi giảm chuyển động), chuỗi EN/VI cho màn giới thiệu, tổng kết thắng
- [x] Hiệu chỉnh bằng bot (6 seed): thạo phím qua 6/6 (nước lên ~44%), chính xác nhưng chậm qua 5/6, cực nhanh qua 6/6 (≥ 98% điểm), mới tập ngập 6/6; một màn ≈ 3 phút 15 giây
- [x] Test: bộ unit 435 qua (thêm: dữ liệu bão, trộn phím/từ, bot cho bão, mở khoá), `tsc`, lint và `check:i18n` (278 key) sạch. **E2E không chạy lần này** theo yêu cầu, và chưa có E2E riêng cho bão; hai file `lessons.spec.ts`, `game.spec.ts` chưa kiểm lại sau thay đổi này. Chưa xem ảnh chụp giao diện bão/chớp (**NOT RUN**)

Lưu ý: bão có ít chữ hơn G1.3 (≈ 180 so với ≈ 224) vì 70% giọt chỉ là một phím; nếu muốn bão luôn nhiều chữ nhất thì tăng `quota`, đổi lại màn dài hơn 3 phút 15 giây.

---

## M2_VI — Gõ tiếng Việt (Telex), làm trước M3 và M4

**Quyết định (chủ sản phẩm, 2026-11-30):** làm tính năng gõ tiếng Việt như một milestone tên M2_VI, **trước M3 và M4**; chỉ Telex; đối tượng là trẻ Việt từ 11 tuổi, **giữ nguyên phần tiếng Anh** để tập gõ phím chuẩn; đặt dấu kiểu mới (`hòa`); chấp nhận **hai cách gõ** mỗi âm tiết (dấu ở cuối âm tiết hoặc ngay sau cụm nguyên âm). Thiết kế, quy mô từ vựng và rủi ro: `docs/VIETNAMESE_TYPING_PLAN.md`. Chưa làm gì trong code. Ước lượng thô (chưa đo đạc): 3 đến 4 tuần làm việc, chưa kể thời gian duyệt từ.

**Phạm vi:** bộ ghép dấu Telex thuần, mục tiêu có nhiều cách gõ, nhận ra bộ gõ đang bật, bộ từ chọn lọc, track bài học và game tiếng Việt. Không làm VNI, không làm gõ tự do.

- [ ] **V0 — thử bộ gõ trên máy thật:** một trang HTML một file (`tools/`, không nằm trong bản build) ghi `key`, `code`, `isComposing`, `keyCode` khi gõ; thử Chrome/Edge với Unikey (tắt/bật), bàn phím Telex của Windows (tắt/bật), macOS, ChromeOS nếu có; ghi bảng kết quả vào tài liệu đề xuất
- [ ] **Nhận ra bộ gõ đang bật** (mục 3b của tài liệu đề xuất): phím có `key` là chữ cái ngoài ASCII khi bài chỉ cần phím ASCII, `Process`/229/`isComposing`; không phạt các phím đó; banner song ngữ giữ đến khi trẻ gõ vài phím ASCII liền nhau. Áp dụng cả cho bài tiếng Anh hiện có
- [ ] **`src/engine/vietnamese.ts`:** `composeTelex` (hiển thị), `telexVariants(âm tiết)` (2 cách gõ phổ biến), đặt dấu kiểu mới; test vector
- [ ] **Mục tiêu có nhiều cách gõ** trong drill, lesson và game: chấm phím theo tiền tố của danh sách cách gõ; hiển thị chữ đích có dấu và phần đã ghép; engine game đổi cách so khớp, giữ nguyên phần còn lại
- [ ] **Bộ từ tiếng Việt chọn lọc** (khoảng 300 đến 400 mục), blocklist tiếng Việt, `validate:words` có **bảng phủ các kiểu gõ**; **cổng duyệt tay bởi người bản ngữ**
- [ ] **Track V1–V5** (mũ `â ê ô`, móc `ă ơ ư đ`, 5 dấu thanh, âm tiết hai chữ và vần khó, câu ngắn): bài học 3 drill qua ≥ 90%, game giọt mưa tiếng Việt, mở khoá, mục "Tiếng Việt" trên bản đồ, hướng dẫn tay và ngón cho phím dấu `s f r x j`
- [ ] i18n EN/VI cho màn mới; xuất/nhập hồ sơ có bài `V*`; xác nhận có cần tăng `SCHEMA_VERSION` hay không (nhiều khả năng không)

**Nghiệm thu**
- AC-V.1: Bảng V0 cho ít nhất Windows (Unikey tắt/bật, bàn phím Telex của Windows tắt/bật) và macOS; mỗi trường hợp ghi `key`, `code`, `isComposing`; xác nhận cách A chạy được khi tắt bộ gõ hệ điều hành.
- AC-V.2: Với mọi từ trong bộ từ, ghép từng cách gõ trong `telexVariants` cho đúng chữ đó; test các ca khó `hòa`, `hóa`, `khỏe`, `thủy`, `quả`, `giữ`, `thuở`, `người`, `trường`, `tuyết`.
- AC-V.3: Gõ "việt" bằng `vieetj` và bằng `vieejt` đều đúng, 0 lỗi; đổi cách giữa chừng trong cùng một âm tiết bị tính lỗi đúng một lần.
- AC-V.4: Với mỗi chuỗi sự kiện ghi ở V0 (mô phỏng bằng test), banner hiện, 0 lỗi, 0 điểm trừ, banner không tắt khi chưa có phím ASCII liền nhau.
- AC-V.5: Toàn bộ bài và game tiếng Anh không đổi: mọi test hiện có vẫn xanh.
- AC-V.6: Bảng phủ xanh; chủ sản phẩm duyệt tay bộ từ và ghi vào Decisions log.
- AC-V.7: Chơi hết track V1–V5 bằng bàn phím thật; tải lại giữ tiến độ; xuất rồi nhập hồ sơ giữ nguyên.
- AC-V.8: Nếu có thể, 2 đến 3 trẻ 11 tuổi thử: hiểu cách gõ dấu mà không cần giải thích nhiều.

---


## M3 — Nội dung Stage 1–3, Boss, mờ dần bàn phím

**Phạm vi:** toàn bộ lộ trình MVP.

- [ ] `curriculum.ts` đủ Stage 1–3 (bài học, game level, boss, tham số theo LEVELS.md)
- [ ] Bài học Stage 2 (L2.1–L2.13) và Stage 3 (L3.1–L3.4), bao gồm Shift/chữ hoa và `caseSensitive`
- [ ] Target dạng từ (khoá target, `typedCount`, đổi màu chữ đã gõ), giọt dạng "viên thuốc"
- [ ] Danh sách từ `WORDS_3/4/5/NAMES` + từ hàng cơ sở + `blocklist.ts` + script `validate:words`
- [ ] **Cổng kiểm duyệt nội dung:** xuất toàn bộ danh sách từ ra một file để chủ sản phẩm duyệt tay trước khi sang M4
- [ ] Boss (bão) cho Stage 1–3 (không thích ứng, quy tắc qua ≥ 85%) _(B1 của Stage 1 đã làm ở M2.3; còn B2, B3)_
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
| 2026-11-28 | Phím cách gửi như sự kiện `char` (key `' '`), bỏ `Space` khỏi nhóm `control` trong ARCHITECTURE mục 5 | Claude. Drill phải gõ dấu cách |
| 2026-11-28 | Engine được `import type` từ `storage/schema` (chỉ kiểu, không phụ thuộc lúc chạy) | Claude. ARCHITECTURE mục 3 cấm engine import storage; các kiểu `Profile`/`KeyStat` nằm ở schema |
| 2026-11-28 | `activeMs` của bài học = tổng (phím đầu → phím đúng cuối) của từng drill, không tính thời gian đọc giữa các drill | Claude, theo GAME_RULES mục 6. M4 xem lại khi tính mục tiêu hằng ngày |
| 2026-11-28 | Thoát giữa bài (Esc/nút Thoát, có hộp xác nhận) lưu một phiên `quit`: cộng thời gian và thống kê phím, không tính là lần thử, không đổi tiến độ | Claude, theo GAME_RULES mục 12 |
| 2026-11-28 | L0 không tạo `SessionSummary` (không có accuracy); chưa ghi `activity` theo ngày (để M4) | Claude |
| 2026-11-28 | Bài ôn (L1.6, L1.7) không có phím mới nên không dùng drill kiểu A: L1.6 = B,B,C; L1.7 = C,C,C | Claude |
| 2026-11-28 | Drill kiểu C chỉ bắt buộc phủ mọi phím trọng tâm khi bài có ≤ 3 phím; không từ nào chứa `;` nên L1.4 (và L1.1) rơi về kiểu B, đúng điều spec cho phép | Claude. Test bắt được lỗi L1.7 luôn rơi về B trước khi sửa |
| 2026-11-28 | Danh sách từ hàng cơ sở bỏ `hag gasha slag gal jag jags fad sag` (còn 27 từ). Tạm thời, chủ sản phẩm duyệt tay ở M3 | Claude |
| 2026-11-28 | Bảng màu ngón: Okabe-Ito, thứ tự chọn bằng tìm kiếm vét cạn (ΔE nhỏ nhất giữa ngón kề nhau = 33 dưới 4 loại thị lực). Cặp ngón không kề nhau vẫn có thể giống nhau với người mù màu nên có thêm nhãn ngón và mẫu tuỳ chọn | Claude. Test đọc `tokens.css` và kiểm lại mỗi lần chạy |
| 2026-11-28 | Nhãn ngón trên phím: đánh số (`L5…R5`, vi `T5…P5`, ngón cái `1`); sơ đồ bàn tay hiện tên đầy đủ | Claude, nháp cần duyệt |
| 2026-11-28 | WPM trên thanh HUD chỉ hiện sau ≥ 3 giây và ≥ 8 phím đúng; độ chính xác hiển thị làm tròn xuống (89,9% không hiện thành 90%) | Claude |
| 2026-11-28 | Game và boss của Stage 1 có trong giáo trình với `playable: false`; bản đồ hiện "Sắp ra mắt" cho đến M2 | Claude |
| 2026-11-30 | Các dấu tick đầu M2 (engine, renderer, HUD) có trong PLAN.md nhưng không có code nào trên đĩa; M2 được làm lại từ đầu và chỉ tick sau khi chạy test | Claude |
| 2026-11-30 | `clock.ts` chứa `FixedStepper` (bộ cộng dồn bước 1/60 s, trần 5 bước/khung); không có interface `Clock` riêng vì thời gian của engine là tổng các `dt` được đưa vào | Claude |
| 2026-11-30 | Thêm `src/engine/spawner.ts` (ARCHITECTURE mục 2 không liệt kê) để test T9/T11 độc lập với state machine | Claude |
| 2026-11-30 | Engine phát sự kiện qua một callback `onEvent` thay vì đọc từ snapshot; `snapshot()` trả về cùng một đối tượng được làm mới tại chỗ, `drops` là mảng sống (pool 8 giọt tái sử dụng) | Claude, lệch nhẹ ARCHITECTURE mục 4 vì dễ test T12 "phát đúng 1 lần" |
| 2026-11-30 | Canvas logic 1280×430 (sân chơi 0–400 cộng dải cỏ) chứ không phải 1280×720; HUD và bàn phím là DOM trên/dưới, chiều rộng cột game theo chiều cao cửa sổ để không phải cuộn (kiểm ở 1366×650) | Claude, lệch ARCHITECTURE mục 10 |
| 2026-11-30 | Matcher so khớp ký tự chính xác ở mọi level; cờ `caseSensitive` của level chỉ nói pool có được chứa chữ hoa hay không (M3 dùng khi dựng pool). Kết quả đúng với GAME_RULES mục 3.1 | Claude |
| 2026-11-30 | Điểm từ dùng combo trước phím cuối: `5 × độ dài × mult(combo trước phím)`, cùng hệ số với điểm ký tự cuối | Claude, GAME_RULES mục 4 không nói rõ trước hay sau khi tăng combo |
| 2026-11-30 | Sao và đạt bão tính bằng số nguyên clean/dirty (T5 viết thành 96/4, 89/11, 84/16), tránh sai số số thực ở biên | Claude |
| 2026-11-30 | Sai do Caps Lock vẫn đánh dấu 1 ký tự dirty, nhưng chỉ trừ điểm, reset combo và tính lần gõ sai tối đa 1 lần/giây (như bài học) | Claude, theo SPEC mục 9 |
| 2026-11-30 | Tốc độ rơi áp dụng chung cho mọi giọt theo `speedMul` hiện tại (không cố định theo lúc sinh), đúng câu "vy như nhau cho mọi target trong cùng thời điểm" | Claude |
| 2026-11-30 | Chỉ phiên `passed` mới vào `records.top`/`perUnit`; ngập vẫn cộng điểm và `attempts` nhưng không vào danh sách. WPM của game lưu trong phiên và `bestWpm` của level nhưng không bao giờ vào `records.bestWpm` | Claude, theo GAME_RULES mục 5, 6 |
| 2026-11-30 | Assist: ô chọn ở pre-level và gợi ý sau 2 lần ngập liên tiếp (đếm từ `sessions` đã lưu, bỏ qua phiên `quit`) là toàn bộ giao diện cho tới khi có màn Settings | Claude, cần chủ sản phẩm quyết định milestone cho Settings |
| 2026-11-30 | Giữ phím Enter/Space/Esc trên Summary bị bỏ qua 0,5 giây đầu, để một phím gõ dở của game không chơi lại hay thoát nhầm | Claude |
| 2026-11-30 | Vùng chơi phơi `data-phase`, `data-drops`, `data-active` cho E2E (chữ vẽ trên canvas nên test không đọc được); E2E dùng `page.clock` để chạy màn 70 giây trong vài giây | Claude |
| 2026-11-30 | Cập nhật test M1 vốn khẳng định "game chưa chơi được" (`unlock.test.ts`, `lessons.spec.ts`) cho khớp M2: G1.1 và G1.2 chơi được, G1.3 và B1 vẫn "Sắp ra mắt" | Claude |
| 2026-11-30 | Gõ đúng làm nước rút theo `waterPerPop` của level (2, 2, 3) thay vì 1% cố định | Chủ sản phẩm (yêu cầu), Claude (số cụ thể) |
| 2026-11-30 | Mỗi level có ramp theo tiến độ sinh giọt: nhanh hơn, dày hơn, nhiều giọt cùng lúc hơn về cuối màn. Quota G1.1/G1.2/G1.3 = 40/60/30 từ | Chủ sản phẩm (yêu cầu), Claude (số cụ thể, hiệu chỉnh bằng bot) |
| 2026-11-30 | Qua game khi thắng và chính xác ≥ 90% / 80% / 70% (G1.1/G1.2/G1.3); thắng mà thấp hơn là `failed`, 0 sao. Quy tắc bão 85% trước đây thành `passAccuracyPct` của từng level | Chủ sản phẩm |
| 2026-11-30 | G1.3 là game lửa (theme `fire`): cầu lửa mang từ, lửa dâng quanh nhà, cháy nhà khi đầy. Engine vẫn gọi mức nguy hiểm là `water` (đổi tên sẽ phải đổi schema `maxWater`) | Chủ sản phẩm (yêu cầu), Claude (cách vẽ) |
| 2026-11-30 | Điểm tốc độ chiếm tối đa 5% điểm tối đa; chạy hoàn hảo nhưng chậm ≈ 95%. Không ảnh hưởng qua màn hay sao. "Nhanh" = gõ xong giọt 1 ký tự trong 0,7 s kể từ lúc hiện ra, "chậm" ≥ 1,3 s | Chủ sản phẩm (nguyên tắc 5%), Claude (cách đo và hằng số) |
| 2026-11-30 | Sao giữ nguyên (★ qua, ★★ chính xác ≥ 90%, ★★★ ≥ 95% và nước tối đa ≤ 30%). Hệ quả: G1.1 (qua ở 90%) luôn được ít nhất 2★. Có thể đổi sao theo `scorePct` nếu chủ sản phẩm muốn | Claude, cần xác nhận |
| 2026-11-30 | Mở khoá bão (M3) theo "mọi game đã **qua**" thay cho "≥ 1★" (tương đương, vì chỉ game qua mới có sao) | Claude |
| 2026-11-30 | G1.3 dùng danh sách từ hàng cơ sở tạm thời (27 từ) cho tới khi chủ sản phẩm duyệt ở M3 | Claude |
| 2026-11-30 | Gấp đôi số giọt/từ mỗi game (80, 120, 60 từ) | Chủ sản phẩm |
| 2026-11-30 | Đợt tăng tốc ×2 (tốc độ rơi, nhịp giọt, số giọt cùng lúc) khi đã sinh 75% số giọt. Mốc là tiến độ trong màn, không phải điểm, vì qua bài tính theo độ chính xác; 75% là giữa "70–80%" | Chủ sản phẩm (yêu cầu), Claude (cách hiểu và mốc) |
| 2026-11-30 | Hạ giá trị khởi đầu và độ dốc dần của các level, và game lửa dễ rút hơn (lọt +8, gõ xong −5), để sau khi nhân đôi người thạo phím vẫn qua được; hiệu chỉnh bằng bot | Claude, cần chủ sản phẩm chơi thử |
| 2026-11-30 | Giới hạn 8 giọt cùng lúc (bằng số làn và số đối tượng trong pool) áp dụng cho cả đợt tăng tốc | Claude |
| 2026-11-30 | G1.3 đòi nhịp gõ đều (khoảng 24 từ/phút) ở đoạn cuối; người gõ 18 từ/phút hầu như không qua G1.3 | Claude, nêu để chủ sản phẩm quyết định có nới không |
| 2026-11-30 | Làm bão B1 ngay (thuộc M3 trong kế hoạch), theo yêu cầu của chủ sản phẩm; dữ liệu bão dùng danh sách từ hàng cơ sở tạm thời | Chủ sản phẩm (yêu cầu), Claude |
| 2026-11-30 | Bão: theme `storm`, trộn 70% phím / 30% từ qua `wordShare`, tốc độ không thích ứng, qua khi chính xác ≥ 85%, 100 giọt, có đợt tăng tốc ×2 | Claude (theo LEVELS mục 5 và các yêu cầu trước) |
| 2026-11-30 | Gõ tiếng Việt, nếu làm, **chỉ hỗ trợ Telex**; bỏ VNI vì lỗi thời và không còn phổ biến trên macOS/Windows hiện nay. Đề xuất đã cập nhật, chủ sản phẩm sẽ cân nhắc có làm hay không | Chủ sản phẩm |
| 2026-11-30 | Gõ tiếng Việt thành milestone **M2_VI, làm trước M3 và M4**; chấp nhận hai cách gõ mỗi âm tiết (dấu ở cuối hoặc ngay sau cụm nguyên âm); đặt dấu kiểu mới (`hòa`) | Chủ sản phẩm |
| 2026-11-30 | Gõ tiếng Việt: đối tượng là trẻ Việt từ 11 tuổi tập gõ tiếng Việt, **giữ phần tiếng Anh** để tập gõ phím chuẩn; đặt dấu kiểu mới (`hòa`) | Chủ sản phẩm |
| 2026-11-30 | Soạn đề xuất gõ tiếng Việt ở `docs/VIETNAMESE_TYPING_PLAN.md` (chưa làm gì trong code), chọn việc này thay vì làm hàng phím khác vì hàng trên/dưới là cả Stage 2 của M3 | Claude, chờ chủ sản phẩm quyết định |

*(Claude Code bổ sung các quyết định mới vào bảng này, kèm người quyết định.)*

---

## Góp ý sau M1 (chờ quyết định, chưa làm)

Nguồn: `docs/FEEDBACK.md`. Chủ sản phẩm yêu cầu quay lại sau khi xong M2. Nhiều mục vượt phạm vi SPEC mục 3 (CLAUDE.md luật 12), nên cần quyết định từng mục trước khi làm; nhóm ngay dưới chỉ là gợi ý.

| # | Góp ý | Chạm tới | Ghi chú |
|---|---|---|---|
| 1 | Bài làm quen cần gõ lặp 5–6 lần | `curriculum.ts`, L0, `drill` | Có thể là sửa nội dung (thêm drill/lượt lặp), nhỏ |
| 2 | Qua bài khi lỗi < 20%, vẫn có sao, cho nâng hạng | `LESSON.passPct` (hiện 90%) | Đổi SPEC mục 5.2 và GAME_RULES mục 7: ngưỡng qua bài sẽ là 80%, sao giữ 90/95/98 |
| 3 | Trình độ tương đương mức nào trên thế giới, đai/đẳng | mới | Không có trong SPEC; cần thang WPM/accuracy và nguồn tham chiếu |
| 4 | Thêm bài luyện mỗi bài học; thử thách đếm ngược sau 80% bài | `curriculum`, `lesson` | Đổi cấu trúc "3 drill mỗi bài" của LEVELS mục 3 |
| 5 | Điểm tích luỹ hiện ở profile; gõ sai trừ điểm trong bài học | `Totals.points`, `lessonScore` | Bài học hiện `5 × clean`, không có trừ điểm (GAME_RULES mục 5) |
| 6 | Ký tự drill là ngẫu nhiên hay lặp mẫu có sẵn? | trả lời | Mỗi lần làm bài có seed mới (`Date.now()` + `Math.random` ở tầng app) nên chữ khác nhau giữa các lần. Kiểu A: mẫu lặp/xen kẽ/đối xứng của phím mới; kiểu B: token 2–4 ký tự ngẫu nhiên từ phím mới và đã học; kiểu C: từ thật chọn ngẫu nhiên (cùng seed ⇒ cùng bài, dùng để test) |

FAQ: khi deploy chỉ cần một file `dist/index.html` (luật cứng 1; font, CSS, JS đều nhúng). Dữ liệu người chơi nằm ở `localStorage` của trình duyệt, nên cần giữ cùng thư mục/trình duyệt hoặc dùng Sao lưu.

---

## Backlog (ý tưởng chưa làm — đừng tự triển khai)

- Thách đấu ghost race bằng link chứa seed + điểm (Phase 1.5)
- Bài kiểm tra xếp lớp "Tôi đã biết gõ" để bỏ qua Stage
- Mã chia sẻ ngắn (chuỗi nén) thay vì file để chuyển hồ sơ giữa máy
- Sync bằng File System Access API (Chrome/Edge) vào thư mục Drive/OneDrive đã đồng bộ
- Theme bong bóng bay lên, đá rơi; âm nhạc nền
- Bố cục QWERTZ/AZERTY; (gõ tiếng Việt đã chuyển thành milestone M2_VI, xem phía trên)
- Hiển thị nghĩa tiếng Việt của từ sau khi gõ
- Chế độ lớp học (giáo viên), leaderboard thật khi có backend
- Font thân thiện cho người khó đọc (dyslexia)
- Phase 2 (13–18 tuổi): đoạn văn, code đơn giản, thi đấu realtime, theme "người lớn"
