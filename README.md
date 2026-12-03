# Website Viettel Đồng Nai

Landing page hiện có dùng HTML/CSS/JS và Vercel Functions (Node.js 22). Neon lưu nội dung, phiên quản trị và yêu cầu tư vấn. Trang quản trị có một tài khoản dùng biến môi trường.

## Khởi tạo và chạy

1. Cài Node.js 22, chạy `npm ci`.
2. Tạo Neon Postgres và đặt connection string vào `DATABASE_URL` trong `.env.local` theo [.env.example](.env.example). Chạy `npm run db:init`. Lệnh có thể chạy lại vì chỉ thêm mục nội dung còn thiếu.
3. Tạo tên đăng nhập `ADMIN_USERNAME`. Sinh `ADMIN_PASSWORD_HASH` bằng `npm run admin:hash`. Gõ mật khẩu 12–200 ký tự trên terminal riêng, nhấn Enter rồi kết thúc stdin bằng Ctrl+Z và Enter trên Windows, hoặc Ctrl+D trên macOS/Linux. Chép **chuỗi hash** vào biến môi trường. Terminal có thể hiện ký tự nhập trong bước này.
4. Tạo **Public** Blob store và nối với dự án Vercel. Đặt `BLOB_READ_WRITE_TOKEN` nếu chạy upload ở máy local. Admin nhận ảnh JPG, PNG hoặc WebP tối đa 10 MB, tạo bản WebP rồi gửi thẳng lên Blob qua link tải có hạn. Banner được tạo WebP rộng tối đa 1600 px và 768 px, giữ tỷ lệ ảnh.
5. Để gửi email, xác minh domain gửi trong Resend và đặt `RESEND_API_KEY`, `RESEND_FROM_EMAIL`. Khách nhận email xác nhận. Địa chỉ **Admin → Liên hệ → Thông tin liên hệ → Email nhận tư vấn** nhận email thông báo kèm thông tin khách điền. **Email hiển thị trên website** là trường riêng.
6. Chạy `npm run build`, rồi `npm run dev`. Mở `http://127.0.0.1:3000/` và `/admin`. Trang công khai có nội dung khởi tạo dự phòng khi Neon chưa kết nối. Form yêu cầu kết nối Neon.

## Tạo Vercel Preview riêng tư

1. Đưa thư mục mã nguồn hiện tại lên repo riêng và import repo đó vào Vercel. Dùng cấu hình trong `vercel.json` và Node.js 22. Cấu hình build phân phối web từ `dist` và triển khai các hàm trong `api`.
2. Trong **Settings → Deployment Protection**, bật **Standard Protection / Vercel Authentication** cho các deployment Preview. Chỉ cấp quyền cho tài khoản Vercel được phép mở bản xem trước. Quyền xem Preview độc lập với tài khoản `/admin`.
3. Tạo nhánh Neon riêng cho Preview. Đặt các biến theo `.env.example` trong phạm vi **Preview**. Nối Blob store với môi trường đó. Dùng connection string Preview để chạy `npm run db:init` trước khi thử các form.
4. Push lên nhánh thử nghiệm để Vercel tạo Preview. Mở URL ở cửa sổ đăng xuất để xác nhận Vercel chặn truy cập, sau đó mở bằng tài khoản được cấp quyền và thử `/admin`.
5. Với Resend, dùng domain gửi đã xác minh và địa chỉ người nhận thử nghiệm mà bạn kiểm soát. Để trống biến Resend nếu chỉ cần thử trạng thái **Chưa cấu hình email**.

