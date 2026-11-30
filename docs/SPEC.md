# SPEC.md — Đặc tả sản phẩm

Tên làm việc: **Typing Fun Game** (theme MVP: *Giọt Nước & Ngôi Nhà* / *Raindrop Rescue*).
Tên hiển thị chính thức do chủ sản phẩm quyết định sau; để trong i18n key `app.title`.

---

## 1. Tầm nhìn và đối tượng

- **Đối tượng Phase 1:** 10–12 tuổi, biết đọc tiếng Anh cơ bản, chưa gõ 10 ngón. Giao diện song ngữ Anh/Việt, trẻ dùng được kể cả khi chưa đọc tốt tiếng Anh.
- **Phase 2 (ngoài phạm vi):** 13–18 tuổi (đoạn văn, code, theme khác, thách đấu).
- **Mục tiêu sản phẩm:** trẻ **gõ đúng 10 ngón không nhìn bàn phím** và **muốn quay lại mỗi ngày**.
- **Hai chế độ tách bạch:**
  - **Học (Learn):** bài tập có hướng dẫn đặt tay, như Typing Master.
  - **Chơi (Play):** game giọt nước, chỉ dùng các phím đã học.

## 2. Nguyên tắc thiết kế (dùng để phân xử khi có tranh luận)

1. **Chính xác trước, tốc độ sau.** Điểm và mở khoá ưu tiên độ chính xác. Gõ ẩu không được lợi.
2. **Không có thất bại cứng.** Nhà bị ngập chỉ kết thúc màn kèm tổng kết có ích, rồi chơi lại ngay bằng một phím.
3. **Giảm dần chỗ dựa.** Bàn phím ảo mờ dần theo giai đoạn để trẻ bỏ thói quen nhìn xuống.
4. **Thưởng nỗ lực, không chỉ thưởng người giỏi nhất.** Badge chia 3 loại: thành thạo, nỗ lực, vui.
5. **Local-first, riêng tư tuyệt đối.** Không mạng, không tài khoản thật, không tên thật. Dữ liệu ở máy người chơi, có sao lưu bằng file.
6. **Phiên ngắn 3–5 phút.** Mỗi bài học/màn chơi hoàn thành trong 1–3 phút.
7. **Một người dùng một máy, nhưng nhiều hồ sơ.** Anh chị em chia sẻ máy được.

## 3. Phạm vi

### MVP (Phase 1)

- Hồ sơ cục bộ (nhiều hồ sơ/máy), tên + avatar, xuất/nhập JSON, nhắc sao lưu
- Chế độ Học: Giai đoạn 0 (đặt tay) + Giai đoạn 1–3 (xem LEVELS.md)
- Game Giọt Nước & Ngôi Nhà: nước dâng, combo, độ khó thích ứng, màn "bão" (boss)
- Bàn phím ảo màu theo ngón tay + mờ dần theo giai đoạn
- Điểm, combo, sao, badge (3 loại), bảng kỷ lục cá nhân, heatmap phím yếu + luyện phím yếu
- Streak hằng ngày có freeze
- Song ngữ EN/VI, QWERTY-US (bàn phím dạng cấu hình)
- Âm thanh tổng hợp bằng Web Audio, tuỳ chọn tắt
- Accessibility cơ bản (xem mục 14)
- Chặn mềm thiết bị cảm ứng / màn quá nhỏ

### Sau MVP (đã thiết kế sẵn dữ liệu, chưa bắt buộc)

- Giai đoạn 4–5 (từ dài, số, dấu câu, cụm từ, câu) — M6 trong PLAN
- Thách đấu bằng link-seed (Phase 1.5)

### Không làm trong Phase 1

