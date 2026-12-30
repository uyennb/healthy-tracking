# NutriFit — Kế hoạch nâng cấp thành tích dài hạn, Profile và Biểu đồ

**Ngày:** 30/12/2026  
**Đối tượng triển khai:** Antigravity  
**Phạm vi:** mở rộng hệ thống huy hiệu, tổ chức lại khối Thành tích & Huy hiệu trong Profile, bổ sung thống kê theo kỳ ở Biểu đồ và xuất báo cáo.  
**Tài liệu nền:** bộ yêu cầu huy hiệu đã duyệt (12 chuỗi, 68 mốc cơ bản, 11 huy hiệu đặc biệt); bộ artwork Optical Glass 84 asset đã tích hợp; ảnh hiện trạng Profile chủ dự án cung cấp (30/12/2026).

> Yêu cầu triển khai theo từng giai đoạn, tự kiểm tra mã nguồn và dữ liệu thực tế trước khi sửa. Không tự thiết kế lại artwork, không reset thành tích, không mở thêm tab điều hướng, không bổ sung thao tác nhập liệu.

## 1. Mục tiêu

- Khắc phục tình trạng người dùng đạt cấp 4–6 chỉ sau vài tháng, sau đó không còn mốc để chinh phục.
- Giữ giá trị của bộ sưu tập cũ, mở rộng mốc tích lũy trọn đời; không reset đầu năm.
- Giữ nguyên sáu cấp độ mỹ thuật Optical Glass (visual grade), tách chúng khỏi số lượng mốc thành tích.
- Profile trở thành nơi xem nhanh thành tích nổi bật và kỷ lục cá nhân, không lặp thông tin của trang Thành tích.
- Biểu đồ có thống kê theo Tuần / Tháng / Năm, không cần thêm dữ liệu nhập tay.
- Báo cáo Excel và sao lưu phản ánh đúng chức năng mới, không làm thay đổi dữ liệu nguồn.

## 2. Phạm vi và ưu tiên

| Hạng mục | Yêu cầu |
|---|---|
| Thành tích tích lũy | Bổ sung mốc dài hạn sau mốc cơ bản cuối cùng |
| Artwork | Tái sử dụng bộ 84 asset hiện có; không sản xuất thiết kế mới |
| Profile | Thay cấu trúc đang lặp bằng Thành tích nổi bật + Kỷ lục cá nhân |
| Biểu đồ | Có bốn chỉ số bổ sung theo đúng kỳ Tuần/Tháng/Năm |
| Dấu ấn năm | Hiển thị các mốc mới đạt trong năm ở chế độ Năm |
| Báo cáo | Bổ sung thống kê theo kỳ, thành tích, kỷ lục vào Excel |
| Sao lưu | Bảo toàn dữ liệu gốc, lịch sử mở khóa và tương thích restore |
| Không thực hiện | Bộ huy hiệu reset theo năm, mùa giải, tab mới, nút nhập/xác nhận mới, thay đổi tiêu chí cũ hoặc lời khuyến khích ăn ít/đốt calo/tập quá mức |

**Không thay đổi** giao diện phần khác của NutriFit, phong cách chung, bóng, glow, gradient, số đường viền hoặc dữ liệu cá nhân trừ các yêu cầu nêu rõ.

## 3. Thành tích dài hạn — giữ cấp độ mỹ thuật, mở rộng mốc

### 3.1. Khái niệm và quy tắc hiển thị

Tách ba giá trị:

- **Progress thực tế**: tổng số đơn vị hợp lệ tính lũy kế từ dữ liệu gốc hiện có.
- **Mốc đã mở**: mốc cao nhất đã được ghi nhận mở khóa hợp lệ, lưu lịch sử; không đồng nhất với progress thực tế.
- **Visual grade**: cấp độ chất liệu dùng để chọn artwork. Mốc cơ bản dùng mapping artwork đã duyệt; tất cả mốc dài hạn của chuỗi dùng artwork cao cấp nhất của chuỗi đó.

Không xóa 68 mốc cơ bản / 11 huy hiệu đặc biệt, không thay ngưỡng, ID hay điều kiện cũ. Mốc dài hạn là phần bổ sung. Chuỗi năm cấp vẫn có năm mốc cơ bản, chuỗi sáu cấp vẫn có sáu mốc cơ bản.

Ví dụ đối chiếu ảnh Profile: Vào guồng đang có **81 buổi** thực tế và trạng thái "Hoàn thành" (mốc 35). Sau cập nhật, nếu cả 81 buổi hợp lệ theo logic cũ:
- mở thêm mốc 50 và 75; mốc đã đạt cao nhất = **75 buổi**;
- mốc kế tiếp = 100; hiển thị tiến độ **81/100 buổi**;
- artwork vẫn là visual grade 6, không tạo hình cấp 7/8;
- không hiển thị "Hoàn thành" khi còn mốc kế tiếp.

