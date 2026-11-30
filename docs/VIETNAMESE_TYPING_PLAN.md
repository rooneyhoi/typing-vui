# Đề xuất: dạy gõ tiếng Việt có dấu (chỉ Telex)

Trạng thái: **đã chấp nhận làm, mang tên milestone M2_VI, xếp trước M3 và M4** (xem `docs/PLAN.md`). Chưa làm gì trong code. SPEC mục 3 đang loại gõ tiếng Việt khỏi Phase 1 và Backlog ghi "Phase 2". Tài liệu này để chủ sản phẩm quyết định có làm không, làm khi nào, và theo hướng nào.

**Đã chốt (chủ sản phẩm, 2026-11-30): chỉ hỗ trợ Telex.** VNI bị coi là lỗi thời, các bản macOS và Windows hiện nay không còn phổ biến nó. Bản cập nhật này bỏ VNI khỏi toàn bộ đề xuất: không có cài đặt chọn kiểu gõ, không có hàng số, không có nhánh VNI trong engine.

**Cũng đã chốt (chủ sản phẩm, 2026-11-30):**
- **Đối tượng:** trẻ Việt từ 11 tuổi tập gõ tiếng Việt. **Phần tiếng Anh giữ nguyên** để tập gõ phím chuẩn; bài tiếng Việt là một track thêm vào, không thay thế.
- **Hai cách gõ mỗi âm tiết được chấp nhận** (dấu ở cuối âm tiết hoặc ngay sau cụm nguyên âm), như mục 4 đề xuất.
- **Đặt dấu kiểu mới:** `hòa`, `hóa`, `khỏe`, `thủy` (dấu thanh nằm trên chữ cái thứ hai của cặp `oa`, `oe`, `uy`).

## 1. Vấn đề cần giải

Trẻ Việt Nam gõ tiếng Việt trên bàn phím QWERTY bằng bộ gõ Telex: một chữ có dấu là **một chuỗi phím**. Ví dụ Telex: `việt` gõ `vieetj`, `trường` gõ `truwowngf`. Game hiện dạy gõ **tiếng Anh**, và còn bắt người chơi tắt bộ gõ tiếng Việt (banner "Hãy chuyển bộ gõ sang tiếng Anh (EN)"), vì bộ gõ của hệ điều hành làm hỏng phím.

Mục tiêu của tính năng: trẻ luyện gõ **đúng chuỗi phím Telex không nhìn bàn phím**, để gõ tiếng Việt nhanh và ít sai dấu.

## 2. Hiện trạng trong code (đã đọc, còn đúng)

- `src/input/keyboard-input.ts`: đúng/sai quyết định bằng `event.key` (luật cứng 11); gặp `isComposing`, `Process`, `Dead`, keyCode 229 thì chỉ báo "bộ gõ" chứ không chấm.
- `src/data/keyboards/qwerty-us.ts`: `charToKey` cho biết mỗi chữ cần phím và ngón nào (kể cả Shift đối diện). Chữ có dấu **chưa có** trong bảng này.
- `src/engine/drill.ts`, `rain-game.ts`, `matcher.ts`: so khớp **từng ký tự** của chữ đích với phím gõ. Từ tiếng Anh nằm ngoài i18n (ARCHITECTURE mục 8).
- `keyStats` lưu theo ký tự; heatmap phím yếu (M4) giả định ký tự = phím.
- Font Nunito và Baloo 2 đã subset đủ dấu tiếng Việt, canvas vẽ được chữ có dấu.
- `Lang` (`en`/`vi`) hiện là **ngôn ngữ giao diện** và cũng là cái duy nhất mô tả "ngôn ngữ"; chưa có khái niệm "ngôn ngữ của nội dung gõ".

## 3. Hai cách làm