Backend, tài khoản thật, leaderboard so với người khác, realtime, chat, PWA, nhiều theme (ngoại lệ do chủ sản phẩm yêu cầu 2026-11-30: game số 3 của Stage 1 là game lửa, cùng luật với game mưa), mobile gameplay, QWERTZ/AZERTY (chỉ để chỗ trong kiến trúc). Gõ tiếng Việt **không còn trong danh sách này**: chủ sản phẩm đã chấp nhận làm, chỉ với bộ gõ Telex, như milestone M2_VI (`docs/VIETNAMESE_TYPING_PLAN.md`); phần tiếng Anh giữ nguyên.

---

## 4. Nền tảng và ràng buộc

- **Trình duyệt:** Chrome, Edge, Firefox, Safari bản ổn định gần nhất, desktop/laptop/Chromebook.
- **Giao thức:** `file://` là chuẩn. Cũng phải chạy y nguyên khi host tĩnh (GitHub Pages) — không viết gì chỉ chạy được ở một trong hai.
- **Màn hình:** thiết kế cho **1280×720 trở lên**, tối thiểu dùng được ở 1024×600. Canvas game dùng toạ độ logic 1280×720, scale giữ tỉ lệ 16:9 (letterbox), hỗ trợ HiDPI.
- **Mobile:** gameplay không hỗ trợ. Xem mục 13 (Device gate).
- **Dung lượng bundle:** `index.html` ≤ 2.5 MB (font đã subset).

---

## 5. Sơ đồ màn hình

```
Boot ──▶ Device gate (nếu cần)
  │
  ▼
Profile Select ──▶ Create Profile (tên + avatar)
  │
  ▼
Home (Bản đồ hành trình) ◀──────────────────────────┐
  ├─▶ Learn: Lesson 0 (đặt tay) / Lesson n ─▶ Drill ─▶ Lesson Result ─┤
  ├─▶ Play: Game Level ─▶ Pre-level ─▶ Game ─▶ Summary ───────────────┤
  ├─▶ Practice Weak Keys (bài luyện tự sinh) ──────────────────────────┤
  ├─▶ My Records (kỷ lục, so với tuần trước)                           │
  ├─▶ Badges                                                            │
  ├─▶ Streak calendar                                                   │
  ├─▶ Backup (Xuất / Nhập JSON)                                         │
  └─▶ Settings
```

- Điều hướng bằng một **screen manager trong bộ nhớ** (không dùng URL routing). Phím `Esc` = quay lại / mở menu tạm dừng.
- Mọi màn hình menu dùng được bằng cả chuột và bàn phím (Tab, Enter, mũi tên). Màn Home có phím nóng hiển thị trên nút.

### 5.1 Home

- Bản đồ hành trình dọc/ngang: các nút theo giai đoạn (Stage 0 → 5), mỗi nút là bài học (hình quyển sách) hoặc màn chơi (hình giọt nước), boss là đám mây bão.
- Nút đã khoá hiển thị ổ khoá + lý do mở khoá ("Hoàn thành bài 1.3 với ≥90%").
- Thanh trên cùng: avatar + tên, 🔥 streak, mục tiêu hôm nay (vòng tròn tiến độ), tổng điểm.
- Dòng nhỏ: "Sao lưu gần nhất: X ngày trước" + nút **Sao lưu**.
- Thẻ gợi ý "Tiếp tục" (bài kế tiếp) và "Luyện phím yếu" (khi có ≥1 phím yếu).
- Banner nhắc sao lưu theo luật ở DATA_MODEL.md.

### 5.2 Bài học (Learn)

Bố cục (1280×720):

```
┌──────────────────────────────────────────────────────────┐
│ HUD: tên bài │ độ chính xác │ WPM │ tiến độ drill (2/3)  │
├──────────────────────────────────────────────────────────┤
│  [Sơ đồ bàn tay: ngón cần dùng nhấp nháy]  Lời hướng dẫn │
│                                                          │
│     f f j j  f j f j  jf jf  ...      ← dòng chữ cần gõ  │
│     ^ con trỏ                                            │
├──────────────────────────────────────────────────────────┤
│  BÀN PHÍM ẢO (màu theo ngón, phím kế tiếp sáng lên)      │
└──────────────────────────────────────────────────────────┘
```

