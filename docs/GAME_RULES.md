# GAME_RULES.md — Luật chơi, công thức, hằng số

Tất cả hằng số nằm trong `src/data/constants.ts` (một nơi duy nhất). Mọi công thức dưới đây phải có unit test dùng **đúng test vector** nêu ở mục 13. Engine là logic thuần (xem ARCHITECTURE.md).

---

## 1. Hệ toạ độ và sân chơi (game Giọt Nước)

- Toạ độ logic **1280 × 720**. Vùng sân chơi (playfield): `y ∈ [0, 400]`; bàn phím ảo ở dưới.
- `GROUND_Y = 400` (mặt đất của ngôi nhà). `HOUSE_HEIGHT = 190` (mái nhà ở `y ≈ 210`).
- `WATER_MAX_PX = 200`. Mặt nước: `surfaceY = GROUND_Y − (water / 100) × WATER_MAX_PX`.
- **Ba giao diện (theme):** `rain` (giọt mưa, nước dâng), `fire` (quả cầu lửa, lửa dâng quanh nhà) và `storm` (giông bão, dùng cho boss: như mưa nhưng bầu trời tối và có chớp). Luật y hệt nhau; trong engine mức nguy hiểm vẫn gọi là `water`, theme chỉ đổi hình, màu, chữ. Game số 3 của Stage 1 là `fire`, bão B1 là `storm`.
- Target spawn ở `y = −40`. Bán kính giọt `R = 36` (giọt chứa từ dài thì giãn thành "viên thuốc" ngang theo độ dài chữ, chiều rộng `= max(72, 28 × len + 28)`).
- Target **chạm nước** khi `y + R ≥ surfaceY`.
- Làn (lane): chia chiều rộng thành 8 làn × 160 px; spawn chọn ngẫu nhiên (seeded) một làn không có target nào đang ở `y < 120`; nếu mọi làn đều bận thì hoãn spawn 300 ms.

## 2. Vòng đời màn chơi

1. **Pre-level** (không tính giờ) → **Countdown 3-2-1** → **Playing**.
2. Target đầu tiên spawn tại `t = 800 ms` sau "Go".
3. Màn **thắng** khi đã spawn đủ `quota` target và mọi target đều đã được giải quyết (gõ vỡ hoặc rơi chạm nước) mà `water < 100`.
4. Màn **ngập (flooded)** khi `water ≥ 100` tại bất kỳ thời điểm nào → kết thúc ngay.
5. **Pause** (Esc/blur): dừng toàn bộ bộ đếm, bỏ qua input. Tiếp tục → countdown 3 giây.
6. `activeMs` = thời gian ở trạng thái Playing (không tính pre-level, countdown, pause).

## 3. Target và quy tắc khớp phím (matcher)

- Target có `text` (1 ký tự ở Stage 1–2; từ/cụm ở Stage 3+), `typedCount`, `locked`.
- **Không bao giờ** có hai target đang hoạt động cùng **ký tự đầu**. Spawner loại các ứng viên trùng ký tự đầu với target đang hoạt động. Nếu bộ ký tự/từ quá nhỏ, `maxActive` hiệu dụng = số ký tự đầu khác nhau khả dụng.
- Khi nhận `char` (`key`):
  1. Có target đang **locked** → ký tự kỳ vọng = `text[typedCount]`.
     - Đúng → `typedCount++`; nếu `typedCount == len` → **pop** (hoàn thành).
     - Sai → xử lý **gõ sai** (mục 4). Target vẫn locked.
  2. Không có target locked:
     - Tìm các target có `text[0] == key` (so sánh theo quy tắc hoa/thường mục 3.1). Có → chọn target **thấp nhất** (gần mặt nước nhất), `typedCount = 1`; nếu `len == 1` → pop ngay; ngược lại `locked = true`.
     - Không có → **gõ sai**, ký tự kỳ vọng = `text[0]` của target thấp nhất.
     - Không có target nào đang hoạt động → **bỏ qua** (không phạt, không tính).
- Khi target locked **chạm nước** → mất lock (target biến mất, tính là miss).
- Không có thao tác xoá (Backspace vô tác dụng).

### 3.1 Hoa/thường

