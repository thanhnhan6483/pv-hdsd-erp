# PV HDSD ERP

Ứng dụng Next.js quản lý và hiển thị tài liệu hướng dẫn sử dụng phần mềm.
Dữ liệu chỉnh sửa được lưu cục bộ thành file JSON; không cần Laravel API hoặc MySQL.

## Chạy trên máy cục bộ

```powershell
npm ci
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Trong môi trường development,
đăng nhập quản trị bằng `admin` / `admin123`.

Có thể đổi tài khoản cục bộ bằng các biến môi trường `LOCAL_ADMIN_USERNAME` và
`LOCAL_ADMIN_PASSWORD` trong `.env.local`. Khi chạy ngoài môi trường development,
cần cấu hình cả hai biến này; ứng dụng không dùng tài khoản mặc định.

## Lưu trữ

- Dữ liệu đơn vị, menu và bài viết chỉnh sửa được ghi trong `data/local/`.
- Dữ liệu mẫu gốc trong `data/` được giữ nguyên; dùng chức năng **Khôi phục dữ liệu mẫu**
  để xóa các thay đổi cục bộ và quay về dữ liệu ban đầu.
- Ảnh và file tải lên được lưu trong `public/uploads/`.
- Dữ liệu cục bộ không tự đồng bộ giữa nhiều máy; dùng trang **Nhập / Xuất dữ liệu**
  để sao lưu hoặc chuyển dữ liệu.