- **Lesson 0 — Đặt tay:** 4 bước tương tác: (1) tư thế ngồi, (2) tìm gờ nổi trên F và J, (3) đặt 8 ngón lên hàng cơ sở, (4) ngón cái trên phím cách. Bước 2–3: người chơi nhấn đúng F, J, rồi ASDF JKL; để qua bước. Có thể xem lại bất cứ lúc nào.
- **Mỗi bài học = 3 drill** (xem GAME_RULES.md mục Drill): A chỉ phím mới, B phím mới + phím đã học, C từ/từ giả (nếu có thể).
- Gõ sai: phím sai rung nhẹ, **con trỏ không tiến** cho tới khi gõ đúng, lỗi được tính 1 lần cho ký tự đó.
- Kết thúc: màn kết quả (độ chính xác, WPM, 3 phím gõ sai nhiều nhất, lời khen động viên, nút Thử lại / Bài tiếp). **Đạt ≥90% độ chính xác để qua bài.** Dưới ngưỡng: khuyến khích thử lại, không dùng lời lẽ chê bai.

### 5.3 Màn chơi (Play)

```
┌──────────────────────────────────────────────────────────┐
│ HUD: điểm │ combo ×N │ độ chính xác │ ❤ mực nước %        │
│                                                          │
│     ( g )          ( the )            giọt nước rơi      │
│          ( k )                                           │
│                                                          │
│  ~~~~~~~~~~~~~~~~~~ mực nước dâng ~~~~~~~~~~~~~~~~~~~~~  │
│            🏠 ngôi nhà (cửa sổ, mái)                     │
├──────────────────────────────────────────────────────────┤
│  BÀN PHÍM ẢO (thu nhỏ; độ hiển thị theo giai đoạn)       │
└──────────────────────────────────────────────────────────┘
```

- Giọt nước mang **1 ký tự** (Stage 1–2) hoặc **một từ/cụm** (Stage 3+). Gõ đúng thì giọt vỡ thành tia nước + âm "pop"; gõ chưa hết từ thì các chữ đã gõ đổi màu.
- Giọt chạm mặt nước = nước dâng, combo về 0. Nước tới 100% = **ngập nhà**, màn kết thúc. Gõ đúng một giọt thì nước **rút xuống** (hình vẽ nước tụt êm, thấy rõ). Càng về cuối màn giọt càng dày, rơi càng nhanh và nhiều giọt cùng lúc hơn. Khi đi được 75% màn, tốc độ rơi, nhịp giọt và số giọt cùng lúc đều tăng gấp đôi (hiện "Nhanh lên!", màn giới thiệu báo trước). Muốn **qua** phải thắng và đạt độ chính xác của game (90%, 80%, 70% cho 3 game đầu); chỉ 5% điểm cao nhất mới cần gõ nhanh (GAME_RULES mục 5).
- **Game lửa:** thay giọt mưa bằng quả cầu lửa mang từ, thay nước bằng lửa dâng quanh nhà; gõ xong một từ thì lửa dịu bớt. Ngập thành "cháy nhà". Luật và điểm giống hệt game mưa.
- Luật chi tiết: `GAME_RULES.md`.
- **Pre-level:** màn giới thiệu ngắn: phím sẽ xuất hiện, mẹo, nút **Bắt đầu** (Enter/Space). Đếm ngược 3-2-1.
- **Tạm dừng:** `Esc` hoặc khi cửa sổ mất focus. Menu: Tiếp tục / Chơi lại / Về Home. Sau tiếp tục: đếm ngược 3 giây.
- **Summary (cả khi thắng và khi ngập):**
  - Thắng: sao (1–3), điểm, độ chính xác, WPM, combo cao nhất, badge mới, "phá kỷ lục!" nếu có.
  - Ngập: giữ giọng điệu tích cực ("Nhà bị ngập rồi, nhưng bạn đã giữ nhà được 1 phút 12 giây!"), hiển thị **3 phím cần luyện thêm**, nút **Chơi lại** là hành động nổi bật nhất (Enter). Sau 2 lần ngập liên tiếp ở cùng level, gợi ý bật **Chế độ dễ hơn** (Assist) và/hoặc mở bài luyện phím yếu.