- Level có cờ `caseSensitive`. Nếu `false`: chỉ ký tự đúng chữ thường mới khớp; ký tự chữ hoa gõ ra (vd. do Caps Lock) tính **sai**. (Cảnh báo Caps Lock: xem SPEC.md mục 9.)
- Nếu `true`: khớp tuyệt đối theo ký tự.
- Dấu cách là ký tự (`' '`) trong cụm từ.

## 4. Sự kiện và hệ quả

| Sự kiện | Điểm | Combo | Nước | Thống kê phím |
|---|---|---|---|---|
| Gõ đúng 1 ký tự | `+10 × mult(combo)` (mục 5) | `combo++` | — | xem mục 8 |
| Pop một từ | cộng thêm `5 × len × mult(combo)` | — | `water = max(0, water − waterPerPop)` | — |
| Pop 1 ký tự | — | — | `water = max(0, water − waterPerPop)` | — |
| Gõ sai | `score = max(0, score − 5)` | `combo = 0` | — | lỗi ghi cho ký tự kỳ vọng |
| Target chạm nước (miss) | — | `combo = 0` | `water += waterPerMiss` (theo level) | 1 lỗi cho ký tự kế tiếp chưa gõ |

`waterPerMiss` mặc định: **10** cho target 1 ký tự, **14** cho target là từ/cụm (khai báo theo level trong LEVELS.md).

**Nước rút khi gõ đúng (chủ sản phẩm yêu cầu 2026-11-30):** mỗi target gõ xong đẩy mực nước xuống `waterPerPop` (theo level: 2, 2, 3). Con số này đủ lớn để thấy mực nước tụt trên màn hình (2% = 4 px), nhưng luôn nhỏ hơn `waterPerMiss`: một giọt lọt bằng 3 đến 5 giọt gõ đúng. Hình vẽ mực nước đi theo mức thật với độ trễ ngắn (khoảng 0,14 s) nên nước dâng và rút êm, không nhảy.

`water` luôn clamp vào `[0, 100]`. `maxWater` = mực nước cao nhất trong phiên.

## 5. Điểm và combo

```
mult(c) = 1    nếu c < 10
        = 1.5  nếu 10 ≤ c < 25
        = 2    nếu 25 ≤ c < 50
        = 3    nếu c ≥ 50
```

- Điểm ký tự dùng `mult` tại thời điểm **trước** khi tăng combo.
- Làm tròn: `round()` (làm tròn nửa lên) sau mỗi lần cộng.
- `maxCombo` = combo lớn nhất trong phiên.

### Điểm cuối màn (chỉ khi thắng)

```
base       = tổng điểm trong màn
accBonus   = round(base × max(0, accuracy − 0.85) × 2)
waterBonus = round((100 − waterEnd) × 2)         // waterEnd = mực nước lúc kết thúc
final      = base + accBonus + waterBonus
```

Khi ngập: `final = base` (không có bonus). Chỉ phiên **thắng** mới vào `records.top`; mọi phiên (kể cả ngập) vào `sessions`.

### Điểm tốc độ (chủ sản phẩm yêu cầu 2026-11-30)

Qua 3 game phải là việc của người **thạo phím**, không phải người **gõ nhanh hay nhìn nhanh**. Tốc độ chỉ được thưởng ở **5% điểm cao nhất (95 đến 100% điểm tối đa)**.

```
speedFactor(ms, len) = clamp01((slow(len) − ms) / (slow(len) − fast(len)))
fast(len) = 700 + 220 × (len − 1)      // ms từ lúc giọt xuất hiện đến lúc gõ xong
slow(len) = 1300 + 500 × (len − 1)
speedBonus = Σ_mỗi giọt gõ xong ( speedPerChar × len × speedFactor )     // chỉ khi thắng
maxScore   = điểm lý tưởng (combo không đứt, nước về 0, chính xác 100%) + speedPerChar × tổng số chữ
scorePct   = floor(100 × final / maxScore)
```