[Vercel Deployment Protection](https://vercel.com/docs/deployment-protection) · [Vercel Blob](https://vercel.com/docs/vercel-blob) · [Neon](https://neon.com/docs/serverless/serverless-driver) · [Resend](https://resend.com/docs/api-reference/emails/send-email)

## Nâng cấp giao diện anh Trí tháng 12/2026

Bản này dùng giao diện tĩnh mới: logo kèm slogan, bốn nút trở về vị trí trước, 13 poster, 7 video, 11 nhu cầu và ảnh áo đỏ tại phần liên hệ. FAQ mặc định ẩn, vẫn bật lại được. Cả form chính và popup bắt buộc số điện thoại và email. Không thêm biến môi trường.

Với database đang dùng, đặt `DATABASE_URL` của **nhánh Neon kiểm thử** trong `.env.local`, rồi chạy:

```sh
npm ci
npm run db:init
npm run db:upgrade-layout
npm run db:upgrade-layout -- --apply
npm run build
npm run dev
```

`db:init` chỉ thêm dữ liệu thiếu. `db:upgrade-layout` mặc định chỉ in các phần sắp thay đổi; `--apply` mới ghi database. Lệnh tạo bản sao lưu vào `backups/` và lưu dấu phiên bản trong `site_migrations`. Nếu có admin sửa trong lúc nâng cấp, transaction bị hủy; chạy lại để lấy bản xem trước mới. Chạy lại sau khi thành công sẽ giữ các chỉnh sửa sau nâng cấp.

Nâng cấp áp dụng chữ/ảnh mới cho các mục mẫu, giữ mục tự thêm ở cuối danh sách và trạng thái ẩn của từng mục. Giá, mã gói, link đăng ký, danh sách yêu cầu và tài khoản admin được giữ nguyên. Hotline, tên, địa chỉ, QR và email nhận tư vấn đang lưu cũng được giữ; email **hiển thị** chuyển thành `tritd3@viettel.com.vn`. Nghiệm thu Preview rồi chạy cùng lệnh trên database Production trước khi đưa bản nâng cấp vào sử dụng.

Ba poster TV360/Home Camera/Tendoo vận tải và video TAMMI đã thêm thủ công bằng UUID được ghép với mục mẫu tương ứng khi nhãn khớp duy nhất; giữ trạng thái ẩn và tránh tạo bản trùng. Các mục tự thêm khác vẫn được giữ nguyên.

Khôi phục bằng đúng tên file mà lệnh nâng cấp đã in:

```sh
npm run db:upgrade-layout -- --restore=backups/ten-file-sao-luu.json --apply
```

Khôi phục trả **các phần đã nâng cấp** về bản sao lưu, gồm cả chỉnh sửa mới hơn trên những phần đó. Giá và yêu cầu tư vấn không bị khôi phục. Dùng lại bản code trước nếu muốn quay về cả giao diện cũ. Thư mục `backups/` được loại khỏi Git và Vercel.

Kiểm thử không dùng dịch vụ thật:

```sh
npm test
npm run build
npm run test:browser
```

Kiểm thử dùng PostgreSQL cục bộ qua PGlite, mô phỏng giao thức Neon, Resend và link Blob. Browser test dùng Chrome tại đường dẫn mặc định của Windows; máy khác đặt `CHROME_PATH`. Ảnh kiểm tra và báo cáo được ghi trong `test-results/`.

## Nghiệm thu

Trang quản trị gồm **Liên hệ**, **Ảnh & poster**, **Gói cước**, **Dịch vụ**, **Yêu cầu tư vấn**, **FAQ**, **Video** và **Trang khách**.

Trong mục **Video**, có thể thêm nhiều clip, sắp xếp và bỏ chọn **Hiển thị** để ẩn. Ô **Link video** nhận link YouTube, ID YouTube hoặc đường dẫn MP4.

Trong **Trang khách**, có thể bật/tắt toàn bộ khu Poster, Góc khám phá và FAQ. Khối nội dung mới gồm tiêu đề, nội dung và ảnh tùy chọn, hiển thị trước phần đăng ký tư vấn. Các tùy chỉnh mới được lưu khi xuất bản lần đầu, kể cả trên database đã khởi tạo.

Trong **Trang khách**, chọn riêng đầu trang, giới thiệu dịch vụ/poster, video, liên hệ/form hoặc lời cảm ơn. Mỗi phần có nút **Lưu và xuất bản** riêng. Trong **Dịch vụ**, chọn dịch vụ có sẵn để sửa/ẩn hoặc chọn dịch vụ tự thêm để tạo trang riêng.

Trong **Liên hệ**, ba phần thông tin, logo/ảnh và chữ chạy có nút lưu riêng. Chọn file để thay logo, ảnh đại diện, ảnh liên hệ hoặc QR. Ô **Nội dung chữ chạy** là phần chữ đứng sau tên đơn vị, địa chỉ và hotline tự lấy từ thông tin liên hệ. Trong các danh sách nội dung, **Xóa** loại mục khỏi danh sách sau khi bấm **Lưu và xuất bản**. Bỏ chọn **Hiển thị** để ẩn và có thể bật lại sau. Poster có công tắc ghép logo; ảnh hoàn chỉnh đã có logo có thể tắt công tắc này. Video có thể chọn hành động mở form hoặc QR TAMMI.

Dùng [bảng phạm vi và nghiệm thu](PHAM-VI-QUAN-TRI.md) để đối chiếu từng mục. Trong Gói cước, chọn dịch vụ trước khi thêm hay sắp xếp. Thứ tự áp dụng trong nhóm đang hiển thị ở bảng giá. Trong Yêu cầu tư vấn, trạng thái xử lý độc lập với kết quả gửi email. **Đã gửi** nghĩa là Resend đã nhận yêu cầu và trả ID.

Trong danh sách yêu cầu, cột **Email xác nhận** theo dõi email gửi cho khách. Lỗi gửi thông báo cho chủ web được ghi vào log Vercel theo mã yêu cầu.

Việc sửa giá và nội dung được xuất bản khi bấm **Lưu và xuất bản**. Tải ảnh lên trước, sau đó bấm lưu để áp dụng URL mới. Liên kết hình ảnh dùng Blob công khai để trình duyệt tải được. Chỉ tải tài sản dùng cho website.