### 5.4 Kỷ lục của tôi (My Records)

Thay thế "leaderboard". Hiển thị:
- Top 10 lượt chơi tốt nhất (điểm, level, ngày)
- Tuần này vs tuần trước: số phút luyện, độ chính xác trung bình, WPM trung bình (mũi tên lên/xuống nhẹ nhàng, không dùng màu đỏ cảnh báo)
- Kỷ lục từng level (điểm, độ chính xác, WPM)
- Biểu đồ đường 14 ngày gần nhất cho độ chính xác và WPM (vẽ bằng SVG/Canvas, không thư viện)
- **Heatmap phím yếu:** bàn phím ảo tô màu theo tỉ lệ sai (xanh nhạt = tốt → cam = cần luyện), chỉ tính phím có ≥10 lần gõ. Bấm vào phím để xem số lần gõ, tỉ lệ sai, thời gian phản ứng trung bình.

### 5.5 Badge

Lưới badge theo 3 tab: Thành thạo / Nỗ lực / Vui. Badge chưa nhận hiển thị bóng mờ kèm điều kiện. Danh sách đầy đủ ở GAME_RULES.md mục Badge. Khi nhận badge mới: toast + hiệu ứng nhẹ cuối màn hình tổng kết (không làm gián đoạn lúc đang chơi).

### 5.6 Streak

- Hiển thị 🔥 chuỗi ngày hiện tại, kỷ lục, số **freeze** còn lại (biểu tượng băng).
- Lịch 8 tuần gần nhất: ô tô màu theo số phút luyện; ngày dùng freeze có biểu tượng băng.
- Luật: GAME_RULES.md mục Streak.

### 5.7 Sao lưu (Backup)

- **Xuất hồ sơ này** → tải `typing-fun_<nickname>_<YYYY-MM-DD>.json`.
- **Xuất tất cả hồ sơ** → một file gộp.
- **Nhập** → chọn file, kiểm tra, xem trước tóm tắt (tên, ngày xuất, streak, số level), chọn **Gộp** hoặc **Thay thế**.
- Giải thích bằng ngôn ngữ trẻ em + phụ huynh: "Dữ liệu của bạn được lưu trong trình duyệt trên máy này. Hãy tải file về để không bị mất nếu xoá dữ liệu duyệt web hoặc đổi máy."
- Chi tiết định dạng: DATA_MODEL.md.

### 5.8 Cài đặt (Settings)

| Cài đặt | Giá trị | Mặc định |
|---|---|---|
| Ngôn ngữ giao diện | English / Tiếng Việt | theo `navigator.language` (vi* → Việt, còn lại → English) |
| Âm thanh | Bật/Tắt + âm lượng | Bật, 60% |
| Gợi ý bàn phím | Tự động theo giai đoạn / Luôn hiện / Luôn ẩn | Tự động |
| Mục tiêu hằng ngày | 3 / 5 / 10 phút | 5 |
| Chế độ dễ hơn (Assist) | Tắt/Bật | Tắt |
| Cỡ chữ | Vừa / Lớn / Rất lớn | Vừa |
| Giảm chuyển động | Tắt/Bật | theo `prefers-reduced-motion` |
| Mẫu ngón tay cho người khó phân biệt màu | Tắt/Bật | Tắt |
| Bố cục bàn phím | QWERTY (US) | QWERTY (US) (danh sách theo layout có trong data) |