**A. Ứng dụng tự ghép dấu (khuyến nghị).** Bài tập có chữ đích tiếng Việt (`việt`) và tương ứng một chuỗi phím chuẩn (`vieetj`). Người chơi **tắt bộ gõ của hệ điều hành**, gõ phím Latin thường; ứng dụng tự ghép chữ đang gõ để hiển thị (`v` → `vi` → `viê` → `việt`). Chấm theo **từng phím** (`event.key` là chữ Latin), nên **luật cứng 11 vẫn đúng** và engine vẫn thuần, tất định, test được bằng vector.
- Ưu: chạy offline ở mọi máy; không phụ thuộc Unikey/macOS/ChromeOS; test được bằng unit test; thống kê phím giữ nguyên ý nghĩa.
- Nhược: phải tự viết bộ ghép (quy tắc Telex, đặt dấu); trẻ phải tắt bộ gõ OS khi chơi (đã có banner cảnh báo, đổi lời).

**B. Để bộ gõ hệ điều hành ghép, game đọc kết quả.** Không chọn: sự kiện phím khi có bộ gõ không đáng tin (khác nhau giữa Unikey, Windows, macOS, ChromeOS), không thể test tất định, và dễ mất phím. *Đây là nhận định từ cách các bộ gõ hoạt động nói chung; chưa kiểm trên máy thật (xem V0).*

## 3b. Nếu người chơi vẫn bật bộ gõ thì sao?

*Phần này là hiểu biết chung về cách bộ gõ hoạt động và cách code hiện tại xử lý; **chưa kiểm trên máy thật** (đó là việc của V0).*

Có hai loại bộ gõ, hai kiểu lỗi:

1. **Bộ gõ móc vào hệ thống (Unikey, EVKey: phổ biến nhất trên Windows).** Khi gõ một tổ hợp, nó xoá chữ vừa gõ rồi chèn chữ có dấu, nên trang web nhận chuỗi: phím thường, rồi `Backspace`, rồi một phím có `key` là chữ có dấu (vd. `â`) thay vì hai phím `a`, `a`. Với game: `Backspace` bị bỏ qua (luật), phím `â` bị chấm **sai** vì app đang chờ `a`, con trỏ không tiến. Trẻ thấy "mình gõ đúng mà game báo sai và đứng yên", rất dễ nản.
2. **Bộ gõ của hệ điều hành (bàn phím Telex của Windows/macOS).** Trình duyệt thường chỉ cho loại này làm việc khi con trỏ nằm trong một ô nhập văn bản; trang game không có ô nhập, nên nhiều khả năng nó không can thiệp và phím đến bình thường. Nếu có can thiệp, sự kiện đến là `key: 'Process'`, keyCode 229 hoặc `isComposing`.

**Code hiện tại (đã đọc `src/input/keyboard-input.ts`):**
- Loại 2 (`Process`, `Dead`, 229, `isComposing`): **đã nhận ra**, hiện banner song ngữ và không chấm. Một điểm yếu nhỏ: banner tự tắt ngay khi có phím thường kế tiếp, nên có thể chớp rồi biến mất.
- Loại 1 (`â` thành một ký tự đơn): **chưa nhận ra**. Phím đó thành sự kiện `char`, bị chấm sai, **không có banner**. Điều này đã đúng với bài tiếng Anh hiện nay: các tổ hợp như nguyên âm rồi `s f r x j w`, hoặc `dd` (vd. `ask`, `ash`, `dash`) có thể bị bộ gõ biến thành chữ có dấu.

**Đề xuất xử lý (làm trong M2_VI, nên làm sớm vì cũng sửa được bài tiếng Anh):**
- **Nhận ra:** một phím mà `key` là chữ cái ngoài ASCII trong khi bài chỉ cần phím ASCII, hoặc `Process`/229/`isComposing`, là dấu hiệu bộ gõ đang bật.
- **Không phạt:** các phím đó không tính lỗi, không trừ điểm, không đứt combo.
- **Báo rõ và giữ banner:** "Bạn đang bật bộ gõ tiếng Việt. Hãy tắt để chơi" (song ngữ), giữ đến khi trẻ gõ liền vài phím ASCII bình thường; trong track tiếng Việt nên tạm dừng game ở lần phát hiện đầu và hướng dẫn cách tắt (phím tắt chuyển bộ gõ phổ biến: Ctrl+Shift với Unikey, Ctrl+Space hoặc Caps Lock với macOS; **cần xác nhận lại ở V0**).
- **Kiểm chứng:** V0 phải xác nhận chuỗi sự kiện của từng bộ gõ; sau đó viết test mô phỏng đúng các chuỗi đó.

