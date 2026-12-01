# Xác thực & Quản lý tài khoản

## Những gì đã làm

Phần xác thực, phân quyền và quản lý tài khoản (khách hàng, nhân viên) đã xong ở cả backend và frontend. Giao diện theo palette.docx. Backend đã refactor và qua 73 ca test tự động.

| Phần | Nội dung | File chính |
| --- | --- | --- |
| Xác thực JWT | Token hạn 1 ngày (30 ngày khi chọn "Ghi nhớ đăng nhập"). Đăng xuất, đổi mật khẩu, khóa tài khoản hay đổi quyền đều làm token cũ hết hiệu lực ngay (cột TokenVersion) | `middleware/auth.js` |
| Phân quyền | 3 vai trò: Admin, Lễ tân (Staff), Khách hàng. Quyền luôn đọc từ database, không tin vào token. Lễ tân chỉ thao tác với tài khoản khách hàng | `middleware/auth.js`, `routes/userRoutes.js` |
| Đăng ký, đăng nhập, đăng xuất | Đăng nhập bằng tên đăng nhập, email hoặc số điện thoại. Sai 5 lần thì khóa 15 phút. Khách tự đăng ký xong được đăng nhập luôn. Khi chạy dev có nút đăng nhập demo | `controllers/authController.js` |
| Quên mật khẩu | Gửi mã OTP 6 số (hiệu lực 5 phút, sai tối đa 5 lần) và link đặt lại (hiệu lực 15 phút) qua email. Luôn trả cùng một câu, để không lộ tài khoản có tồn tại hay không | `controllers/authController.js`, `utils/mailer.js` |
| Quản lý khách hàng và nhân viên | Danh sách, tìm kiếm, lọc theo trạng thái, thêm, sửa, khóa/mở khóa, cấp lại mật khẩu, xóa (chỉ Admin). Tài khoản mới nhận mật khẩu tạm qua email; không có email thì hiện cho lễ tân bàn giao | `controllers/userController.js`, `models/userModel.js` |
| Database | Migration 002: thêm cột Address, TokenVersion, LastLoginAt và bảng PasswordResets | `database/migrations/002_auth_accounts.sql` |
| Frontend | Nối API cho 5 trang và toàn bộ modal/drawer. Chặn route theo vai trò. Màu và font theo palette.docx | `pages/*`, `components/*`, `services/authService.js`, `services/userService.js` |

## Chạy hệ thống để test

Cần 3 thứ chạy cùng lúc: MySQL, backend (cổng 5000) và frontend (cổng 5173).

**Bước 1. MySQL bằng Docker** (bỏ qua nếu đã có MySQL hoặc XAMPP). Chạy lệnh rồi đợi khoảng 20 giây:

```bash
docker run -d --name hms-mysql -e MYSQL_ROOT_PASSWORD=123456 -p 3306:3306 mysql:8.4
```

**Bước 2. File `backend/.env`.** Sao chép từ `.env.example` rồi sửa 3 dòng:

```bash
DB_PASSWORD=123456
JWT_SECRET=chuoi-bi-mat-dai-it-nhat-32-ky-tu
SMTP_PASS=
```

`SMTP_PASS` phải để trống. Khi đó mọi email (mã OTP, link đặt lại mật khẩu, mật khẩu tạm) được in ra terminal backend, không cần Gmail thật. Nếu giữ giá trị mẫu, hệ thống sẽ thử gửi Gmail, gửi thất bại và bạn không lấy được mã OTP.

**Bước 3. Backend:**

```bash
cd backend
npm install
npm run db:setup    # tạo database, dữ liệu mẫu, chạy migration 002
npm run dev         # http://localhost:5000
```

**Bước 4. Frontend** (mở terminal khác):

```bash
cd frontend
npm install
npm run dev         # mở http://localhost:5173
```

Test xong thì xóa container bằng `docker rm -f hms-mysql`.

## Tài khoản mẫu