Cài đặt lưu **theo hồ sơ** (ngôn ngữ lưu thêm ở mức toàn cục để màn chọn hồ sơ cũng đúng ngôn ngữ).

---

## 6. Bàn phím ảo và hướng dẫn tay

- Dữ liệu bàn phím là **cấu hình** (`src/data/keyboards/qwerty-us.ts`), xem LEVELS.md mục 1. Mỗi phím có: `code`, nhãn, nhãn khi Shift, hàng, độ rộng, ngón tay, tay.
- **Màu theo ngón** (8 ngón + ngón cái cho phím cách). Bảng màu phải phân biệt được với mù màu đỏ-lục; dùng thêm **mẫu/nét** (chấm, sọc) khi bật "Mẫu ngón tay", và luôn có chữ viết tắt ngón nhỏ ở góc phím trên bàn phím lớn của chế độ Học.
- Phím kế tiếp **sáng + nhấp nháy nhẹ** (tắt nhấp nháy khi giảm chuyển động).
- Sơ đồ bàn tay SVG (2 bàn tay) làm sáng ngón cần dùng, kèm nhãn "ngón trỏ trái".
- Phím cần Shift: hiện Shift đối diện sáng cùng phím chữ (ngón út bên kia).
- Khi gõ sai: phím **bạn đã nhấn** nháy đỏ nhạt trên bàn phím ảo (giúp tự nhận biết), phím **đúng** vẫn sáng.

### Mờ dần theo giai đoạn (chế độ "Tự động")

| Giai đoạn | Hiển thị bàn phím ảo |
|---|---|
| 0–1 | Đủ bàn phím, màu theo ngón, nhãn ngón, sơ đồ bàn tay, phím kế tiếp sáng |
| 2 | Đủ bàn phím, màu theo ngón (nhạt hơn), phím kế tiếp sáng, không còn nhãn ngón |
| 3 | Bàn phím không màu, chỉ phím kế tiếp sáng (chỉ trong bài Học; trong game chỉ sáng sau 3 giây không gõ được) |
| 4 | Bàn phím ẩn, chỉ còn các gờ F/J; hiện gợi ý phím sau 4 giây kẹt |
| 5 | Ẩn hoàn toàn. Nút "Nhìn trộm" (Tab) hiện bàn phím 2 giây, mỗi lần dùng bị ghi nhận (không phạt điểm, chỉ để thống kê) |

Cài đặt "Luôn hiện"/"Luôn ẩn" ghi đè bảng trên. Chế độ hiển thị thực tế của mỗi phiên (`full` / `color` / `next` / `hidden`) được ghi vào `SessionSummary.hintMode` để theo dõi tiến bộ và cấp badge `blind_typist`.

---

## 7. Điểm, sao, badge, kỷ lục — tóm tắt

Chi tiết công thức và hằng số: **GAME_RULES.md**.
- Điểm theo ký tự đúng × hệ số combo; sai → trừ nhẹ + reset combo.
- Sao 1–3 theo độ chính xác + mực nước tối đa.
- Badge: Thành thạo / Nỗ lực / Vui.
- Kỷ lục: cá nhân, tuần này vs tuần trước.

## 8. Streak — tóm tắt

- Mục tiêu hằng ngày: tích luỹ đủ **X phút luyện tập chủ động** (Học hoặc Chơi). Mặc định 5, tuỳ chỉnh 3/5/10.
- Tính ngày theo **giờ địa phương** của máy.
- **Freeze:** tối đa 1 freeze, hồi 1 freeze mỗi tuần (thứ Hai), tự dùng khi bỏ lỡ đúng 1 ngày.
- Bỏ lỡ nhiều hơn → chuỗi về 0, nhưng hiển thị thông điệp động viên và kỷ lục chuỗi vẫn được giữ.

---

## 9. Input — xử lý bàn phím (rất quan trọng)