Dấu ấn mỗi ngày đang có 80 ngày: mốc đã đạt cao nhất = 60 ngày, mốc kế tiếp 90, tiến độ 80/90 ngày. Không lấy 80 làm ngưỡng huy hiệu đã đạt.

Ở thẻ chuỗi, ưu tiên artwork + tên chuỗi + mốc đã mở nổi bật; tiến độ thực tế/mốc kế tiếp nếu cần. Bỏ nhãn "Cấp X" dư thừa trên danh sách tổng quan và Profile; có thể giữ trong chi tiết kỹ thuật hoặc chi tiết chuỗi khi hữu ích. Không lồng số vào artwork; render chữ động bằng UI. Tiến độ thanh (nếu dùng) tính đúng theo quy ước hiện có; ghi chú rõ số liệu là tổng tích lũy, không đánh đồng với phần trăm giữa hai mốc.

### 3.2. Mốc mở rộng

Các ngưỡng phần mở rộng đã thống nhất về hướng; giữ nguyên đơn vị và toàn bộ điều kiện tính cơ bản. Các chuỗi tính cộng dồn, không yêu cầu liên tiếp, không bắt buộc đạt trong năm.

| Chuỗi | Mốc cơ bản hiện có (giữ nguyên) | Mốc dài hạn bổ sung | Đơn vị |
|---|---|---|---|
| Chạm đích | 3, 7, 14, 21, 30 | 50, 100, 200, 365, 500, 1000 | ngày |
| Cân bằng hoàn hảo | 3, 7, 14, 30, 60 | 100, 200, 365, 500, 1000 | ngày |
| Nền tảng đạm | 5, 14, 30, 60, 90, 120 | 180, 250, 365, 500, 1000 | ngày |
| Dấu ấn mỗi ngày | 10, 21, 30, 60, 90, 180 | 250, 365, 500, 750, 1000, 2000 | ngày |
| Trọn vẹn | 3, 7, 14, 30, 60, 120 | 180, 250, 365, 500, 1000 | ngày |
| Giữ nhịp | 1, 2, 4, 8, 12, 24 | 36, 52, 78, 104, 156, 260 | tuần đạt |
| Vào guồng | 1, 3, 5, 10, 20, 35 | 50, 75, 100, 150, 200, 300, 500, 750, 1000 | buổi |
| Không ngừng chuyển động | 3, 7, 14, 30, 60, 100 | 150, 200, 365, 500, 1000 | ngày |
| Năng động | 2, 3, 5, 8, 10 | Giữ mốc tối đa 10 loại ở đợt này | loại hoạt động |
| Đường dài | 5, 10, 25, 50, 100 | 150, 250, 500, 750, 1000 | giờ |
| Bếp trưởng | 1, 5, 15, 30, 60, 100 | 150, 250, 365, 500, 1000 | bữa |
| Kho vị giác | 5, 10, 20, 35, 50, 100 | 150, 200, 300, 500 | món/công thức |

**Quy ước dài hạn đề xuất thêm (để không tái diễn điểm nghẽn sau khi đạt mốc bảng trên):** đối với chuỗi tích lũy theo ngày/bữa, sau ngưỡng dài hạn cuối bổ sung mỗi 500 đơn vị; Giữ nhịp thêm mỗi 52 tuần đạt; Vào guồng thêm mỗi 250 buổi; Đường dài thêm mỗi 250 giờ. Năng động và Kho vị giác là hai chuỗi có giới hạn tự nhiên, chưa tự động mở rộng sau giới hạn đã nêu. Không thúc đẩy tạo bản ghi giả, mở rộng danh mục vô nghĩa hoặc tăng lượng vận động chỉ để lấy huy hiệu. Nếu chủ dự án muốn chỉnh các bước dài hạn thì cấu hình tập trung, không sửa lịch sử đã mở.

Triển khai cấu hình tập trung gồm baseThresholds, extendedThresholds và continuationStep (nếu có); tên trường là ví dụ, sử dụng convention repo. Chỉ sinh mốc cần thiết đến progress hữu hạn và mốc kế tiếp; không tạo mảng vô hạn/BADGE ID vô hạn hay render hàng loạt mốc tương lai.

### 3.3. Lịch sử, mở khóa và migration