## 4. Thiết kế đề xuất (cách A)

**Mô hình dữ liệu.** Mỗi mục tiêu là cặp `{ text: 'việt', keys: ['v','i','e','e','t','j'] }`. `toTelex(text)` sinh chuỗi phím chuẩn; `composeTelex(keys)` ghép ngược để hiển thị. Cả hai là hàm thuần trong `src/engine/vietnamese.ts`. Test chính: với mọi từ trong từ điển, `composeTelex(toTelex(w)) === w`.

**Chấm.** Mỗi âm tiết có một **danh sách nhỏ các cách gõ phổ biến** (thường 2, hiếm khi 3), và phím được chấm theo tiền tố của danh sách đó. Ví dụ `việt` chấp nhận `vieetj` (dấu ở cuối âm tiết) và `vieejt` (dấu ngay sau cụm nguyên âm); phím đầu tiên chọn cách gõ, các phím sau phải theo cách đó. Nhờ vậy trẻ gõ đúng theo thói quen của mình không bị tính lỗi, mà engine **không cần mô phỏng cả bộ gõ để chấm**: bộ ghép `composeTelex` chỉ dùng để hiển thị. Hàm `telexVariants(âm tiết)` sinh danh sách này.

**Hiển thị.** Dòng bài tập hiện **chữ đích có dấu** và, bên dưới, phần đã ghép; bàn phím ảo sáng **phím kế tiếp** (đã có `targetFor`). Các nguyên âm có dấu không cần vẽ lên bàn phím vì phím thật vẫn là chữ Latin.

**Bàn phím và ngón.** Telex chỉ dùng phím chữ: `w` (ư/ơ/ă), `d` lặp (đ), và 5 phím dấu `s f r x j` (+ `z` xoá dấu). Ba phím dấu `s f j` nằm ngay hàng cơ sở, nên dạy sớm. Vì chỉ có Telex nên **không cần dạy hàng số** và không cần thêm bố cục phím nào ngoài bố cục QWERTY hiện có.

**Bộ gõ OS.** Giữ cơ chế phát hiện IME, nhưng khi màn đang ở chế độ tiếng Việt, lời cảnh báo đổi thành "Hãy TẮT bộ gõ tiếng Việt, ứng dụng sẽ tự ghép dấu giúp bạn".

**Dữ liệu và schema.**
- **Không cần cài đặt kiểu bộ gõ.** Các bài tiếng Việt là những unit mới (`V1`, `V2`…) trong cùng `progress.units`. `sanitize.ts` chấp nhận mọi id bài hợp lệ (đã đọc code), nên nhiều khả năng **không phải tăng `SCHEMA_VERSION`**; cần xác nhận lại khi làm V2 (xuất/nhập file, gộp hồ sơ).
- Ngôn ngữ của bài (tiếng Anh hay tiếng Việt) là thuộc tính của **unit**, không phải của hồ sơ; cần tách khái niệm đó khỏi "ngôn ngữ giao diện" (`Lang`) ở chỗ chọn lời cảnh báo bộ gõ.
- Từ vựng tiếng Việt cho trẻ từ 11 tuổi (quy mô ở mục 4b), `validate:words` mở rộng (mọi ký tự hợp lệ, ghép ngược đúng, bảng phủ các kiểu gõ), blocklist tiếng Việt và **duyệt tay bởi người bản ngữ** (cổng như M3).

## 4b. Quy mô từ vựng: không cần "đủ cả tiếng Việt"