1. Lắng nghe `keydown` trên `window`. Bỏ qua `event.repeat`, và bỏ qua tổ hợp có `ctrlKey`/`metaKey`/`altKey`.
2. **Đúng/sai quyết định bằng `event.key`** (ký tự), so khớp phân biệt hoa/thường ở chỗ chữ hoa là yêu cầu bài (Stage 2.12+). Ở các bài chỉ chữ thường, ký tự gõ ra chữ hoa (do Caps Lock) vẫn tính **sai** nhưng hiện cảnh báo Caps Lock thay vì phạt lặp lại: sai do Caps Lock không tăng bộ đếm lỗi quá 1 lần mỗi giây và hiện banner "Caps Lock đang bật".
3. `event.code` chỉ dùng cho: highlight phím thực nhấn, và xác định phím cần sáng qua bảng ánh xạ `char → {code, shift}` của layout.
4. `preventDefault()` cho các phím có hành vi trình duyệt khi đang trong bài/game: `Space`, `'`, `/`, `Tab` (trừ khi menu), phím mũi tên, `Backspace`. Không chặn `F5`, `F11`, `F12`, tổ hợp Ctrl/Cmd.
5. Bộ gõ tiếng Việt (Telex/VNI/IME): nếu nhận `event.isComposing` hoặc `event.key === 'Process'`/`'Dead'` → ngừng chấm lỗi, hiện banner **"Hãy chuyển bộ gõ sang tiếng Anh (EN) để chơi"** (song ngữ). Đây là lỗi rất dễ gặp với người dùng Việt Nam.
6. Phím Shift/Ctrl/Alt đứng một mình không được tính là gõ sai. `Backspace` không có tác dụng trong Drill/Game (trẻ không được sửa lỗi bằng xoá; sai thì gõ lại đúng ký tự).
7. Mất focus cửa sổ (`blur`, `visibilitychange`) khi đang game → tự tạm dừng.
8. Đo thời gian bằng `performance.now()` tại thời điểm `keydown` (dùng `event.timeStamp` nếu chính xác hơn), không đo ở khung hình kế tiếp.

---

## 10. Device gate (chặn mềm)

Hiện màn "Hãy mở game trên máy tính nhé! 💻 / Please open this game on a computer" khi:
- `matchMedia('(pointer: coarse)')` và `matchMedia('(hover: none)')` đều đúng, **và** viewport rộng < 1024.
Có nút nhỏ "Tôi có bàn phím rời" cho phép tiếp tục (iPad có bàn phím). Khi viewport < 1024×600, hiện lời nhắc phóng to cửa sổ nhưng vẫn cho chơi.
Ở MVP, gate áp dụng cho **toàn bộ app** (đơn giản hơn). Trang chỉ cần đủ đọc được trên mobile, không cần giao diện hoàn chỉnh. (Vì phân phối bằng file zip nên không có link mời/đăng ký cần xem trên điện thoại như phương án web trước đó.)

---

## 11. Âm thanh

- Web Audio tổng hợp, **không có file âm thanh**. Danh sách: `pop` (đúng), `wrong` (sai, nhẹ nhàng, không buzzer chói tai), `splash` (giọt chạm nước), `combo-up`, `level-clear`, `flood-warning` (nước ≥70%), `badge`, `click`.
- `AudioContext` chỉ khởi tạo/resume sau tương tác đầu tiên của người dùng.
- Không có nhạc nền ở MVP (tránh khó chịu và dung lượng). Nút tắt âm luôn có trên HUD và trong Settings (bấm bằng chuột; **không** dùng phím chữ làm phím tắt trong lúc chơi vì sẽ xung đột với việc gõ).

## 12. Phong cách hình ảnh