`speedPerChar` được chọn để **speedBonus tối đa = 5% maxScore** (`speedPerChar = core × 0,05/0,95 / tổng chữ`, `core` = điểm lý tưởng chưa có điểm tốc độ). Hệ quả: người gõ **hoàn toàn chính xác nhưng không vội** đạt đúng khoảng **95%**; muốn 95 đến 100% phải phản ứng và gõ nhanh. Mốc "nhanh" là gõ xong một giọt 1 ký tự trong 0,7 s kể từ lúc nó hiện ra (với từ dài thì mỗi chữ thêm 0,22 s). Điểm này không ảnh hưởng điều kiện qua màn và sao. Màn tổng kết hiện `scorePct` và khen "Ngón tay tia chớp" khi đạt từ 95% trở lên. Kiểm bằng bot mô phỏng (`tests/engine/balance.test.ts`).

### Điểm bài học (Lesson)

`lessonScore = 5 × cleanChars` (ký tự gõ đúng ngay lần đầu). Không có combo.

## 6. Độ chính xác và WPM

- Mỗi **ký tự yêu cầu** (một vị trí cần gõ) là **clean** (gõ đúng ngay, chưa có lần sai nào ở vị trí đó) hoặc **dirty** (đã gõ sai ≥1 lần trước khi đúng, hoặc bị bỏ lỡ do target chạm nước).
- `accuracy = clean / (clean + dirty)` (nếu mẫu = 0 thì `accuracy = 1` và đừng cấp badge dựa vào đó).
- Game: ký tự kế tiếp chưa gõ của target bị miss tính 1 **dirty**; các ký tự còn lại của target đó **không** tính.
- `WPM = (số keystroke đúng / 5) / (activeMs / 60000)`. Trong **Lesson/drill**, `activeMs` tính từ phím đầu tiên đến phím cuối.
- **Quan trọng:** WPM trong **game** bị thời gian chờ spawn làm thấp đi, nên **chỉ dùng WPM từ Lesson và bài luyện phím yếu** cho `records.bestWpm` và badge tốc độ. WPM của game vẫn lưu trong `SessionSummary` để hiển thị tham khảo.

## 7. Sao (stars)

### Game level (khi thắng)

- **Điều kiện qua (chủ sản phẩm yêu cầu 2026-11-30):** thắng (water < 100 và đủ quota) **và** độ chính xác ≥ `passAccuracyPct` của level: **90% (G1.1), 80% (G1.2), 70% (G1.3)**. Thắng mà thấp hơn ngưỡng là `failed` ("Suýt rồi!"), 0 sao, không tính là qua, không vào kỷ lục. Game khó hơn thì ngưỡng thấp hơn, vì phải xử lý nhiều chữ hơn.
- ★ đã qua (điều kiện trên)
- ★★ nếu thêm `accuracy ≥ 0.90`
- ★★★ nếu thêm `accuracy ≥ 0.95` và `maxWater ≤ 30`

**Boss (bão):** cùng cơ chế, với `passAccuracyPct = 85` (khai báo khi làm M3). Thông điệp khi `failed`: "Suýt rồi! Chính xác thêm chút nữa nhé." Sao tính như trên khi qua.

### Lesson

- `bestStars = 0` nếu `accuracy < 0.90` (chưa qua)
- ★ nếu `0.90 ≤ acc < 0.95` · ★★ nếu `0.95 ≤ acc < 0.98` · ★★★ nếu `acc ≥ 0.98`
- Accuracy bài học = tổng clean/(clean+dirty) trên cả 3 drill.

## 8. Thống kê phím (cập nhật mỗi ký tự yêu cầu)

- Mỗi ký tự yêu cầu khi được giải quyết: `n += 1`; nếu dirty → `err += 1`.
- Thời gian phản ứng (`ms`, `msN`): trong **Lesson/drill**, thời gian từ lúc ký tự trở thành "kế tiếp" (sau phím đúng trước đó, hoặc từ lúc drill bắt đầu hiển thị) đến lúc gõ đúng lần đầu; chỉ ghi nếu clean và `< 5000 ms`. Trong **game**, chỉ ghi cho ký tự thứ 2 trở đi của một từ (khoảng cách giữa hai phím đúng liên tiếp); không ghi cho target 1 ký tự.
- Gộp vào `profile.keyStats` khi kết thúc phiên (DATA_MODEL.md mục 4).

## 9. Phím yếu (weak keys)

Chỉ xét ký tự thuộc các phím **đã mở khoá** và có `n ≥ 10`.