**Bộ ghép dấu dựa trên quy tắc, không dựa trên danh sách từ.** `composeTelex` và `telexVariants` xử lý được **mọi** âm tiết hợp lệ vì chúng chỉ áp quy tắc (nguyên âm đôi `aa ee oo`, `aw ow uw`, `dd`, năm phím dấu, vị trí dấu). Danh sách từ chỉ dùng để **làm nội dung bài tập**, nên không có chuyện "quá nhiều từ" ở phía code.

**Nội dung chỉ cần một bộ chọn lọc, phủ đủ các kiểu gõ phổ biến.** Tiêu chí chọn (mỗi mục là một "kiểu gõ"):
- **Mũ và móc:** `â ê ô`, `ă ơ ư`, `đ` (vd. `cân`, `bên`, `tôi`, `ăn`, `mơ`, `thư`, `đi`).
- **Đủ 5 dấu thanh** trên từng nguyên âm hay gặp (vd. `ma, má, mà, mả, mã, mạ`).
- **Nguyên âm đôi và ba, và nơi đặt dấu kiểu mới:** `oa`, `oe`, `uy`, `ia/iê`, `ua/uô`, `ưa/ươ`, `uyê`, `iêu`, `ươi` (vd. `hòa`, `khỏe`, `thủy`, `biển`, `tuyết`, `người`, `trường`).
- **Phụ âm đầu khó:** `qu`, `gi`, `ng/ngh`, `kh`, `nh`, `ph`, `th`, `tr` (vd. `quả`, `giữ`, `nghe`).
- **Phụ âm cuối:** `c ch m n ng nh p t`.
- **Hai âm tiết và câu ngắn** cho V4 và V5.

**Quy mô đề xuất:** khoảng **300 đến 400 từ** (phần lớn là từ một âm tiết, thêm vài chục từ hai âm tiết và khoảng 40 câu ngắn) cho giai đoạn đầu. Đây là ước lượng của tôi, chưa tính bằng dữ liệu. Có hai cách bảo đảm "phủ đủ":
1. **Bảng phủ tự động** trong `validate:words`: kiểm bộ từ có đủ từng kiểu gõ ở trên, mỗi kiểu có tối thiểu một số từ (vd. 5 đến 10), mọi từ ghép ngược đúng (`composeTelex(telexVariants(w)[0]) === w`), và báo thiếu kiểu nào.
2. **Bài luyện kiểu A/B dùng âm tiết, không cần "từ có nghĩa":** như phần tiếng Anh dùng `fjfj`, bài V1–V3 có thể luyện trên những âm tiết hợp lệ ghép từ phụ âm đầu, vần, dấu. Cần danh sách âm tiết hợp lệ do người bản ngữ duyệt (để không sinh âm tiết không tồn tại), chứ không cần cả kho từ vựng.

**Gánh nặng thật là việc duyệt, không phải việc lập trình.** 300 đến 400 mục là mức một người bản ngữ duyệt được trong một buổi (chính tả, từ đồng âm nhạy cảm, độ hợp lứa tuổi 11+). Một bộ vài nghìn từ thì không nên làm ở giai đoạn đầu. Mở rộng sau được vì bộ ghép không phụ thuộc danh sách.

## 5. Giáo trình gợi ý (track riêng, không chen vào Stage 0–5)

| Bài | Nội dung | Phím mới |
|---|---|---|
| V1 | Nguyên âm có mũ: `â ê ô` | gõ đôi `aa ee oo` |
| V2 | `ă ơ ư đ` | `aw ow uw dd` |
| V3 | Dấu thanh trên từ một âm tiết | `s f r x j` (và `z`) |
| V4 | Từ hai âm tiết, vần khó (`ươ`, `iê`, `uyê`, `qu`, `gi`) | không có phím mới |
| V5 | Câu ngắn, chữ hoa đầu câu, dấu câu | Shift |