Mật khẩu của mọi tài khoản mẫu trùng với tên đăng nhập. Đăng nhập được bằng tên đăng nhập, email hoặc số điện thoại.

| Tên đăng nhập | Mật khẩu | Vai trò | Trạng thái | Email | SĐT | Sau đăng nhập vào |
| --- | --- | --- | --- | --- | --- | --- |
| `admin` | `admin` | Admin | Đang hoạt động | admin@hotel.com | 0901234567 | `/dashboard` |
| `letan1` | `letan1` | Lễ tân | Đang hoạt động | letan1@hotel.com | 0987654321 | `/bookings` |
| `letan2` | `letan2` | Lễ tân | Đang hoạt động | letan2@hotel.com | 0911112222 | `/bookings` |
| `letan4` | `letan4` | Lễ tân | Ngừng hoạt động | letan4@hotel.com | 0955556666 | Bị chặn |
| `khach_nguyenvana` | `khach_nguyenvana` | Khách hàng | Đang hoạt động | nva@gmail.com | 0912345678 | `/customer` |
| `khach_tranbinh` | `khach_tranbinh` | Khách hàng | Đang hoạt động | binhtran@gmail.com | 0901111111 | `/customer` |
| `khach_truongkhoa` | `khach_truongkhoa` | Khách hàng | Bị khóa | khoatruong@gmail.com | 0910101010 | Bị chặn |

## Kịch bản test

26 kịch bản chia 5 nhóm. Khi test, ghi Đạt hoặc Lỗi vào cột Kết quả. Muốn đăng nhập 2 tài khoản cùng lúc thì dùng cửa sổ ẩn danh, vì các tab thường dùng chung phiên đăng nhập.

### Đăng nhập và phân quyền

| Mã | Bước thực hiện | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- |
| DN-01 | Đăng nhập `admin` bằng tên đăng nhập, rồi bằng email `admin@hotel.com`, rồi bằng SĐT `0901234567` | Cả 3 cách đều vào `/dashboard`, sidebar đủ mọi mục | |
| DN-02 | Nhập sai mật khẩu 5 lần liên tiếp, thử thêm lần thứ 6 | 5 lần đầu báo "Sai tên đăng nhập hoặc mật khẩu". Lần 6 báo "Bạn thao tác quá nhiều lần…" | |
| DN-03 | Đăng nhập `khach_truongkhoa`, rồi `letan4` | Lần lượt báo "Tài khoản đã bị khóa…" và "Tài khoản đã ngừng hoạt động" | |
| DN-04 | Đăng nhập `letan1`, gõ `/staff` lên thanh địa chỉ. Đăng nhập khách, gõ `/customers` | Lễ tân bị đưa về `/bookings`, sidebar không có Tổng quan, Nhân viên, Khuyến mãi, Báo cáo, Cài đặt. Khách bị đưa về `/customer` | |
| DN-05 | Chưa đăng nhập, mở `/customers` rồi đăng nhập `admin` | Về `/login`, đăng nhập xong quay lại đúng `/customers` | |
| DN-06 | Bấm Đăng xuất, sau đó bấm nút Back của trình duyệt | Ở lại trang đăng nhập, không vào lại được trang quản trị | |
| DN-07 | Chạy `npm run dev`. Ở `/login`, bấm lần lượt Admin, Lễ tân, Khách hàng trong khung "Đăng nhập demo" | Đăng nhập luôn, vào đúng `/dashboard`, `/bookings`, `/customer`. Bản `npm run build` không có khung này | |

### Đăng ký

| Mã | Bước thực hiện | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- |
| DK-01 | Ở `/register`, điền đủ thông tin, mật khẩu từ 8 ký tự | Báo đăng ký thành công, tự đăng nhập và chuyển tới `/customer` | |
| DK-02 | Nhập mật khẩu 7 ký tự, hoặc mật khẩu xác nhận không khớp | Báo lỗi, không tạo tài khoản | |
| DK-03 | Đăng ký với SĐT `0912345678` (đã có người dùng) | Báo "Số điện thoại đã được sử dụng" | |