```
avgErr    = Σerr / Σn  (trên các ký tự xét)
errRate_c = err_c / n_c
threshold = max(0.10, 1.5 × avgErr)
slowRatio_c = (ms_c/msN_c) / (Σms/Σms_n)   (chỉ khi msN_c ≥ 10)
weakScore_c = errRate_c × 100 + max(0, slowRatio_c − 1) × 20
isWeak_c  = errRate_c ≥ threshold  OR  slowRatio_c ≥ 1.6
```

- Danh sách phím yếu = các `isWeak` sắp theo `weakScore` giảm dần, lấy tối đa 5.
- **Màu heatmap theo errRate:** `<3%` xanh dịu · `3–8%` xanh nhạt/vàng nhạt · `8–15%` vàng · `>15%` cam. **Không dùng đỏ tươi** (không tạo cảm giác bị trách).
- **Bài luyện phím yếu (unit `W`):** 2 drill kiểu B, 30 ký tự, `focusKeys = ` 5 phím yếu hàng đầu, `knownKeys = ` mọi phím đã mở khoá; kết thúc cộng `totals.weakPracticeDone`.

## 10. Độ khó thích ứng (adaptive speed)

- `speedMul` (ký hiệu `s`) bắt đầu = `1.0` (Assist: `0.8`).
- Giới hạn: bình thường `[0.7, 1.3]`; Assist `[0.5, 1.0]`.
- **Cửa sổ 10 giây** thời gian Playing. Cuối mỗi cửa sổ, tính trong cửa sổ đó: `correct` (keystroke đúng), `wrong` (keystroke sai), `misses`.
  - Nếu `misses ≥ 2` **hoặc** (`correct + wrong ≥ 5` và `correct/(correct+wrong) < 0.85`) → `s = max(sMin, s − 0.08)`
  - Ngược lại nếu `misses == 0` **và** `correct ≥ 4` **và** `correct/(correct+wrong) ≥ 0.95` → `s = min(sMax, s + 0.05)`
  - Còn lại giữ nguyên.
- Tác dụng: `fallSpeed_eff = level.fallSpeed × s`; `spawnEveryMs_eff = level.spawnEveryMs / s`.
- **Độ khó tăng dần trong màn (ramp, chủ sản phẩm yêu cầu 2026-11-30):** gọi `p = số giọt đã sinh / quota` (0 đến 1). Mỗi level khai báo `ramp = { fallMul, spawnMul, maxActiveEnd }` và các đại lượng đi theo đường thẳng từ giá trị đầu đến cuối màn: tốc độ rơi `fallSpeed × (1 + (fallMul − 1) × p)`, khoảng cách giữa hai giọt `spawnEveryMs × (1 + (spawnMul − 1) × p)`, số giọt cùng lúc `round(maxActive + (maxActiveEnd − maxActive) × p)` (không quá số ký tự đầu khác nhau). Tất cả còn nhân thêm với tốc độ thích ứng `s`. Càng về cuối giọt càng dày và nhanh.
- **Đợt tăng tốc cuối màn (surge, chủ sản phẩm yêu cầu 2026-11-30):** khi `p ≥ 0,75` (đã sinh 75% số giọt; "70 đến 80%" của yêu cầu, chọn giữa) thì **tốc độ rơi ×2, nhịp sinh giọt ×2 (khoảng cách ÷ 2) và số giọt cùng lúc ×2** (không quá 8 và không quá số ký tự đầu khác nhau). Nhân thêm lên trên ramp và tốc độ thích ứng. Khai báo ở level: `surge = { at: 0,75; mul: 2 }`. Engine phát sự kiện `surge` đúng một lần, màn hình hiện "Nhanh lên!" khoảng 1,8 giây, và màn giới thiệu báo trước. Không phải điểm số mà là **tiến độ trong màn** quyết định, vì "qua bài" tính theo độ chính xác chứ không theo điểm.
- **Boss:** không thích ứng. `s` cố định `1.0` (Assist: `0.85`) để bài kiểm tra công bằng.
- Lưu `speedMulEnd` vào session.
- Khi **Assist** bật, ghi `assist: true` vào session; Assist **không** giới hạn sao (không phạt), nhưng badge `storm_survivor` yêu cầu `assist == false`.