- Tái sử dụng achievement engine và logic dedup/goal history hiện có. Không tạo engine thứ hai.
- ID mốc mở rộng ổn định theo chain ID + threshold + đơn vị/phiên bản. Không nhầm virtual grade với level. Không dùng visual grade làm khóa duy nhất.
- Backfill mốc mới từ dữ liệu hợp lệ hiện có, không giả tạo ngày đạt khi thiếu bằng chứng. Nếu không biết ngày dữ liệu thực sự đạt, lưu ngày ghi nhận/backfill tách biệt; không coi tất cả là thành tích trong năm hiện tại.
- Giữ nguyên mọi mốc đã mở, ngày đạt, legacyArchive (nếu có). Chạy migration nhiều lần không nhân đôi. Không bắn toast hàng loạt trong lần migrate.
- Khi người dùng sửa/xóa dữ liệu, cập nhật progress thực tế; bảo toàn lịch sử theo quy tắc bộ cũ, không tự mở mốc mới khi progress chưa đủ.
- Các huy hiệu đặc biệt Tinh hoa và Bộ sưu tập hoàn chỉnh vẫn dùng **mốc cơ bản cao nhất** và **68 mốc cơ bản**. Không đổi "hoàn chỉnh" thành phải mở mọi mốc dài hạn. Giữ nguyên điều kiện 11 huy hiệu đặc biệt khác theo bộ hiện hành.
- Thống kê bộ sưu tập gốc: 68 mốc cơ bản + 11 đặc biệt = 79. Đếm mốc mở rộng riêng, không nâng tổng 79 lên vô hạn. Ví dụ trong Profile: "41/79 mốc gốc · +2 mốc mở rộng" nếu thực có hai mốc mở rộng; không có phần +0. "10/12 chuỗi đã mở" có thể giữ ở trang Xem tất cả nếu thật sự cần; không bắt buộc đưa đủ hai số đếm vào Profile. Không sử dụng 41/79 làm tổng bao gồm cả mốc mở rộng.
- Chuỗi hữu hạn khi hoàn tất vẫn có thể hiển thị trạng thái Hoàn thành, nhưng chuỗi còn mốc dài hạn thì hiển thị mốc tiếp theo.

## 4. Biểu đồ — thống kê Tuần / Tháng / Năm

### 4.1. Giao diện và thao tác

Tận dụng trang Biểu đồ hiện hữu. Nếu đang có Tuần/Tháng, bổ sung **Năm** vào segmented control; sử dụng chung cơ chế điều hướng kỳ trước/sau và chọn kỳ. Mặc định giữ chế độ đã dùng gần nhất nếu app hiện đã lưu tùy chọn, không ép vào Năm.

Bốn chỉ số mới cùng một component dùng lại ở cả Tuần, Tháng, Năm. Bố trí 2×2 trên mobile, 4 cột nếu đủ rộng desktop; ưu tiên số lớn + nhãn ngắn + đơn vị. Không thêm ghi chú lặp, badge trang trí hay khối giải thích dài. Chi tiết/phạm vi dữ liệu thiếu chỉ xuất hiện khi cần và có thể xem ở tooltip hoặc nhấn số liệu; không thêm thao tác xác nhận.

| Thời gian vận động | Bữa tự nấu |
|---|---|
| 5g 35p | 8 bữa |
| **Calo tập luyện** | **Ngày cân đối 4 nhóm chất** |
| 1.350 kcal | 4 ngày |

*Ví dụ số giả định. Các chỉ số phải tự đổi khi chuyển kỳ.* Nhãn mobile có thể dùng "Cân đối 4 nhóm chất" với giá trị "4 ngày"; không rút gọn thành tên gây nhầm với mục tiêu calo+protein.

**Không bổ sung** thẻ "Số ngày ghi nhật ký" và "Số buổi vận động" trong khối thống kê kỳ. Không xóa dữ liệu nguồn, không đụng những biểu đồ hiện có ngoài phạm vi yêu cầu.

### 4.2. Định nghĩa chính xác bốn chỉ số

| Chỉ số | Cách tính |
|---|---|
| Thời gian vận động | Tổng thời lượng gốc của các hoạt động hợp lệ trong kỳ (từ manual/WHOOP nếu đã hỗ trợ), dedup giống Đường dài. Cộng giây/phút trước, quy đổi ra giờ/phút khi render. Không tính nháp, bản ghi trùng. |
| Bữa tự nấu | Số ID bữa thực tế riêng biệt có ít nhất một món tự nấu theo snapshot của bản ghi; 1 món vẫn tính, nhiều món trong 1 bữa chỉ 1. Tận dụng chính tiêu chí Bếp trưởng, không tính recipe chưa ghi bữa. |
| Calo tập luyện | Tổng kcal tiêu hao **riêng của hoạt động/buổi tập hợp lệ** trong kỳ, sử dụng trường calo tập luyện thực tế hiện có. Dedup giữa nguồn đồng bộ và manual. Không dùng TDEE, calo nạp, thâm hụt hoặc kcal tiêu hao 24 giờ làm thay thế. Không quy đổi thời lượng thành kcal nếu nguồn không có. |
| Ngày cân đối 4 nhóm chất | Đếm các ngày đã kết thúc trong kỳ đáp ứng **chính xác điều kiện Cân bằng hoàn hảo**: đủ dữ liệu hợp lệ và protein, carbohydrate, chất béo, chất xơ cùng thỏa mục tiêu cá nhân áp dụng đúng ngày đó. Dùng range riêng từng chất; chất xơ theo ngưỡng/giới hạn đã thiết lập. Không thêm tiêu chí năng lượng, không áp dụng cứng sai số 15g chung, không tự gán mục tiêu hoặc lấy cấu hình hôm nay áp vào ngày cũ. |