- Vui, ấm, ít chữ, màu tươi nhưng không chói. Nhân vật/ngôi nhà vẽ bằng **SVG/Canvas vector** (không ảnh raster ngoài). Tránh hình bạo lực, tránh hình trẻ em thật.
- Ngôi nhà có "tâm trạng" theo mực nước: vui (0–30%), lo (30–70%), sợ (70–100%) — thể hiện bằng cửa sổ/biểu cảm đơn giản.
- Font: **Baloo 2** (tiêu đề, hỗ trợ tiếng Việt) và **Nunito** (nội dung) hoặc tương đương hỗ trợ đủ dấu tiếng Việt, license cho phép nhúng; subset Latin + Vietnamese, nhúng base64 woff2. Chữ trên giọt nước và dòng bài tập: font **monospace thân thiện** hoặc Nunito đậm, phân biệt rõ `l/I/1`, `O/0`.
- Cỡ chữ ký tự trong bài tập ≥ 36px logic; trong giọt nước ≥ 40px.

## 13. Hồ sơ cục bộ

- "Tài khoản" = hồ sơ: **nickname (2–16 ký tự)** + avatar (12 hình động vật có sẵn) + ID ngẫu nhiên.
- Cho phép trùng nickname (ID khác nhau). Có nút "Tên ngẫu nhiên" gợi ý tên kiểu "Cú Mèo Nhanh" / "Swift Owl" theo ngôn ngữ hiện tại. Có dòng nhắc: **đừng dùng tên thật**.
- Khuyến khích tối đa 8 hồ sơ/máy (giới hạn mềm).
- Xoá hồ sơ cần xác nhận 2 bước và gợi ý xuất file trước.

## 14. Accessibility

- Điều hướng menu bằng bàn phím, focus ring rõ, `aria-label` cho nút biểu tượng, `lang` của trang đổi theo ngôn ngữ.
- Tương phản chữ/nền ≥ 4.5:1.
- `prefers-reduced-motion` được tôn trọng (tắt rung, nhấp nháy, hạt).
- Màu ngón tay có kênh mã hoá thứ hai (mẫu/nhãn). Mực nước hiển thị cả bằng % số lẫn hình.
- Tuỳ chọn cỡ chữ lớn. Đề xuất mặc định một font dễ đọc (Nunito); tuỳ chọn font thân thiện chứng khó đọc (dyslexia-friendly) để Backlog.
- Không dùng nháy sáng > 3 lần/giây.

## 15. Yêu cầu phi chức năng

| Mục | Yêu cầu |
|---|---|
| Hiệu năng | 60 FPS mục tiêu; không rớt dưới 30 FPS trên Chromebook tầm thấp; input→phản hồi ≤ 50 ms |
| Dung lượng | `dist/index.html` ≤ 2.5 MB |
| Offline | Hoạt động 100% khi không mạng; không có request mạng nào (kiểm bằng `verify:file`) |
| Độ bền dữ liệu | Hỏng một hồ sơ không ảnh hưởng hồ sơ khác; ghi dữ liệu atomic theo key; import lỗi không làm hỏng dữ liệu hiện có |
| Quyền riêng tư | Không thu thập, không gửi dữ liệu; CSP `connect-src 'none'` |
| Bảo mật | Không `innerHTML` với dữ liệu người dùng; sanitize khi import; giới hạn file import ≤ 5 MB |
| Trình duyệt | Ma trận kiểm thử Chrome, Edge, Firefox, Safari trên `file://` (PLAN.md M5) |

## 16. Từ điển thuật ngữ

- **Drill:** một đoạn bài tập trong bài học.
- **Lesson:** bài học gồm 3 drill.
- **Level/Game level:** màn chơi giọt nước.
- **Boss / Storm (bão):** màn kiểm tra cuối giai đoạn.
- **Stage:** giai đoạn (0–5).
- **Assist:** chế độ dễ hơn (chậm hơn, nới ngưỡng).
- **Weak key:** phím có tỉ lệ sai cao so với trung bình (định nghĩa trong GAME_RULES.md).