## 11. Sinh target (spawner)

```
nextInterval = spawnEveryMs_eff × (0.85 + 0.30 × rng())
```

Khi bộ đếm spawn ≥ `nextInterval` **và** `spawned < quota` **và** `active < maxActiveEff` → spawn một target:
1. Chọn ứng viên từ pool của level (`charset` hoặc `wordlist`) theo trọng số (mục dưới), loại: trùng ký tự đầu với target đang hoạt động; trùng với 3 target spawn gần nhất.
2. Chọn làn (mục 1). Gán `x` = tâm làn ± jitter ≤ 30 px.
3. `vy = fallSpeed_eff` (px/s), như nhau cho mọi target trong cùng thời điểm.

**Trọng số:** mặc định 1. Nếu có dữ liệu phím yếu (truyền vào cấu hình level từ ngoài, engine không tự đọc storage): ứng viên chứa phím yếu có trọng số `×2.5`. Đảm bảo vẫn tất định với cùng `seed + weakKeys`.

**Seed:** mỗi lượt chơi có `seed` (số nguyên 32-bit) do `app` sinh (từ `Date.now()` ở tầng app). Lưu `seed` trong bộ nhớ phiên để tái hiện lỗi; chuẩn bị cho thách đấu link-seed sau này.

PRNG: `mulberry32(seed)`.

## 12. Streak, freeze, mục tiêu hằng ngày

- **Mục tiêu:** `activity[today].ms ≥ dailyGoalMin × 60000` (cộng dồn `activeMs` của mọi phiên Lesson/Game/Weak trong ngày địa phương). Phiên bị thoát giữa chừng (`quit`) vẫn cộng thời gian chủ động.
- Tính "hôm nay" bằng giờ địa phương máy: `today = YYYY-MM-DD`. Hàm engine nhận `today` làm tham số.
- **Khi mục tiêu đạt lần đầu trong ngày** (`goalMet` chuyển false→true):
  1. Nạp freeze (mục dưới) nếu sang tuần mới.
  2. `gap = daysBetween(lastGoalDate, today)`.
  3. `lastGoalDate == null` → `current = 1`.
  4. `gap == 0` → không đổi.
  5. `gap == 1` → `current += 1`.
  6. `gap == 2` và `freezes ≥ 1` → `freezes −= 1`, ghi `frozenDates.push(ngày bị bỏ lỡ)`, `current += 1`.
  7. Ngược lại (`gap ≥ 2` không có freeze, hoặc `gap ≥ 3`) → `current = 1`.
  8. `best = max(best, current)`, `lastGoalDate = today`.
- **Nạp freeze:** `weekKey(today)` là khoá tuần ISO (thứ Hai là ngày đầu tuần). Nếu `freezeWeek != weekKey(today)` → `freezes = min(1, freezes + 1)`, `freezeWeek = weekKey(today)`. Hồ sơ mới: `freezes = 1`, `freezeWeek = weekKey(ngày tạo)`.
- **Hiển thị streak (không đổi state):** `effectiveStreak(state, today)`:
  - `lastGoalDate == null` → 0.
  - `today < lastGoalDate` (đồng hồ bị chỉnh lùi) → coi `gap = 0`.
  - `gap ≤ 1` → `current`; `gap == 2` và `freezes ≥ 1` → `current` (sẽ được cứu khi đạt mục tiêu hôm nay); còn lại → 0.
  - "Chuỗi đang có nguy cơ": `gap == 1` và hôm nay chưa đạt mục tiêu.
- Thông điệp khi mất chuỗi: động viên, nêu kỷ lục `best`, không dùng ngôn từ tiêu cực.

## 13. Test vector bắt buộc (unit test)

**T1 — combo & điểm:** 12 ký tự đúng liên tiếp từ combo 0: điểm = 10×10 + 15 + 15 = **130**, combo cuối = 12.

**T2 — gõ sai:** score 12, combo 7, gõ sai → score **7**, combo **0**. Score 3, gõ sai → score **0**.

**T3 — mult:** `mult(9)=1, mult(10)=1.5, mult(24)=1.5, mult(25)=2, mult(49)=2, mult(50)=3`.

