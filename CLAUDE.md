# CLAUDE.md — Typing Fun Game (Giọt Nước & Ngôi Nhà)

Game web luyện gõ 10 ngón cho trẻ 10–12 tuổi (Phase 1), mở rộng 13–18 sau.
Chạy **hoàn toàn offline, frontend-only**: người dùng giải nén thư mục zip rồi mở `index.html` bằng double-click (giao thức `file://`).

## Thứ tự đọc (BẮT BUỘC trước khi code)

1. `CLAUDE.md` (file này: luật cứng)
2. `docs/PLAN.md` (milestone hiện tại, checklist, tiêu chí nghiệm thu)
3. Chỉ đọc file spec liên quan milestone đang làm:
   - `docs/SPEC.md` — sản phẩm, màn hình, luồng, UX
   - `docs/ARCHITECTURE.md` — kỹ thuật, cấu trúc thư mục, build
   - `docs/DATA_MODEL.md` — dữ liệu, localStorage, export/import
   - `docs/GAME_RULES.md` — luật chơi, công thức, hằng số
   - `docs/LEVELS.md` — bàn phím, bài học, level, từ vựng

## LUẬT CỨNG (vi phạm = lỗi, phải sửa ngay)

Các luật này tồn tại vì sản phẩm phải chạy từ `file://` trên máy học sinh, không cần mạng, không cần cài gì.

1. Bản build cuối là **một file `dist/index.html` duy nhất** (JS, CSS, font, hình, dữ liệu đều nhúng trong file). Dùng `vite-plugin-singlefile`.
2. MUST NOT dùng `<script type="module">` trong output build. MUST NOT dùng `import()` động lúc chạy.
3. MUST NOT dùng `fetch`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon` hay bất kỳ request mạng nào. MUST NOT load tài nguyên cục bộ qua đường dẫn (ảnh, font, json, mp3). Mọi thứ nhúng bằng bundler (data URI / import dạng chuỗi).
4. MUST NOT dùng CDN, Google Fonts, analytics, script/ảnh/font bên ngoài. Sản phẩm dành cho trẻ em: không theo dõi, không gửi dữ liệu đi đâu.
5. MUST NOT dùng Service Worker, PWA, IndexedDB. Lưu trữ chỉ dùng `localStorage` (xem DATA_MODEL.md).
6. MUST NOT dùng Phaser hay game framework. Game dùng **Canvas 2D thuần**.
7. Mọi chuỗi hiển thị cho người dùng MUST nằm trong `src/i18n/en.ts` và `src/i18n/vi.ts`. MUST NOT viết cứng chuỗi trong code UI.
8. MUST NOT gán dữ liệu do người dùng nhập hoặc nhập từ file JSON (nickname, v.v.) bằng `innerHTML`. Dùng `textContent`. (File JSON import là nguồn XSS.)
9. Build output phải có thẻ CSP: `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; connect-src 'none'">`. Nếu một tính năng cần nới CSP thì dừng lại và hỏi.
10. `src/engine/**` là logic thuần: MUST NOT import DOM, `window`, `document`, `localStorage`, `Math.random`, `Date.now`. Thời gian và random được tiêm vào (seeded PRNG, đồng hồ giả lập). Điều này bắt buộc để test và để làm thách đấu bằng seed sau này.
11. Đúng/sai của phím gõ quyết định bằng `event.key` (ký tự). `event.code` chỉ dùng để vẽ/highlight. Chi tiết trong SPEC.md mục Input.
12. Không thêm tính năng ngoài phạm vi milestone hiện tại. Có ý tưởng hay thì ghi vào mục Backlog trong `docs/PLAN.md`, không tự làm.

## Stack

- TypeScript (strict), Vite, `vite-plugin-singlefile`
- UI màn hình thường: DOM + CSS thuần (không React/Vue; giữ nhẹ). Game playfield: Canvas 2D. Bàn phím ảo và HUD: DOM/SVG.
- Test: Vitest (unit), Playwright (smoke test mở `file://`)
- Không thêm dependency runtime nào ngoài danh sách trong ARCHITECTURE.md mà không hỏi.

## Lệnh

```
npm run dev            # dev server (chỉ để phát triển)
npm run build          # ra dist/index.html (một file)
npm run test           # vitest
npm run verify:file    # Playwright mở dist/index.html qua file://, fail nếu có console error hoặc request mạng
npm run validate:words # kiểm tra danh sách từ (xem LEVELS.md)
npm run check:i18n     # en/vi cùng bộ key, không có chuỗi cứng trong src/ngoài i18n
npm run release        # build + zip + README song ngữ
```

Sau MỖI milestone phải chạy: `test`, `build`, `verify:file`, `check:i18n`, `validate:words` và tất cả phải xanh.

## Quy ước

- Mã định danh, tên file, comment code: tiếng Anh. Nội dung hiển thị: qua i18n.
- Hàm nhỏ, thuần, có test. Mọi công thức trong GAME_RULES.md phải có unit test dùng đúng test vector trong tài liệu.
- Không `any`. Không `// @ts-ignore` mà không giải thích.
- Mọi thao tác `localStorage` bọc `try/catch` (chế độ ẩn danh, đầy bộ nhớ, bị chặn) và có đường lui (chạy tạm trong bộ nhớ + banner cảnh báo).
- Hiệu năng: khung hình ≤ 16 ms trên Chromebook tầm thấp, ≤ 8 target cùng lúc, tránh cấp phát đối tượng trong vòng lặp game.
- Nội dung cho trẻ em: không có từ nhạy cảm/xúc phạm trong danh sách từ, không quảng cáo, không liên kết ra ngoài.

## Cách làm việc

- Làm từng milestone theo `docs/PLAN.md`. Tick checklist trong file đó khi xong.
- Khi spec mơ hồ hoặc mâu thuẫn: dừng, nêu câu hỏi cụ thể kèm đề xuất mặc định; sau khi được trả lời, ghi quyết định vào mục "Decisions log" của `docs/PLAN.md`.
- Khi xong milestone: tóm tắt đã làm gì, chạy đủ lệnh kiểm tra, liệt kê điểm chưa chắc chắn.
