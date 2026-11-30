# LEVELS.md — Bàn phím, giáo trình, level, từ vựng

Dữ liệu trong file này được chuyển thành `src/data/keyboards/qwerty-us.ts` và `src/data/curriculum.ts`. **Không viết cứng thông tin bàn phím hay level trong code game/UI**: mọi thứ đọc từ cấu hình để sau này thêm QWERTZ hoặc level mới mà không sửa code.

---

## 1. Bàn phím QWERTY-US (cấu hình)

```ts
type Finger =
  | 'L-pinky' | 'L-ring' | 'L-middle' | 'L-index'
  | 'R-index' | 'R-middle' | 'R-ring' | 'R-pinky'
  | 'thumb';

interface KeyDef {
  code: string;        // event.code vật lý, ví dụ 'KeyF'
  label: string;       // ký tự hiển thị khi không Shift
  shiftLabel?: string; // ký tự khi Shift
  row: 0 | 1 | 2 | 3 | 4; // 0: số, 1: trên, 2: cơ sở, 3: dưới, 4: hàng cách
  widthU: number;      // độ rộng theo đơn vị phím (1 = phím chuẩn)
  finger: Finger;
  hand: 'L' | 'R';
  homeBump?: boolean;  // gờ nổi (F, J)
}

interface KeyboardLayout {
  id: 'qwerty-us';
  rows: KeyDef[][];
  homeKeys: string[];                       // codes của 8 phím cơ sở
  charToKey: Record<string, { code: string; shift: boolean }>; // suy ra từ rows, test đảm bảo đủ
}
```

### Bản đồ ngón tay (QWERTY-US)