Quy tắc dữ liệu:

- Kỳ Tuần là thứ Hai–Chủ nhật theo ngày địa phương nếu app đã dùng quy ước này; Tháng/Năm theo lịch địa phương. Kỳ biên dùng phạm vi [start, end). Tái sử dụng quy ước gom ngày của app cho buổi qua nửa đêm để không đếm đôi; nếu chưa có thì nhóm theo ngày bắt đầu tại múi giờ địa phương và ghi rõ trong báo cáo. Không chia sai một workout chỉ vì đổi kỳ.
- Với giờ/kcal, nếu có hoạt động hợp lệ nhưng trường cần thiết thiếu, hiển thị phần số liệu biết được và dấu hiệu ngắn "Thiếu dữ liệu" ở chi tiết. Nếu toàn bộ không xác định, dùng dấu "—"; số 0 thực chỉ khi có dữ liệu/phạm vi thực sự không có hoạt động hoặc giá trị 0 hợp lệ. Không cộng null như 0.
- Với ngày cân đối: ngày đang diễn ra, dữ liệu thiếu, thiếu goal snapshot hoặc thiếu chỉ số, không tính đạt. Không coi chưa đủ dữ liệu là không cố gắng/không đạt về sức khỏe. Nếu toàn kỳ không thể xét vì thiếu cấu hình thì "—", có thể dẫn sang Mục tiêu cá nhân trong chi tiết. Phân biệt 0 ngày đạt trên dữ liệu đánh giá được và không có dữ liệu để đánh giá.
- Bốn chỉ số là thống kê, không thiết lập thử thách đốt kcal, tăng buổi tập, giảm ăn hoặc thúc người dùng vượt mục tiêu.
- Dữ liệu bổ sung, sửa, xóa, đồng bộ đến muộn tự cập nhật. Tính từ nguồn dữ liệu chung, không duy trì bốn bảng đếm độc lập gây sai lệch.

### 4.3. Dấu ấn trong năm

Chỉ hiện ở chế độ **Năm** (không nhân đôi thành nhiều khối ở Tuần/Tháng). Hiển thị thành tích mở khóa trong năm được chọn, gồm mốc cơ bản, mốc mở rộng và đặc biệt. Có thể gộp cấp của cùng chuỗi thành **mốc cao nhất đạt trong năm** để tránh dài; giữ chi tiết trong trang Thành tích.

Ví dụ:
- Vào guồng · 75 buổi
- Bếp trưởng · 30 bữa
- Kết nối

Kèm artwork nếu hữu ích và có ngày đạt thật. Tối đa 3 mục nổi bật/gần đây; "Xem tất cả" mở danh sách đầy đủ lọc theo năm nếu chức năng hiện tại hỗ trợ, không tạo tab app riêng. Có thể sắp theo ngày đạt gần nhất; không so sánh 100 ngày với 100 giờ để xếp hạng. Lưu ý năm hiện tại chỉ là năm tính tới hiện tại. Không reset ngày 1/1, không tạo achievement engine theo năm. Không lấy thời điểm chạy migration thay ngày đạt thực tế. Nếu chưa có dấu ấn thì ẩn section hoặc hiện thông báo ngắn trong chi tiết, tránh khoảng trống.

## 5. Profile — tổ chức lại "Thành tích & Huy hiệu"

### 5.1. Vấn đề ở ảnh hiện tại

- Ba thẻ trên (80 ngày Dấu ấn mỗi ngày, 1 bữa Bếp trưởng, 81 buổi Vào guồng) trộn progress thực tế với những artwork được trình bày như thành tích nổi bật.
- Khối Sắp nâng cấp hiển thị lại chuỗi/tiến độ rồi bốn huy hiệu dưới tiếp tục lặp Vào guồng và Dấu ấn mỗi ngày.
- Nhãn "Hoàn thành"/"Cấp 5" không còn phù hợp trong tổng quan khi có mốc dài hạn. Tên Không ngừng chuyển động bị cắt. Khối quá cao và nhiều nội dung lặp.

