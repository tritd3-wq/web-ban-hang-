# Phạm vi quản trị và nghiệm thu — giao diện tháng 12/2026

Website gồm trang chủ, sáu popup báo giá và các trang dịch vụ tự thêm. Dữ liệu mặc định: 6 dịch vụ, 159 gói/thiết bị, 13 poster, 7 video, 11 lựa chọn tư vấn, 5 FAQ mặc định ẩn. Admin có 8 mục.

| Phần hiện có | Nội dung/thao tác | Quản lý trong admin | Cách đối chiếu trang khách |
| --- | --- | --- | --- |
| Header, ảnh chuyên viên, QR, footer, nút gọi | Logo, tên, chức danh, hotline, hai email, địa chỉ và ảnh | Liên hệ → Thông tin liên hệ / Logo và ảnh | Đổi hotline/logo/ảnh; tải lại và đối chiếu header, poster, liên hệ, footer, nút gọi |
| Chữ chạy | Dịch vụ và thông điệp sau thông tin liên hệ tự động | Liên hệ → Nội dung chữ chạy | Sửa rồi tải lại; tên đơn vị, địa chỉ, hotline lấy từ thông tin liên hệ |
| Đầu trang | Tiêu đề, mô tả, nút điều hướng, thông tin ngắn | Trang khách → Đầu trang và nút điều hướng | Lưu rồi tải lại; các phần khác không bị đổi |
| Giới thiệu dịch vụ, poster, video | Tiêu đề, mô tả từng khu vực | Các phần tương ứng trong Trang khách | Sửa từng phần và đối chiếu đúng khu vực |
| Poster, ảnh trên sáu thẻ dịch vụ | WebP desktop/mobile, mô tả, ghép logo, ẩn và thứ tự | Ảnh & poster | Thay file, thêm/ẩn/sắp xếp/xóa; kiểm tra hai nguồn ảnh và tự chuyển |
| Góc khám phá | Tên, mô tả, nguồn, ảnh nhận diện, mở form/QR | Video | Thêm/ẩn/sắp xếp/xóa; video TAMMI mở đúng QR |
| Thẻ dịch vụ và trang riêng | Nội dung dịch vụ có sẵn; thêm/xóa dịch vụ có trang riêng | Dịch vụ | Sửa/ẩn/bật lại; kiểm tra video và lựa chọn tư vấn; mở trang tự thêm |
| Sáu popup báo giá | Giá, thời hạn, mô tả, nhóm, thông số, thêm/ẩn/sắp xếp/xóa | Gói cước | Thêm/sửa/ẩn/xóa rồi mở lại popup; mua nhận đúng gói |
| Liên hệ/form và lời cảm ơn | Tiêu đề, mô tả, cam kết, hướng dẫn QR, nút gửi và lời cảm ơn | Các phần tương ứng trong Trang khách | Lưu từng phần, tải lại và đối chiếu |
| FAQ và khối nội dung | Câu hỏi/trả lời, thông báo trước form, bật/tắt cả khu | FAQ và Trang khách | Bật FAQ, thêm rồi ẩn/xóa nội dung và kiểm tra lại |
| Form chính và popup đăng ký | Họ tên, điện thoại/email bắt buộc, nhu cầu, gói đã chọn | Yêu cầu tư vấn | Gửi, nhận mã, tìm bản ghi, cập nhật trạng thái; thử email lỗi/gửi lặp |
| Bốn nút trở về × | Nhớ vị trí cuộn và nút điều hướng trước đó | Hành vi giao diện | Thử Giải pháp, Trải nghiệm, form, TAMMI trên desktop/mobile; giữ dữ liệu đang nhập |

## Kiểm thử cục bộ

Lần chạy 03/12/2026: build thành công, 8 kiểm thử backend và 28 điểm kiểm tra browser đều đạt; không có lỗi JavaScript khi chạy. Đã kiểm tra 39 tham chiếu tài sản và đối chiếu đủ 159 giá mẫu với repo trước sửa. Máy local dùng Node.js 24.12.0; cấu hình triển khai vẫn là Node.js 22.x.

- `npm test`: đăng nhập, lưu riêng phần, xung đột revision; xác thực form, đối chiếu gói, giới hạn gửi, chống gửi lặp; mô phỏng Resend gửi hai email/thiếu cấu hình/gửi lỗi; nâng cấp, chạy lại, khôi phục và hủy transaction khi nội dung thay đổi đồng thời.
- `npm run build` rồi `npm run test:browser`: Chrome và API thật của ứng dụng với PostgreSQL PGlite cục bộ. Kiểm tra admin → tải lại trang khách, WebP 1600/768 px và giao diện 390/768/1440 px. Xem kết quả tại `test-results/browser.json` và ảnh PNG cùng thư mục.
- Đã đối chiếu ảnh đầu trang với bản tĩnh mới và kiểm tra bố cục liên hệ trên điện thoại. Không thay đổi giá mẫu trong lần cập nhật giao diện.

## Cần xác nhận trên môi trường triển khai

Đã nâng cấp Neon anh Trí ngày 03/12/2026: 13 poster, 7 video; đối chiếu giữ nguyên cả 161 gói và 12 yêu cầu tư vấn đang có. Tên, hotline, email nhận tư vấn, địa chỉ, ảnh đại diện, QR, FAQ và menu cũ được bảo toàn. Bản sao lưu nội dung nằm trong backups/tri-layout-2026-12-1796273191043.json (ngoài Git), đồng thời lưu trong site_migrations.

Upload Blob và gửi email trong kiểm thử dùng mô phỏng; chưa gửi email thật hoặc tạo Vercel Preview trong lần cập nhật này.

Trên Preview riêng tư, chạy lệnh nâng cấp theo README, thử một ảnh thật và hai email kiểm thử, đối chiếu bản ghi/trạng thái trong admin. Khi đưa lên Production, dùng đúng DATABASE_URL và giữ file sao lưu do lệnh nâng cấp tạo ra. Email Đã gửi nghĩa là Resend chấp nhận và trả ID; lỗi thông báo cho chủ web được ghi log theo mã yêu cầu.