| Ngón | Phím |
|---|---|
| Trái – út (L-pinky) | `Q A Z` · `1` · Shift trái |
| Trái – áp út (L-ring) | `W S X` · `2` |
| Trái – giữa (L-middle) | `E D C` · `3` |
| Trái – trỏ (L-index) | `R F V` `T G B` · `4 5` |
| Phải – trỏ (R-index) | `U J M` `Y H N` · `6 7` |
| Phải – giữa (R-middle) | `I K ,` · `8` |
| Phải – áp út (R-ring) | `O L .` · `9` |
| Phải – út (R-pinky) | `P ; /` · `0 - = [ ] ' \` Enter, Shift phải |
| Ngón cái | Phím cách (Space) |

Phím nhận Shift: chữ hoa dùng Shift **tay đối diện**: chữ bên trái (Q W E R T A S D F G Z X C V B) → Shift phải; chữ bên phải (Y U I O P H J K L N M) → Shift trái.

### Bảng màu ngón (gợi ý ban đầu — phải kiểm tra bằng mô phỏng mù màu)

Tám màu phân biệt được cả với mù màu đỏ–lục (dựa trên bảng Okabe–Ito + biến thể độ sáng) và có **mẫu phụ** (chấm/sọc/ô vuông/chéo...). Claude Code chọn giá trị cuối cùng, ghi vào `src/styles/tokens.css`, và thêm test/ghi chú đã kiểm tra bằng bộ mô phỏng CVD (deuteranopia, protanopia, tritanopia). Mỗi cặp ngón **kề nhau** trên cùng một tay phải khác biệt rõ ràng hơn mọi cặp khác.

### Kiểm tra bắt buộc cho layout

- Mọi ký tự dùng trong curriculum (chữ, số, dấu câu, dấu cách) phải có trong `charToKey`.
- Mỗi phím chữ có đúng một ngón; F và J có `homeBump`.
- Có test đảm bảo không có hai phím trùng `code`.

---

## 2. Cấu trúc giáo trình

```
Stage 0  Làm quen: đặt tay (Lesson 0)
Stage 1  Hàng cơ sở (ASDF GH JKL ;)
Stage 2  Hàng trên, hàng dưới, Shift & chữ hoa
Stage 3  Từ ngắn 3–5 chữ
Stage 4  Từ dài, số, dấu câu cơ bản            (M6 — sau MVP)
Stage 5  Cụm từ và câu ngắn                    (M6 — sau MVP)
```

**MVP bắt buộc Stage 0–3.** Stage 4–5 đặc tả sẵn ở đây để dữ liệu/engine không phải sửa, triển khai ở M6.

### Mã định danh unit

- Bài học: `L0`, `L1.1`, `L1.2`, …
- Game level: `G1.1`, `G1.2`, …
- Boss (bão): `B1`, `B2`, `B3`, …
- Bài luyện phím yếu: `W` (tự sinh, không nằm trong lộ trình)

### Quy tắc mở khoá

1. `L0` mở ngay. `L1.1` mở khi `L0` hoàn tất (`lesson0Done`).
2. Bài học `Lx.y` mở khi bài học kề trước **đã qua** (≥ 90%).
3. Game level `Gx.y` mở khi **mọi bài học** trong cột "Yêu cầu bài học" của nó đã qua (xem bảng từng Stage). Game **qua** khi thắng và đủ độ chính xác của level (GAME_RULES mục 7).
4. Boss `Bx` mở khi mọi game level `Gx.*` đã **qua**.
5. Bài học đầu của Stage `x+1` mở khi boss `Bx` **đã qua**.
6. Bài/level đã qua có thể chơi lại bất cứ lúc nào (cải thiện sao/kỷ lục).
7. Lý do khoá hiển thị cho người chơi (i18n) nêu rõ điều kiện cần.

**Gợi ý tương lai (Backlog):** bài kiểm tra xếp lớp "Tôi đã biết gõ rồi" để bỏ qua Stage.

---

## 3. Mẫu bài học (Lesson) — cách mô tả

Mỗi bài có: `id`, tên (i18n), phím mới (`newKeys`), phím đã học (`knownKeys` = mọi phím từ các bài trước), mô tả hướng dẫn tay (i18n), 3 drill:
- **A** (`kind A`, 24 ký tự): chỉ phím mới
- **B** (`kind B`, 30 ký tự): phím mới + đã học
- **C** (`kind C`, 32 ký tự): từ thật khi đủ ≥ 6 từ; nếu không, quay về kind B

Qua bài: tổng accuracy ≥ 0.90 (xem GAME_RULES.md mục 7 và 15). Thời lượng mục tiêu mỗi bài ≈ 1.5–3 phút.

Hiển thị bàn phím theo Stage: xem SPEC.md mục 6.

---

## 4. Stage 0 — Làm quen

| ID | Nội dung |
|---|---|
| `L0` | **Đặt tay.** Bước 1: tư thế ngồi và cổ tay (hình minh hoạ SVG). Bước 2: tìm gờ nổi trên F và J (người chơi gõ F, J). Bước 3: đặt 8 ngón lên `A S D F` / `J K L ;` (gõ lần lượt để hoàn thành). Bước 4: ngón cái trên phím cách (gõ Space). Mỗi bước có hình bàn tay SVG và lời hướng dẫn song ngữ. Không có điểm accuracy, chỉ cần hoàn thành. |

---

## 5. Stage 1 — Hàng cơ sở

| ID | Tên (EN / VI) | Phím mới | Ghi chú tay |
|---|---|---|---|
| `L1.1` | Index fingers / Ngón trỏ | `f j` | Trỏ trái-phải nằm trên F, J, nhớ gờ nổi |
| `L1.2` | Middle fingers / Ngón giữa | `d k` | Giữ các ngón khác ở vị trí cơ sở |
| `L1.3` | Ring fingers / Ngón áp út | `s l` | |
| `L1.4` | Pinkies / Ngón út | `a ;` | Dấu `;` bằng ngón út phải |
| `L1.5` | Reach to G and H / Với tới G và H | `g h` | Ngón trỏ duỗi ngang, rồi về lại F/J |
| `L1.6` | Home row review / Ôn hàng cơ sở | (không có phím mới) | Tập hợp cả hàng cơ sở |
| `L1.7` | Home row words / Từ hàng cơ sở | (từ thật) | Chuyển sang từ thật để tạo động lực |

Bộ từ cho `L1.7`, `G1.3`, `B1` (chỉ dùng chữ `a s d f g h j k l`):
`ad all add ads ash ask dad dash fad fall flag flask gal gas glad had hag half hall has lad lag lads salad sad sag shall slash jag jags hall halls flash glass slag gasha`
→ **Loại bỏ** mọi từ nghi vấn khi duyệt (ví dụ `hag`, `gasha`, `slag` có thể bỏ). Danh sách cuối cùng do người duyệt xác nhận; script `validate:words` kiểm tra tự động (mục 11).

### Game level Stage 1

Bảng dưới là giá trị **lúc bắt đầu màn**. Chủ sản phẩm yêu cầu (2026-11-30): game sau có nhiều chữ hơn và rơi dày hơn game trước; số giọt mỗi màn **gấp đôi** bản đầu (80, 120, 60 từ); càng về cuối màn càng khó (cột "Ramp cuối màn"), và khi đi được **75% màn thì tốc độ rơi, nhịp giọt và số giọt cùng lúc đều ×2** (GAME_RULES mục 10); điều kiện qua là 90%, 80%, 70% độ chính xác; gõ đúng làm nước rút (`waterPerPop`); game 3 là **game lửa**. Giá trị khởi đầu được hạ nhẹ so với bản đầu để sau khi nhân đôi vẫn vừa sức người thạo phím. Giá trị cụ thể ở `src/data/curriculum.ts`, được kiểm bằng `tests/data/rain-levels.test.ts` và bot mô phỏng.

| ID | Theme | Yêu cầu bài học | Target | Charset/Từ | fallSpeed (px/s) | spawnEveryMs | maxActive | quota | Qua khi chính xác ≥ | waterPerMiss | waterPerPop | Ramp cuối màn (fall × / gap × / maxActive) | caseSens |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `G1.1` | mưa | L1.1–L1.2 | 1 ký tự | `f j d k` | 50 | 2400 | 3 | 80 | 90% | 10 | 2 | 1,05 / 0,9 / 3 | không |
| `G1.2` | mưa | L1.1–L1.6 | 1 ký tự | `a s d f g h j k l ;` | 55 | 2000 | 3 | 120 | 80% | 10 | 2 | 1,05 / 0,85 / 4 | không |
| `G1.3` | **lửa** | L1.7 | từ 2–5 chữ | từ hàng cơ sở | 40 | 4200 | 3 | 60 | 70% | 8 | 5 | 1,05 / 0,9 / 3 | không |
| `B1` (bão) | **bão** | G1.1–G1.3 đã qua | 70% phím lẻ, 30% từ | 10 phím + 27 từ hàng cơ sở | 52 | 2300 | 3 | 100 | 85% | 10 (từ 12) | 3 | 1,05 / 0,9 / 4 | không |

Số chữ của cả màn: G1.1 = 80, G1.2 = 120, G1.3 ≈ 224 (60 từ, trung bình 3,7 chữ). Chữ mỗi giây trong đợt tăng tốc (tốc độ đầu): khoảng 0,9, 1,2 và 2,0. Mỗi màn chơi khoảng 2 phút 15 giây, 2 phút 45 giây và 3 phút (người thạo phím). Game lửa có `waterPerMiss` nhỏ và `waterPerPop` lớn (một quả lọt +8, một từ gõ xong −5) vì từ dài khó theo kịp trong đợt tăng tốc.
Trong đợt tăng tốc `maxActive` nhân đôi nhưng không quá 8 (số làn) và không quá số ký tự đầu khác nhau của bộ chữ (G1.1 chỉ có 4). Một level có thể trộn phím lẻ và từ bằng `wordShare` (tỉ lệ giọt là từ).

**Bão B1 (đã làm):** bài kiểm tra cuối Stage 1, theme `storm` (giông bão: bầu trời tối, thỉnh thoảng có chớp). Mở khi cả 3 game đã qua. Trộn 10 phím hàng cơ sở với 27 từ hàng cơ sở, **70% phím lẻ / 30% từ**. Khác với game: tốc độ **không thích ứng** (cố định 1,0; Assist 0,85) để mọi người làm cùng một bài kiểm tra; cần chính xác **≥ 85%** để qua; một quả từ lọt làm nước dâng 12 thay vì 10. Có cả đợt tăng tốc ×2 ở 75%. 100 giọt (≈ 180 chữ, ít chữ hơn G1.3 vì 70% giọt chỉ là một phím) và khoảng 3 phút 15 giây với người thạo phím. Với bot mô phỏng: người thạo phím (24 từ/phút) qua 6/6 nhưng nước lên tới khoảng 44%, người chính xác gõ chậm (18 từ/phút) qua 5/6, người cực nhanh qua 6/6, người mới tập ngập 6/6.

---

## 6. Stage 2 — Hàng trên, hàng dưới, Shift

Thứ tự bài học (mỗi cặp phím nhóm theo ngón):

| ID | Phím mới | Ghi chú |
|---|---|---|
| `L2.1` | `e i` | Ngón giữa vươn lên, về lại D/K |
| `L2.2` | `r u` | Trỏ vươn lên |
| `L2.3` | `t y` | Trỏ vươn chéo (khó) |
| `L2.4` | `w o` | Áp út |
| `L2.5` | `q p` | Út |
| `L2.6` | ôn hàng trên | không có phím mới |
| `L2.7` | `v m` | Trỏ xuống hàng dưới |
| `L2.8` | `b n` | Trỏ vươn chéo xuống |
| `L2.9` | `c x` | Giữa và áp út xuống |
| `L2.10` | `z , .` | Út trái và dấu phẩy, chấm |
| `L2.11` | ôn hàng dưới | không có phím mới |
| `L2.12` | Shift và chữ hoa | Shift **tay đối diện**; chữ hoa chỉ trên các chữ đã học; `caseSensitive` bật từ bài này |
| `L2.13` | ôn toàn bộ chữ cái | 26 chữ + `, .` + Shift |

### Game level Stage 2

| ID | Yêu cầu bài học | Target | Charset | fallSpeed | spawnEveryMs | maxActive | quota | waterPerMiss | caseSens |
|---|---|---|---|---|---|---|---|---|---|
| `G2.1` | L2.1–L2.6 | 1 ký tự | hàng cơ sở + hàng trên | 70 | 2200 | 4 | 35 | 10 | không |
| `G2.2` | L2.7–L2.11 | 1 ký tự | hàng cơ sở + hàng dưới `, .` | 70 | 2200 | 4 | 35 | 10 | không |
| `G2.3` | L2.1–L2.13 | 1 ký tự | 26 chữ thường | 75 | 2100 | 4 | 40 | 10 | không |
| `G2.4` | L2.12–L2.13 | 1 ký tự | 26 chữ, **30% chữ hoa** | 70 | 2400 | 4 | 35 | 10 | **có** |
| `B2` (bão) | `G2.*` ≥ 1★ | 1 ký tự | 26 chữ + 30% chữ hoa + `, .` | 85 | 1800 | 5 | 45 | 10 | **có** |

---

## 7. Stage 3 — Từ ngắn

Giai đoạn đầu tiên dùng **từ thật**. Chữ viết thường, trừ phần ghi chú.

| ID | Nội dung | Ghi chú |
|---|---|---|
| `L3.1` | Từ 3 chữ cái | Từ phổ biến cho trẻ |
| `L3.2` | Từ 4 chữ cái | |
| `L3.3` | Từ 3–5 chữ cái trộn + nhịp **dấu cách** | Nhấn mạnh ngón cái nhẹ nhàng, nhịp đều |
| `L3.4` | Ôn theo **phím yếu** (tự sinh) | Dùng thuật toán phím yếu; nếu chưa có dữ liệu thì dùng từ ngẫu nhiên |

### Game level Stage 3

| ID | Yêu cầu bài học | Target | Từ | fallSpeed | spawnEveryMs | maxActive | quota | waterPerMiss | caseSens |
|---|---|---|---|---|---|---|---|---|---|
| `G3.1` | L3.1 | từ 3 chữ | `WORDS_3` | 60 | 3500 | 3 | 25 | 14 | không |
| `G3.2` | L3.2 | từ 4 chữ | `WORDS_4` | 62 | 3400 | 3 | 25 | 14 | không |
| `G3.3` | L3.3 | từ 3–5 chữ | `WORDS_3 ∪ WORDS_4 ∪ WORDS_5` | 68 | 3000 | 4 | 30 | 14 | không |
| `G3.4` | L3.3 | từ 3–5 chữ, **một số viết hoa chữ đầu** | `WORDS_NAMES` (tên riêng/ngày/tháng) + từ | 65 | 3000 | 4 | 25 | 14 | **có** |
| `B3` (bão) | `G3.*` ≥ 1★ | từ 3–6 chữ | tất cả | 80 | 2300 | 5 | 40 | 14 | **có** |

### Bộ từ mẫu Stage 3 (chỉ để định hướng — Claude Code bổ sung đủ số lượng theo quy tắc mục 11)

- `WORDS_3` (cần ≥ 80 từ): `cat dog sun run sit fun red big map pen cup hat bag box fox pig sky toy bus car sea egg ice ant bee`
- `WORDS_4` (cần ≥ 80 từ): `rain tree book fish bird cake star moon jump play home door ball frog milk rock sand wind rose blue`
- `WORDS_5` (cần ≥ 60 từ): `water house apple green happy music plant river smile train cloud tiger`
- `WORDS_NAMES` (≥ 40): tên ngày trong tuần, tháng, vài tên riêng trung tính (`Monday`, `June`, `Anna`, `Leo`...).

---

## 8. Stage 4 — Từ dài, số, dấu câu (M6, sau MVP)

| ID | Nội dung |
|---|---|
| `L4.1` | Từ 5–7 chữ |
| `L4.2` | Hàng số `1 2 3 4 5` (tay trái) rồi `6 7 8 9 0` (tay phải) |
| `L4.3` | Số trong từ/đơn giản (`a1`, `grade 5`) |
| `L4.4` | Dấu câu cơ bản `. , ? ! '` (kèm Shift cho `?` `!`) |
| `L4.5` | Từ có dấu nháy (`don't`, `it's`) |
| Game | `G4.1` từ 5–7 chữ · `G4.2` số · `G4.3` dấu câu · `B4` bão tổng hợp (fallSpeed 85–95, spawn 2200–2400, `caseSens: có`) |