**Thay nội dung hiện tại bằng hai khối có mục đích khác nhau: Thành tích nổi bật và Kỷ lục cá nhân (trọn đời).** Giữ tiêu đề và nút "Xem tất cả".

### 5.2. Bố cục mục Profile sau cập nhật

Mô phỏng bố cục trên mobile (số liệu giả định cho record; Vào guồng minh họa theo 81 buổi trong ảnh):

```
Thành tích & Huy hiệu                Xem tất cả ›
41/79 mốc gốc · +2 mốc mở rộng

THÀNH TÍCH NỔI BẬT
  [artwork]           [artwork]         [artwork]
  75 buổi             60 ngày           [mốc thật]
  Vào guồng           Trọn vẹn          [Tên huy hiệu]

KỶ LỤC CÁ NHÂN
  [icon] Tự nấu                18 bữa
         Tháng 8/2026
  [icon] Cân đối nhóm chất     16 ngày
         Tháng 9/2026
  [icon] Đa dạng vận động      5 loại
         Tháng 8/2026
  [icon] Dữ liệu trọn vẹn      23 ngày
         Tháng 8/2026
```

- Số 41 và +2 chỉ là ví dụ, không hard-code. Chỉ render số đếm thật. Có thể hiển thị record 2×2 nếu đủ chỗ mà vẫn đọc dễ; ưu tiên danh sách gọn không thừa tiêu đề. Toàn bộ 4 record trong một section, không card lồng card nặng.
- **Bỏ khối Sắp nâng cấp khỏi Profile**. Giữ khả năng xem tiến độ/mốc tiếp theo trong trang Xem tất cả hoặc chi tiết chuỗi đã có. Không xóa dữ liệu tiến độ; không cần xây thêm nhiều màn hình.
- Bỏ grid 4 huy hiệu lặp ở dưới và ba ô chỉ số cố định ở trên; thay bằng duy nhất 1 hàng/lưới tối đa 3 thành tích nổi bật.
- Không thêm button/checkbox, không tạo lựa chọn tay để ghim thành tích ở đợt này. Tên tiếng Việt có thể xuống tối đa 2 dòng, không bỏ dấu hoặc cắt cụt tên.
- Không dùng nhãn "Thành tích nổi bật" cho số liệu chưa đạt ngưỡng. Dùng artwork đúng mốc đạt. Giá trị đếm 81 buổi là progress, không phải mốc 75 đã mở. Progress xem ở chi tiết.

### 5.3. Cách chọn Thành tích nổi bật

Đề xuất cơ chế mặc định tự động, không thêm thao tác:

1. Lấy các chuỗi đã mở ít nhất một mốc hợp lệ; với mỗi chuỗi chỉ lấy mốc cao nhất đã mở, không lấy nhiều cấp của cùng chuỗi.
2. Ưu tiên chuỗi đã đạt visual grade cao nhất, sau đó mốc mới đạt gần đây (nếu ngày thật có sẵn). Ưu tiên khác nhóm nếu có lựa chọn tương đương. Không so sánh raw threshold của các đơn vị ngày/giờ/buổi.
3. Có thể dành một vị trí cho huy hiệu đặc biệt đã mở gần đây nếu có; nếu không, chọn chuỗi chính khác. Không chọn artwork khóa vào thành tích nổi bật, không cố đưa Bếp trưởng 1 bữa vào nếu có thành tích đáng kể khác.
4. Tối đa 3; chưa đủ thì hiển thị ít hơn. Tie-break ổn định bằng ID, không đổi ngẫu nhiên khi refresh. Nhấn artwork nếu app đã có luồng mở chi tiết.
5. Nếu chưa có huy hiệu nào, chỉ giữ header + trạng thái ngắn; không lấp bằng dữ liệu giả.

### 5.4. Kỷ lục cá nhân — 4 mục đề xuất

Chủ dự án đã đồng ý giữ "Tháng tự nấu nhiều nhất"; ba mục còn lại được đề xuất theo bốn nhóm chính, không dùng kỷ lục calo tiêu hao, kcal nạp thấp, thời lượng tập dài nhất hoặc streak bắt buộc. Đây là kỷ lục thống kê, **không phải huy hiệu mới và không cần artwork riêng**.