**T4 — bonus cuối màn:** base 1000, accuracy 0.95, waterEnd 10 → accBonus **200**, waterBonus **180**, final **1380**. Accuracy 0.85 → accBonus 0. Accuracy 1.0 → accBonus 300 (với base 1000).

**T5 — sao game:** (thắng, acc 0.96, maxWater 25) → 3★; (thắng, acc 0.96, maxWater 31) → 2★; (thắng, acc 0.89) → 1★; (ngập) → 0★. Level có ngưỡng 85 (bão): thắng acc 0.84 → `failed`, 0.85 → qua. Ngưỡng 90/80/70: 89/90, 79/80, 69/70 phần trăm là `failed`/qua. (Test dùng 96/4, 89/11… ký tự clean/dirty để tránh sai số số thực.)

**T6 — accuracy:** 80 clean, 20 dirty → **0.80**. 0 mẫu → 1 (cờ "không đủ mẫu").

**T7 — phím yếu:** keyStats `f{n:100,err:2}, j{n:50,err:12}, d{n:10,err:1}` → `avgErr = 15/160 = 0.09375`, `threshold = max(0.10, 0.140625) = 0.140625`; chỉ `j` weak (errRate 0.24). `d` (0.10) không weak.

**T8 — thích ứng:** `s=1.0`; cửa sổ A: correct 6, wrong 0, misses 0 → 1.05; cửa sổ B: misses 2 → 0.97; cửa sổ C: correct 3, wrong 0, misses 0 → 0.97 (không đủ mẫu); cửa sổ D: correct 4, wrong 6 → 0.89. Ở `s = 1.3` cửa sổ tốt không vượt 1.3; ở `s=0.7` cửa sổ xấu không thấp hơn 0.7. Assist: bắt đầu 0.8, trần 1.0, sàn 0.5.

**T9 — khớp phím:** targets `{"the"(y=120), "cat"(y=200)}` không locked; gõ `t` → khoá "the"; gõ `c` → **sai** (vì "the" locked), combo reset; gõ `h`,`e` → pop "the". Targets `{"cat"(y=200), "can"(y=100)}` **không được xảy ra** (trùng ký tự đầu) — test spawner loại trùng.

**T10 — streak (today theo từng bước):**
- Hồ sơ mới 2026-12-01 (Thứ Ba, tuần `2026-W49`), `freezes=1`. Đạt mục tiêu 12-01 → current 1. 12-02 → 2. Bỏ 12-03, đạt 12-04 (`gap=2`, freeze 1) → freezes 0, `frozenDates=['2026-12-03']`, current 3. Bỏ 12-05, 12-06, đạt 12-07 (`gap=3`) → current 1, best 3.
- Sang tuần mới (2026-12-07 là Thứ Hai, `2026-W50`): freeze nạp lại thành 1 khi đạt mục tiêu.
- `effectiveStreak` với `gap=2, freezes=0` → 0; với `gap=2, freezes=1` → `current`.
- Đồng hồ lùi (`today < lastGoalDate`) → không đổi `current`.

**T11 — spawner tất định:** cùng `seed`, cùng cấu hình, cùng chuỗi `dt` → cùng chuỗi target (text, làn, thời điểm). Hai seed khác → chuỗi khác.

**T12 — thắng/ngập:** `water` đạt 100 tại bất kỳ tick nào → trạng thái `flooded` ngay; không spawn thêm; sự kiện `flooded` phát đúng 1 lần.

**T13 — điểm tốc độ:** `speedFactor(700,1)=1`, `(1000,1)=0,5`, `(1300,1)=0`; từ 4 chữ: `(1360,4)=1`, `(2800,4)=0`. Chạy hoàn hảo tức thì ⇒ `speedBonus / maxScore` nằm trong (4,5%; 5%]; chạy hoàn hảo nhưng chậm ⇒ `scorePct ≈ 95`. Ngập ⇒ `speedBonus = 0`.

## 14. Danh sách Badge

Mỗi badge: `id`, nhóm, điều kiện (đánh giá sau mỗi phiên bởi `evaluateBadges(profile, session, ctx)` thuần), biểu tượng emoji MVP (tên i18n key `badge.<id>.name` / `badge.<id>.desc`).

### Thành thạo (Mastery) 🎯

