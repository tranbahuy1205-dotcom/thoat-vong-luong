# Thoát Vòng Lương

Trò chơi bàn cờ tài chính tiếng Việt, chạy ngay trên trình duyệt. Người chơi dùng lương để mua tài sản, xây thu nhập thụ động lớn hơn chi phí để **thoát Vòng Lương**, rồi lên **Đường Cao Tốc Tự Do** để chạm tới giấc mơ.

**Chơi ngay:** https://tranbahuy1205-dotcom.github.io/thoat-vong-luong/

Chơi chung trên một máy hoặc online mỗi người một máy, 1–6 người. Không cần cài đặt, không cần tài khoản.

## Chơi online

1. Chủ phòng bấm **Tạo phòng**, đặt mật khẩu riêng, gửi link mời và mật khẩu cho bạn bè.
2. Người chơi mở link, nhập mật khẩu và tên để vào phòng chờ. Chủ phòng bấm **Bắt đầu ván**.
3. Ván chạy trên máy chủ phòng: giữ trang mở và đừng khoá màn hình. Ai rớt mạng có thể vào lại.

Game thử hai đường cùng lúc: nối trực tiếp (WebRTC, các máy thấy được địa chỉ IP của nhau, tìm nhau qua máy chủ công cộng của PeerJS) và trung chuyển qua máy chủ MQTT công cộng (EMQX, HiveMQ, Mosquitto). Dữ liệu trung chuyển được mã hoá bằng khoá dẫn từ mật khẩu phòng, nên hãy đặt mật khẩu khó đoán. Thư viện: PeerJS 1.5.4, giấy phép MIT (xem `vendor/`).

## Cách chơi nhanh

1. Mỗi người rút một nghề (lương, chi phí, các khoản nợ khác nhau) và chọn một giấc mơ.
2. **Vòng Lương** (vòng trong): tung xúc xắc, dừng ở ô nào xử lý ô đó: Cơ hội nhỏ/lớn, Thị trường, Chi tiêu vặt, Ngày lương, Từ thiện, Em bé, Mất việc.
3. Mua bất động sản, doanh nghiệp, cổ phiếu để tăng **thu nhập thụ động**. Khi thu nhập thụ động lớn hơn tổng chi phí, bạn thoát Vòng Lương.
4. **Đường Cao Tốc** (vòng ngoài): thắng khi mua được giấc mơ của mình hoặc tăng thu nhập Ngày dòng tiền thêm 500 tr.

Luật đầy đủ có trong game (nút **Luật chơi**).

## Tính năng

- Bàn cờ 3D hai tầng (xoay được, có chế độ 2D), quân cờ hình con tốt, xúc xắc 3D.
- Báo cáo tài chính cho từng người: thu nhập (xanh), chi phí (đỏ), tài sản và nợ kèm dòng tiền mỗi tháng.
- Thanh tiến độ của mọi người chơi ở đầu trang, biết ai sắp thoát Vòng Lương.
- Vay ngân hàng, trả nợ, bán lại thẻ cho người khác, phá sản và tái cấu trúc theo luật.
- **Luật Chu Kỳ Kinh Tế** (luật thêm, bật/tắt ở màn hình chuẩn bị): kinh tế xoay 4 pha Tăng trưởng → Đỉnh → Suy thoái → Phục hồi, mỗi pha kéo dài 2 đến 5 vòng (sau 2 vòng, ai vào ô Thị trường thì đổi pha; đủ 5 vòng thì tự đổi). Bộ Thị trường có thêm 3 thẻ mua rộng khi bật luật này. Mỗi lượt được tự bán 1 tài sản không cần thẻ, giá theo pha (Đỉnh 100%, Tăng trưởng 90%, Phục hồi 80%, Suy thoái 70% giá gốc), giá thấp hơn nợ thế chấp thì chưa bán được. Đỉnh: giá bán và giá thẻ tài sản +20%. Suy thoái: lãi vay 15%, bất động sản cho thuê tung xúc xắc ra 1–2 là trống phòng, thẻ tài sản giảm 30%. Phục hồi: lãi vay về 10%, thẻ tài sản giảm 10%.
- Hiệu ứng âm thanh (có nút tắt), tự lưu ván đang chơi trên trình duyệt.

## Chạy trên máy

Tải về rồi mở `thoat-vong-luong.html` bằng Chrome hoặc Edge. Icon dùng cho lối tắt trên màn hình: `cashflow-icon.ico`.

## Ghi chú

Lấy cảm hứng từ cơ chế trò chơi CASHFLOW 101 trong bộ sách *Dạy con làm giàu*. Nghề nghiệp, thẻ, số liệu, bàn cờ, icon và hình ảnh đều được thiết kế mới cho bối cảnh Việt Nam. Dự án không liên kết với The Rich Dad Company.