---

## 9. Stage 5 — Cụm từ và câu ngắn (M6, sau MVP)

| ID | Nội dung |
|---|---|
| `L5.1` | Cụm 2 từ |
| `L5.2` | Câu ngắn ≤ 6 từ, chữ hoa đầu câu và dấu chấm |
| `L5.3` | Câu 6–10 từ có dấu câu |
| Game | `G5.1` cụm 2 từ · `G5.2` câu ngắn · `G5.3` câu có dấu câu · `B5` bão (giọt là cả câu, dạng "viên thuốc" dài, tốc độ chậm hơn nhưng dài) |

Với cụm/câu: giọt rộng theo độ dài (mục 1 GAME_RULES.md), `fallSpeed` thấp (40–55), `spawnEveryMs` cao (5000–7000), `waterPerMiss` 16–20, `maxActive` 2–3.

---

## 10. Hiển thị bàn phím theo Stage (nhắc lại cho nhà phát triển)

| Stage | Chế độ hiển thị mặc định (`hintMode`) |
|---|---|
| 0–1 | `full` |
| 2 | `color` |
| 3 | `next` |
| 4 | `hidden` (gợi ý sau 4 giây kẹt) |
| 5 | `hidden` (có "nhìn trộm") |

Cài đặt người chơi "Luôn hiện/Luôn ẩn" ghi đè (xem SPEC.md mục 6).