| Tên đầy đủ | Nhãn ngắn trên Profile | Cách xét kỷ lục trọn đời | Hiển thị |
|---|---|---|---|
| Tháng tự nấu nhiều nhất | Tự nấu | Tháng có số bữa tự nấu hợp lệ lớn nhất, cùng logic Bếp trưởng | 18 bữa · 8/2026 |
| Tháng có nhiều ngày cân đối nhất | Cân đối nhóm chất | Tháng có số ngày cả 4 nhóm chất nằm trong điều kiện mục tiêu cá nhân lớn nhất, cùng logic Cân bằng hoàn hảo; đánh giá theo goal history | 16 ngày · 9/2026 |
| Tháng vận động đa dạng nhất | Đa dạng vận động | Tháng có nhiều nhất các loại hoạt động riêng biệt, hợp lệ và chuẩn hóa taxonomy; một loại tập nhiều buổi vẫn tính 1 | 5 loại · 8/2026 |
| Tháng có dữ liệu trọn vẹn nhất | Dữ liệu trọn vẹn | Tháng có nhiều ngày đủ dữ liệu dinh dưỡng cần thiết và TDEE cả ngày nhất, cùng logic Trọn vẹn; không tính ngày chỉ có một bản ghi hay dữ liệu thiếu | 23 ngày · 8/2026 |

Quy tắc:

- Tính theo tháng lịch địa phương trên **toàn bộ lịch sử**, không reset mỗi năm. Record khác với số liệu kỳ hiện tại: nó là tháng có kết quả cao nhất đã quan sát được.
- Đếm số ngày tuyệt đối, không gọi "tỉ lệ tốt nhất" hay "tháng khỏe nhất". Đây là số ngày đủ điều kiện/có dữ liệu, không đánh giá sức khỏe. Có thể hiện số ngày có thể xét trong chi tiết nếu dữ liệu thiếu.
- Nếu nhiều tháng bằng nhau, chọn tháng gần nhất để hiển thị ổn định; không tạo thông báo thành tích mới chỉ vì tie.
- Cho phép tháng hiện tại đạt record từ dữ liệu đã ghi nhận hợp lệ; các ngày cần dữ liệu cả ngày chỉ xét khi đã kết thúc. Tháng hiện tại là kết quả tạm thời; hiển thị tháng/năm thực tế. Không dự đoán tới cuối tháng.
- Không hiện 0 hoặc "kỷ lục" giả khi chưa có dữ liệu hợp lệ hoặc chưa cấu hình mục tiêu cần thiết. Chỉ hiện các record có giá trị ý nghĩa dương; nếu không có record nào thì không cần khối rỗng.
- Tính lại từ nguồn dữ liệu khi sửa/xóa/đồng bộ hoặc mục tiêu cá nhân có ngày hiệu lực thay đổi (không hồi tố). Kỷ lục là thống kê hiện tại, có thể giảm sau sửa dữ liệu; không xóa lịch sử huy hiệu.
- Không cần lưu record như một bản unlock độc lập. Nếu dùng cache, phải invalidation chính xác và có thể tái tạo từ nguồn dữ liệu, không đòi người dùng nhập thêm.

## 6. Xuất Excel và sao lưu

### 6.1. Excel (báo cáo có thể đọc)

Audit cơ chế export hiện tại. Khi tải báo cáo, tính các bảng từ cùng selector/aggregate sử dụng trong UI, theo kỳ hoặc phạm vi đã chọn. Không dựng engine tính thứ hai.

- Sheet **Tổng kết năm**: theo năm có dữ liệu (hoặc năm được chọn nếu export theo kỳ), 4 chỉ số của mục 4. Có thể thêm các dòng theo tháng để tiện đối chiếu; không bổ sung ngày nhật ký và số buổi vận động vào phần tổng kết mới. Nếu sheet hiện hữu đang lưu dữ liệu gốc, giữ nguyên các cột gốc.
- Sheet **Thành tích**: tên/nhóm, mốc cơ bản hay mở rộng/đặc biệt, mốc đạt cao nhất hoặc từng unlock theo cấu trúc hiện hữu, progress thực tế, mốc kế tiếp, ngày đạt xác minh được, phạm vi năm nếu cần. Không tạo các mốc giả/chưa mở thành đã đạt. Ghi nhận visual grade riêng nếu hữu ích cho đối chiếu.
- Sheet **Kỷ lục cá nhân**: tên record, giá trị, đơn vị, tháng/năm, ghi chú dữ liệu thiếu nếu cần.
- Nếu có export theo Tuần/Tháng/Năm riêng, phần thống kê bốn chỉ số trong file phải khớp kỳ đang xem. Không export nhầm năm hiện tại khi người dùng chọn năm trước.
- Đừng thay schema sheet cũ theo cách làm hỏng file import. Nếu workbook đóng vai trò dữ liệu sao lưu, sheet thống kê mới là báo cáo dẫn xuất; importer cần bỏ qua sheet mới an toàn.

### 6.2. Sao lưu/restore