| id | Điều kiện |
|---|---|
| `first_lesson` | Qua bài học đầu tiên bất kỳ |
| `home_row_hero` | Qua mọi bài Stage 1 và bài ôn hàng cơ sở (L1.6) với accuracy ≥ 0.95 |
| `stage1_clear` / `stage2_clear` / `stage3_clear` | Qua boss của Stage tương ứng |
| `storm_survivor` | Qua một boss với 3★ và `assist == false` |
| `sharp_shooter` | Một phiên ≥ 30 ký tự yêu cầu với accuracy ≥ 0.98 |
| `speed_15` / `speed_25` / `speed_35` | Một drill/lesson (không phải game) đạt WPM ≥ 15 / 25 / 35 với accuracy ≥ 0.92 |
| `blind_typist` | Qua một bài/level ở Stage ≥ 3 với gợi ý bàn phím = "Luôn ẩn" và accuracy ≥ 0.90 |

### Nỗ lực (Effort) 💪

| id | Điều kiện |
|---|---|
| `streak_3`, `streak_7`, `streak_14`, `streak_30`, `streak_60`, `streak_100` | `streak.current` đạt mốc |
| `sessions_10`, `sessions_50`, `sessions_100` | `totals.sessions` đạt mốc |
| `minutes_60`, `minutes_300` | `totals.activeMs` ≥ 60/300 phút |
| `weak_fixer` | `weakPracticeDone ≥ 5` |
| `comeback` | Đạt mục tiêu hằng ngày sau khoảng nghỉ ≥ 7 ngày so với `lastGoalDate` trước đó |
| `try_again` | Qua một unit ở lần thử thứ ≥ 4 ("Không bỏ cuộc") |
| `safe_keeper` | Xuất file sao lưu thành công lần đầu |

### Vui (Fun) 🎈

| id | Điều kiện |
|---|---|
| `dry_house` | Thắng một game level với `maxWater == 0` (không để giọt nào chạm nước) |
| `combo_25`, `combo_50`, `combo_100` | `maxCombo` của một phiên đạt mốc |
| `splash` | Lần đầu bị ngập nhà ("Ai cũng có lần đầu bị ướt!") |
| `word_wizard` | `totals.wordsTyped ≥ 300` |
| `polyglot` | Đã dùng cả hai ngôn ngữ giao diện (đổi ngôn ngữ ít nhất một lần) |

Tổng 33 badge. Mỗi badge chỉ nhận **một lần**; ghi `BadgeEarned`. Nhận badge **không** làm gián đoạn lúc đang chơi: toast ở màn Summary/Lesson Result.

## 15. Bài tập (Drill) — bộ sinh bài

`generateDrill(rng, { focusKeys, knownKeys, kind, length })` trả về chuỗi gồm các "token" cách nhau đúng 1 dấu cách, **không** có dấu cách đầu/cuối, tổng độ dài đúng `length` (cắt/đệm token cuối để đạt chính xác).

- **Kind A** (chỉ phím mới): mẫu `rep` (`jjj`), `alt` (`jfjf`), `mix` (`jffj`). Mỗi phím trong `focusKeys` xuất hiện **≥ 6 lần**. `length = 24`.
- **Kind B** (phím mới + đã học): token 2–4 ký tự; mỗi token chứa ≥1 phím mới; ~60% ký tự là phím mới, 40% phím đã học; không lặp quá 2 token liên tiếp giống nhau; không dùng một token > 3 lần. `length = 30`.
- **Kind C** (từ thật): từ trong `WORDS` chỉ gồm `focusKeys ∪ knownKeys`, ưu tiên từ chứa ≥1 phím mới; cần ≥ 6 từ ứng viên khác nhau, nếu thiếu → dùng kind B và đánh dấu `fallback`. `length = 32`.
- **Thuộc tính cần test:** mọi ký tự ∈ `focusKeys ∪ knownKeys ∪ {' '}`; mọi `focusKey` xuất hiện; tất định theo seed; độ dài đúng; không có token rỗng.

**Hiển thị:** dòng bài tập được cuộn ngang theo con trỏ; ký tự đã gõ đúng chuyển xanh, ký tự sai nháy nhẹ; con trỏ là gạch chân dày.