---

## 11. Quy tắc nội dung từ vựng

Danh sách từ nằm ở `src/data/words/*.ts` (mỗi file xuất `readonly string[]`). Script `npm run validate:words` **phải** kiểm tra:

1. Toàn bộ từ ở dạng **chữ thường ASCII** (trừ `WORDS_NAMES`, chữ đầu hoa).
2. Không trùng lặp trong cùng danh sách.
3. Độ dài đúng như nhóm (3, 4, 5…).
4. Mọi ký tự đều có trong `qwerty-us.charToKey`.
5. Số lượng tối thiểu mỗi nhóm (3-chữ ≥ 80, 4-chữ ≥ 80, 5-chữ ≥ 60, names ≥ 40, từ hàng cơ sở ≥ 20 sau khi loại).
6. **Bộ lọc nội dung:** không chứa từ có trong danh sách chặn (`src/data/words/blocklist.ts`: từ chửi thề, tục tĩu, ma tuý, bạo lực, nhạy cảm... và các từ dễ bị hiểu sai). Claude Code **tự lập blocklist bao quát** và mọi danh sách từ phải **được chủ sản phẩm duyệt tay** trước khi phát hành (ghi vào PLAN.md M3 như một cổng kiểm duyệt).
7. Từ dành cho trẻ 10–12 tuổi: phổ thông, tích cực/trung tính, không từ hiếm.
8. Với các nhóm giới hạn phím (hàng cơ sở): từ chỉ gồm các chữ cho phép.

Từ trong Stage 1–2 chỉ dùng cho `L1.7`/`G1.3`/`B1` (xem mục 5). Stage 2 không dùng từ.

---

## 12. Bảng tổng hợp số lượng (để ước lượng)

| Stage | Bài học | Game | Boss | Thời lượng ước tính (tổng) |
|---|---|---|---|---|
| 0 | 1 (L0) | 0 | 0 | ~4 phút |
| 1 | 7 | 3 | 1 | ~25–35 phút |
| 2 | 13 | 4 | 1 | ~45–60 phút |
| 3 | 4 | 4 | 1 | ~25–35 phút |
| **MVP** | 25 | 11 | 3 | ~1.5–2 giờ chơi để hoàn thành MVP (chưa kể lặp lại) |
| 4 | 5 | 3 | 1 | M6 |
| 5 | 3 | 3 | 1 | M6 |