- Giữ dữ liệu nhật ký, activity, recipe, mục tiêu có hiệu lực, snapshot tự nấu, lịch sử đã mở unlock, legacy hiện có. Nếu cần bổ sung metadata cho mốc dài hạn thì nâng schema backup tương thích, có migration không destructive.
- Không lưu trùng tất cả số liệu tổng hợp theo tuần/tháng/năm như dữ liệu gốc nếu có thể tái tính. Các record thống kê dẫn xuất có thể lấy lại sau restore khi dữ liệu đầy đủ.
- Tải xuống sao lưu bất kỳ lúc nào. Không reset, không yêu cầu chốt năm để xuất.
- Kiểm tra backup cũ restore với phiên bản mới; backup mới round-trip, tránh nhân đôi unlock; kiểm tra đồng bộ/restore với lịch sử mở rộng và ngày đạt thiếu.
- Nếu định dạng backup thực tế khác dự đoán, báo rõ mapping, schema/version và cách bảo toàn trước khi sửa.

## 7. Kế hoạch triển khai theo thứ tự

### Giai đoạn A — Audit và hợp đồng dữ liệu
1. Xác định file cấu hình achievement, rule engine, storage, goal history, activity kcal field, dedup, recipe/bữa, backup/export, trang Biểu đồ và Profile.
2. Đối chiếu cấu hình 79 mốc gốc với bảng; xác nhận 81 buổi (ví dụ ảnh) không phải progress lỗi hoặc đếm trùng. Không truy cập/đưa dữ liệu cá nhân ra ngoài.
3. Đặt contract selector dùng chung cho unlock, bốn chỉ số thống kê, record theo tháng và dấu ấn năm. Lưu ý trường kcal từ workout vs TDEE.
4. Tạo branch/preview không thay dữ liệu production; xác nhận vị trí cần chỉnh. Nếu dữ liệu lịch sử chưa có goal range hiệu lực/ngày đạt, xử lý unknown, báo rõ hạn chế.

### Giai đoạn B — Achievement engine và artwork
1. Bổ sung mốc dài hạn + cấu hình bậc tiếp nối, ID ổn định, logic resolve nextThreshold và visualGrade.
2. Backfill, migration, kiểm thử idempotence; cập nhật đếm mốc gốc/mở rộng riêng.
3. Cập nhật trang Thành tích/Xem tất cả/chi tiết chuỗi. Không trình bày vô số mốc; mốc cơ bản và mốc đã đạt, mốc kế tiếp; mốc xa nếu cần đặt trong chi tiết thu gọn. Khả năng chia sẻ PNG phải sử dụng đúng artwork và con số mới.

### Giai đoạn C — Thống kê kỳ, Profile, record
1. Tạo/chỉnh selector theo Tuần/Tháng/Năm, thêm 4 chỉ số, điều hướng năm và Dấu ấn trong năm.
2. Tạo record tháng trên lịch sử từ cùng logic/aggregate; tổ chức Profile đúng 2 khối.
3. Kiểm tra responsive, 48/96px, tên tiếng Việt đầy đủ. Không thêm nhiều chữ, không sửa style ngoài phạm vi. Không nhét phần tổng kết năm vào Profile — Profile chỉ có thành tích nổi bật và kỷ lục trọn đời.

### Giai đoạn D — Xuất dữ liệu và nghiệm thu
1. Thêm sheet vào export, rà restore và tương thích ngược.
2. Chạy đầy đủ test logic, UI, build và regression.
3. Gửi preview ở các trạng thái thực/fixture đã ẩn danh; bảng đối chiếu tiêu chí, báo cáo test và rollback. Chờ chủ dự án duyệt trước khi deploy bản chính thức.

## 8. Checklist nghiệm thu

