# Quy trình cập nhật GitHub

Sau mỗi yêu cầu chỉnh sửa mã nguồn hoàn tất, trừ khi người dùng yêu cầu khác, Codex tự động thực hiện các bước sau mà không cần hỏi lại.

1. Kiểm tra thay đổi, chạy `npm run build`, `npm test` và kiểm tra chức năng liên quan. Sửa lỗi do thay đổi gây ra trước khi đẩy.
2. Chỉ commit những thay đổi thuộc yêu cầu. Không đưa thông tin bí mật hoặc chỉnh sửa không liên quan vào commit.
3. Khi kiểm tra đạt, đẩy lên nhánh main của tritd3-wq/web-ban-hang- bằng `git push origin HEAD:refs/heads/main`. Không dùng force push.
4. Đối chiếu commit với GitHub và gửi liên kết commit cho người dùng. Nếu bị chặn, báo rõ nguyên nhân và trạng thái thực tế.