Track này **thêm vào** bản đồ hành trình (một mục "Tiếng Việt" riêng); toàn bộ Stage 0–5 tiếng Anh giữ nguyên để tập gõ phím chuẩn. Mỗi bài vẫn 3 drill, qua bài ≥ 90%, rồi game giọt mưa với **từ tiếng Việt** và một bão cuối track; tái dùng toàn bộ engine game hiện có (engine chỉ đổi cách so khớp: so phím theo `keys` thay vì theo ký tự của `text`).

## 6. Lộ trình, tiêu chí nghiệm thu, rủi ro

| Mốc | Việc | Nghiệm thu |
|---|---|---|
| **V0** (nên làm trước, ~1–2 ngày) | Thử trên máy thật: Chrome/Edge với Unikey, bộ gõ Telex của Windows, macOS, ChromeOS; ghi lại `key`, `code`, `isComposing` mỗi trường hợp khi bộ gõ **tắt** và **bật** | Bảng ghi nhận; xác nhận cách A chạy được khi tắt bộ gõ OS |
| V1 (~3–4 ngày) | `vietnamese.ts` (Telex): `telexVariants`, `composeTelex`, quy tắc đặt dấu kiểu mới; test vector | Ghép ngược đúng cho cả bộ từ; test các ca khó (`hòa`, `khỏe`, `thủy`, `quả`, `giữ`, `thuở`) và cả hai vị trí dấu thanh |
| V2 (~3–4 ngày) | Mục tiêu dạng `{text, keys}` trong drill/lesson/game, hiển thị chữ ghép, cảnh báo bộ gõ đổi lời, migrate schema | Làm trọn V1–V3 bằng bàn phím thật; tải lại giữ tiến độ |
| V3 (phụ thuộc người duyệt) | Từ vựng, blocklist tiếng Việt, `validate:words` | Chủ sản phẩm duyệt tay, ghi vào Decisions log |
| V4 (~2–3 ngày) | Game giọt mưa tiếng Việt, bão cuối track, mở khoá | Chơi hết track; số liệu bot như các game hiện tại |
| V5 | Chấp nhận nhiều cách gõ Telex, heatmap theo dấu thanh | Tuỳ quyết định |

Ước lượng thô, chưa dựa trên đo đạc. Tổng khoảng 3 đến 4 tuần làm việc tập trung chưa kể thời gian duyệt từ.

**Rủi ro chính**
- **Bộ gõ OS chen vào** (rủi ro R3 của PLAN, ở mức cao nhất ở đây): trẻ quên tắt Unikey. V0 phải cho biết cách phát hiện đáng tin nhất; banner phải rất rõ.
- **Quy tắc đặt dấu** đã chốt kiểu mới (`hòa`); cần bảng test cho mọi cụm vần để không đặt nhầm dấu.
- **Danh sách cách gõ phổ biến** cho mỗi âm tiết có thể thiếu một cách mà trẻ quen dùng: cần quan sát trẻ gõ thật (V2) rồi bổ sung.
- **Heatmap và `keyStats`** phải đổi nếu muốn thống kê theo dấu thanh, không chỉ theo phím.
- **Nội dung:** từ tiếng Việt cho trẻ cần soát chính tả và từ đồng âm nhạy cảm kỹ hơn tiếng Anh.

## 7. Quyết định và việc còn lại

**Đã trả lời (2026-11-30):** chỉ Telex; đối tượng là trẻ Việt từ 11 tuổi và giữ phần tiếng Anh; đặt dấu kiểu mới (`hòa`); chấp nhận hai cách gõ mỗi âm tiết; làm thành milestone **M2_VI trước M3 và M4**.

**Còn lại:**
1. **V0 (thử bộ gõ trên máy thật)** là bước đầu của M2_VI và là chỗ duy nhất tôi chưa kiểm chứng. Cần anh/chị mở một trang thử trên các máy trẻ hay dùng (xem mục 3b và tiêu chí AC-V.1 trong `docs/PLAN.md`). Chưa viết trang đó; chờ anh/chị đồng ý bắt đầu M2_VI.
2. **Bộ từ:** cần người bản ngữ duyệt khoảng 300 đến 400 mục (cổng như M3).