| ID | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| ACH-01 | Vào guồng 81 buổi hợp lệ, trước đã mở 35 | Sau backfill đạt thêm 50 và 75; mốc hiển thị 75 buổi, tiến độ 81/100; giữ grade cao nhất, không reset |
| ACH-02 | Dấu ấn mỗi ngày 80 ngày | Mốc 60, tiến độ 80/90; không nhầm 80 là mốc đạt |
| ACH-03 | Chuỗi 5 cấp vượt mốc cơ bản | Giữ 5 cấp cơ bản và artwork cao nhất theo manifest, không thêm visual grade giả |
| ACH-04 | Đạt chính xác ngưỡng mở rộng hoặc bậc tiếp nối | Tự mở mốc, nextThreshold chính xác; sinh hữu hạn |
| ACH-05 | Năng động 10 loại | Hiển thị Hoàn thành hợp lệ, không tự tạo taxonomy mới |
| ACH-06 | Đã có đủ 68 cấp cơ bản | Bộ sưu tập hoàn chỉnh vẫn đạt bất kể chưa mở mốc mở rộng |
| ACH-07 | Chạy migration hai lần / sửa nhật ký / qua năm mới | Không trùng unlock, không reset, không gán ngày giả, giữ archive |
| ACH-08 | Thống kê Profile | 79 mốc gốc là mẫu số cố định, mốc mở rộng đếm riêng, không lẫn |
| CHART-01 | Chuyển Tuần, Tháng, Năm và kỳ trước/sau | Cả 4 chỉ số và phạm vi kỳ thay đổi đúng; không thêm 2 thẻ người dùng đã loại |
| CHART-02 | Workout đồng bộ trùng, có kcal workout và TDEE | Tổng giờ/kcal chỉ tính workout dedup; không lấy TDEE |
| CHART-03 | Có workout thiếu kcal | Hiển thị phần biết được và trạng thái thiếu dữ liệu; không suy ra kcal |
| CHART-04 | Bữa 1 món tự nấu, nhiều món tự nấu, recipe chưa dùng | +1, +1, +0 bữa tương ứng |
| CHART-05 | Ngày đủ 4 chất, một chất vượt range, chưa hết ngày, thiếu goal snapshot | Chỉ ngày đủ điều kiện và kết thúc được tính; không áp min/max hiện tại cho ngày cũ |
| CHART-06 | Biên tuần/tháng/năm và workout qua nửa đêm | Gom đúng phạm vi địa phương; không đếm đôi |
| YEAR-01 | Chọn năm cũ, có unlock xác định ngày và unlock không rõ ngày | Chỉ dấu ấn đúng năm xác minh được; không gán ngày backfill thành ngày đạt |
| PROFILE-01 | Nhiều chuỗi đạt grade cao / có đặc biệt / chưa có huy hiệu | Tối đa 3 thành tích duy nhất, không khóa/giả; trạng thái rỗng gọn |
| PROFILE-02 | Ảnh ký duyệt Profile mới | Không còn 3 thẻ raw progress + Sắp nâng cấp + 4 huy hiệu lặp; đúng 2 phần nổi bật/kỷ lục, tên không cụt |
| REC-01 | Hai tháng có số bữa bằng nhau, một tháng hiện tại đang tăng | Chọn tháng gần nhất theo tie-break; tháng hiện tại xét dữ liệu hợp lệ đã có |
| REC-02 | Sửa/xóa ngày/bữa/workout, thêm sync hoặc đổi goal có hiệu lực | Record tự tái tính, phù hợp rules cũ; không tạo unlock mới sai |
| REC-03 | Chưa đủ dữ liệu xét record / không goal | Không xuất record giả bằng 0 |
| EXPORT-01 | Export kỳ và năm đã chọn | 4 chỉ số UI và Excel khớp; giữ sheet/cột gốc; record và mốc đúng |
| BACKUP-01 | Restore backup trước và sau update | Không mất dữ liệu, không nhân đôi unlock, tính lại record và kỳ chính xác |
| UI-01 | Mobile/desktop, màn nhỏ, theme hiện hữu | Không tràn/cắt tên, không thêm glow/viền hoặc text dư, artwork đúng |
| REG-01 | Ghi bữa/tập, sửa mục tiêu, sync, Xem tất cả, chia sẻ PNG | Luồng cốt lõi vẫn hoạt động |

## 9. Báo cáo Antigravity phải trả lại

- Diff file/component, data schema, migration và config mốc mới.
- Bảng đối chiếu ID và số lượng mốc cơ bản / đặc biệt / mở rộng; xác nhận artwork dùng lại từ 84 asset.
- Cách tính chính xác 4 chỉ số, data source của kcal tập luyện, goal snapshot và các trường thiếu.
- Screenshot mobile/desktop của Profile (trước/sau), Biểu đồ Tuần/Tháng/Năm, trang Thành tích với mốc sau cấp 6 và Dấu ấn năm.
- File Excel mẫu không chứa dữ liệu cá nhân thật, kết quả restore backup cũ/mới.
- Kết quả test/build, lỗi chưa làm được, điểm cần chủ dự án quyết định và phương án rollback.
- Không tự deploy production trước khi có phê duyệt.

## 10. Điểm cần xác nhận nếu phát hiện khác biệt codebase

Các record ngoài Tháng tự nấu nhiều nhất và bước tiếp nối sau mốc cuối là quy ước đề xuất để triển khai rõ ràng; chủ dự án có thể điều chỉnh qua cấu hình/tên hiển thị. Chỉ cần hỏi nếu audit phát hiện khác biệt dữ liệu làm thay đổi ý nghĩa/không khả thi, nhất là kcal workout và goal history. Không tự invent dữ liệu. Giữ phạm vi như trên.