### Quên mật khẩu

| Mã | Bước thực hiện | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- |
| QM-01 | Ở `/forgot-password`, nhập `nva@gmail.com` | Sang bước 2. Terminal backend in email có mã OTP 6 số và một link | |
| QM-02 | Nhập sai OTP một lần, sau đó nhập đúng và đặt mật khẩu mới | Lần sai báo "còn 4 lần thử". Lần đúng: đặt được mật khẩu mới, về `/login`. Mật khẩu cũ hết tác dụng | |
| QM-03 | Gửi mã mới (chờ hết 60 giây), mở link `…?token=…` in trong terminal | Nhảy thẳng tới bước 3 "Mật khẩu mới" | |
| QM-04 | Nhập một email không tồn tại | Vẫn báo đã gửi, y hệt tài khoản thật. Terminal không in email nào | |

### Quản lý khách hàng (`/customers`, Admin hoặc Lễ tân)

| Mã | Bước thực hiện | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- |
| KH-01 | Gõ tên, SĐT hoặc CCCD vào ô tìm kiếm. Chọn bộ lọc Trạng thái | Danh sách lọc đúng sau khoảng 0,3 giây. 4 thẻ thống kê không đổi | |
| KH-02 | Thêm khách không có email | Hiện hộp "Thông tin đăng nhập" (tên đăng nhập = SĐT, kèm mật khẩu tạm). Đăng nhập được bằng mật khẩu tạm | |
| KH-03 | Thêm khách có email | Terminal in email có mật khẩu tạm và link cài đặt mật khẩu (72 giờ). SMTP đang tắt nên hộp mật khẩu tạm vẫn hiện | |
| KH-04 | Sửa hồ sơ, đổi SĐT trùng với khách khác. Sau đó sửa hợp lệ | Lần đầu báo "Số điện thoại đã được sử dụng". Lần sau báo cập nhật thành công | |
| KH-05 | Đăng nhập `khach_tranbinh` ở cửa sổ ẩn danh. Ở cửa sổ admin, khóa khách này | Badge "Bị khóa". Bên ẩn danh, thao tác tiếp bị đưa về `/login`, đăng nhập lại bị từ chối. Mở khóa thì đăng nhập lại được | |
| KH-06 | Mở drawer chi tiết, bấm "Cấp lại mật khẩu" | Hiện mật khẩu tạm mới. Mật khẩu cũ hết tác dụng | |
| KH-07 | Admin xóa `khach_nguyenvana` (đã có đặt phòng), rồi xóa khách vừa tạo ở KH-02. Đăng nhập lễ tân, mở drawer | Lần đầu báo không thể xóa, lần sau xóa được. Lễ tân không có nút Xóa | |
| KH-08 | Xem bảng danh sách khách hàng | Ô khách hàng có tên và `@tên đăng nhập`. Cột Liên hệ có SĐT và email (không có thì "Chưa có email"). CCCD che số | |

### Quản lý nhân viên (`/staff`, chỉ Admin)

| Mã | Bước thực hiện | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- |
| NV-01 | Thêm nhân viên (email bắt buộc) | Tên đăng nhập = phần trước dấu @ của email. Hiện mật khẩu tạm | |
| NV-02 | Đăng nhập `letan2` ở cửa sổ ẩn danh. Admin sửa `letan2`, đổi vai trò thành Quản trị viên | Phiên bên ẩn danh bị kết thúc ở lần thao tác tiếp theo | |
| NV-03 | Xem dòng của chính tài khoản admin, mở modal sửa | Nút khóa bị mờ. Ô Vai trò và Trạng thái bị khóa | |
| NV-04 | Xem bảng danh sách nhân viên | Có cột CCCD / Hộ chiếu, che số (`********4321`). Chưa có CCCD thì hiện "—" | |
| NV-04 | Khóa `letan1`, rồi mở khóa | Badge đổi đúng. Khi bị khóa, `letan1` không đăng nhập được | |