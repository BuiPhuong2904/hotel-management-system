# Grand Hotel — Hệ thống Quản lý Khách sạn (Hotel Management System)

> Đồ án môn **Nhập môn Công nghệ Phần mềm (SE104)**  
> **Trường Đại học Công nghệ Thông tin — ĐHQG TP.HCM (UIT - VNUHCM)**

**Grand Hotel** là hệ thống quản lý vận hành khách sạn toàn diện theo mô hình Client–Server, hỗ trợ đầy đủ 3 vai trò (**Khách hàng**, **Lễ tân**, **Quản trị viên**). Hệ thống tự động hóa toàn bộ vòng đời lưu trú: từ tìm kiếm và đặt phòng trực tuyến, kiểm tra trùng lịch phòng, quản lý lịch phòng dạng Timeline, check-in/check-out, ghi nhận dịch vụ phát sinh, lập hóa đơn tính thuế VAT & phụ thu động từ cấu hình hệ thống, xuất file PDF và gửi email tự động, cho đến thống kê doanh thu trực quan.

---

## Mục lục

1. [Tổng quan tính năng theo vai trò](#1-tổng-quan-tính-năng-theo-vai-trò)
2. [Điểm nổi bật về nghiệp vụ & kỹ thuật](#2-điểm-nổi-bật-về-nghiệp-vụ--kỹ-thuật)
3. [Kiến trúc & Công nghệ sử dụng](#3-kiến-trúc--công-nghệ-sử-dụng)
4. [Phân công thành viên & Phân hệ](#4-phân-công-thành-viên--phân-hệ)
5. [Cấu trúc thư mục dự án](#5-cấu-trúc-thư-mục-dự-án)
6. [Tổng quan Cơ sở dữ liệu & API](#6-tổng-quan-cơ-sở-dữ-liệu--api)
7. [Hướng dẫn cài đặt & Khởi chạy](#7-hướng-dẫn-cài-đặt--khởi-chạy)
8. [Tài khoản Demo & Kịch bản trải nghiệm](#8-tài-khoản-demo--kịch-bản-trải-nghiệm)
9. [Kiểm thử & Đảm bảo chất lượng (QA)](#9-kiểm-thử--đảm-bảo-chất-lượng-qa)

---

## 1. Tổng quan tính năng theo vai trò

### Cổng Khách hàng (Customer Portal)
- **Trang chủ & Khám phá (`/`)**: Giới thiệu khách sạn, tiện ích, hạng phòng nổi bật và thanh tìm kiếm phòng trống theo ngày nhận/trả và số lượng khách.
- **Tìm kiếm & Đặt phòng trực tuyến (`/rooms`, `/booking-info`, `/booking-confirm`, `/booking-success`)**:
  - Lọc phòng trống thực tế theo khoảng ngày và hạng phòng.
  - Xem chi tiết hạng phòng, đơn giá, sức chứa tối đa.
  - Áp dụng mã khuyến mãi (tự động kiểm tra hiệu lực, thời hạn, trạng thái và tính số tiền giảm).
  - Xác nhận thông tin đại diện và đặt cọc trực tuyến.
- **Lịch sử đặt phòng (`/my-bookings`)**: Theo dõi trạng thái đơn (`Pending`, `Confirmed`, `CheckedIn`, `Completed`, `Cancelled`), xem chi tiết và hủy đơn khi đủ điều kiện.
- **Hồ sơ cá nhân (`/profile`)**: Xem, cập nhật thông tin cá nhân (Họ tên, SĐT, Email) và đổi mật khẩu tài khoản đang đăng nhập.
- **Xác thực (`/login`, `/register`, `/forgot-password`)**: Đăng ký tài khoản mới, đăng nhập JWT và khôi phục mật khẩu bằng mã OTP gửi qua email thật.
- **Trợ lý AI tư vấn 24/7 (Chatbot AI)**: Tích hợp Google Gemini (Flash) hỗ trợ khách hàng hỏi đáp trực tiếp về giá phòng, tình trạng phòng trống, dịch vụ và quy định khách sạn ngay trên các trang Cổng Khách hàng.
- **Đa ngôn ngữ (VI | EN)**: Chuyển đổi trực tiếp giao diện Tiếng Việt / Tiếng Anh trên toàn bộ Cổng Khách hàng, tự động lưu lựa chọn qua `localStorage` và đồng bộ định dạng tiền tệ (`VNĐ` / `VND`).

### Phân hệ Lễ tân (Staff / Reception)
- **Quản lý đặt phòng & Lịch phòng Timeline (`/bookings`)**:
  - Xem sơ đồ lịch phòng trực quan theo từng phòng và từng ngày (phân màu theo trạng thái: Đang lưu trú, Đã xác nhận, Chờ xác nhận, Đang dọn, Bảo trì, Đã hủy).
  - Tạo đơn đặt phòng trực tiếp tại quầy (Direct Booking).
  - Xác nhận tiền cọc (`Confirm Deposit`), cập nhật danh sách khách lưu trú đi kèm (Họ tên, CCCD/Passport), chỉnh sửa thông tin đơn và hủy đơn.
  - Xử lý nhận phòng (`Check-in`) tự động chuyển trạng thái phòng sang `Occupied`.
- **Ghi nhận dịch vụ phát sinh (`/service-usage`)**: Gắn các dịch vụ sử dụng thêm (nước uống, giặt ủi, ăn uống, đưa đón...) vào đúng phòng/booking đang lưu trú, cập nhật số lượng hoặc hủy dịch vụ.
- **Hóa đơn & Thanh toán (`/invoices`)**:
  - Xem trước (Preview) và lập hóa đơn tự động tổng hợp từ: **Tiền phòng + Phụ thu + Dịch vụ phát sinh − Khuyến mãi + Thuế VAT − Tiền cọc**.
  - Ghi nhận thanh toán (`Paid`), tự động hoàn tất đơn (`Completed`) và chuyển phòng sang trạng thái `Cleaning`.
  - Xuất hóa đơn định dạng **PDF (VAT)** và gửi hóa đơn đính kèm qua email cho khách hàng.

### Phân hệ Quản trị viên (Admin)
- **Tổng quan hệ thống (`/dashboard`)**: Theo dõi KPI thời gian thực (Tổng doanh thu, số lượng booking, tỷ lệ lấp đầy phòng, danh sách khách check-in/check-out trong ngày).
- **Báo cáo & Thống kê (`/reports`)**: Lọc báo cáo doanh thu theo khoảng thời gian, biểu đồ doanh thu theo hạng phòng/dịch vụ và tỷ lệ hủy phòng.
- **Quản lý phòng & Hạng phòng (`/room-management`)**: CRUD Hạng phòng (đơn giá, sức chứa chuẩn/tối đa), CRUD Phòng và chuyển đổi trạng thái phòng (`Available`, `Occupied`, `Cleaning`, `Maintenance`).
- **Quản lý khuyến mãi (`/promotions`)**: CRUD mã giảm giá, cấu hình phần trăm giảm, mức giảm tối đa, hạn mức lượt dùng, thời gian áp dụng và Tạm ngưng/Kích hoạt mã.
- **Quản lý dịch vụ (`/services`)**: CRUD danh mục dịch vụ khách sạn (tên, phân loại, đơn giá, đơn vị tính, trạng thái kinh doanh).
- **Quản lý Khách hàng & Nhân viên (`/customers`, `/staff`)**: Tìm kiếm, lọc theo trạng thái, thêm/sửa hồ sơ và Khóa/Mở khóa tài khoản.
- **Cấu hình hệ thống (`/settings`)**: Tùy chỉnh thông tin khách sạn, múi giờ vận hành, giờ check-in/check-out tiêu chuẩn, tỷ lệ đặt cọc tối thiểu, tỷ lệ phụ thu (check-in sớm, check-out trễ, khách thứ 3, hệ số khách nước ngoài) và thuế suất GTGT (VAT).

---

## 2. Điểm nổi bật về nghiệp vụ & kỹ thuật

- **Phân quyền chặt chẽ (RBAC & JWT):** Middleware xác thực JWT kèm `TokenVersion` hỗ trợ thu hồi phiên khi đăng xuất/đổi mật khẩu; bảo vệ toàn bộ route ở cả Backend lẫn Frontend (`ProtectedRoute`). Tài khoản bị khóa bị từ chối đăng nhập (`403`).
- **Chống đặt trùng lịch (Double Booking Prevention):** Kiểm tra xung đột thời gian trên cùng một phòng theo khoảng nửa mở; các yêu cầu đặt trùng bị chặn với mã `409 Conflict`.
- **Tính tiền & Thuế động từ Database:** Toàn bộ logic tính hóa đơn (`invoiceCalc.js`) đọc trực tiếp tỷ lệ thuế VAT, phụ thu check-in sớm/check-out trễ, phụ thu khách thứ 3 từ bảng `Settings` thay vì ghi cứng (hardcode).
- **Ràng buộc toàn vẹn dữ liệu:**
  - Chặn hủy đơn đã `CheckedIn` hoặc `Completed` (`409`).
  - Chặn xóa phòng, hạng phòng hoặc dịch vụ đang có lịch sử booking/sử dụng (`409`), không gây lỗi `500`.
  - Chặn mã khuyến mãi không tồn tại, đang tạm ngưng (`Inactive`) hoặc hết hạn (`400`).
- **Tự động hóa PDF & Email SMTP:** Sinh hóa đơn VAT định dạng PDF trực tiếp từ backend (`invoicePdf.js`) và gửi email thật qua Nodemailer (hóa đơn PDF & mã OTP quên mật khẩu).

---

## 3. Kiến trúc & Công nghệ sử dụng

| Tầng | Công nghệ / Thư viện | Vai trò |
|---|---|---|
| **Frontend** | React, Vite, React Router | Xây dựng SPA, điều hướng và bảo vệ route theo vai trò |
| **UI / Styling** | Tailwind CSS, React Icons | Hệ thống thiết kế thống nhất, responsive (hỗ trợ tốt desktop 1440px) |
| **Backend** | Node.js, Express.js | RESTful API (`/api/v1/...`), xử lý nghiệp vụ và phân quyền |
| **Bảo mật** | JSON Web Token (`jsonwebtoken`), `bcryptjs` | Mã hóa mật khẩu, xác thực phiên và kiểm soát quyền truy cập |
| **Cơ sở dữ liệu** | MySQL (`mysql2/promise`) | Lưu trữ dữ liệu quan hệ, transaction an toàn và SQL migrations |
| **Tài liệu & Mail** | PDF Generator, Nodemailer (SMTP) | Xuất hóa đơn PDF và gửi email tự động |
| **Kiểm thử** | Node Test Runner, ESLint, Playwright | Unit test backend, kiểm tra lint/build và E2E regression test |
| **AI / Chatbot** | Google Gemini API (Gemini Flash) | Trợ lý ảo tư vấn phòng, giá và dịch vụ khách sạn theo dữ liệu thực tế |

---

## 4. Phân công thành viên & Phân hệ

| Thành viên | Phân hệ phụ trách | Trạng thái |
|---|---|---|
| **Công Thảo** | Authentication & User Management (JWT, RBAC, Quên mật khẩu OTP, CRUD Khách hàng & Nhân viên, Khóa/Mở khóa tài khoản) | Hoàn thành |
| **Hải Đăng** | Room Management & System Configuration (CRUD Phòng & Hạng phòng, Quản lý Khuyến mãi, Cấu hình hệ thống `Settings`) | Hoàn thành |
| **Thanh Mai** | Booking & Reception Management (Đặt phòng trực tiếp/trực tuyến, Lịch Timeline, Check-in/Check-out, Khách lưu trú, Hóa đơn VAT động, PDF & Email) | Hoàn thành |
| **Tuyết Nhi** | Service Management (CRUD Danh mục dịch vụ, Dịch vụ phát sinh theo phòng/booking, Chatbot AI tư vấn) | Hoàn thành |
| **Bích Phương** | Dashboard, Reporting & Customer Portal (Dashboard KPI, Báo cáo doanh thu, Trang chủ khách hàng, Tìm & Đặt phòng online, Lịch sử đặt phòng, Hồ sơ `/profile`, đa ngôn ngữ VI/EN) | Hoàn thành |

---

## 5. Cấu trúc thư mục dự án

```text
hotel-management-system/
├── backend/
│   ├── config/
│   │   └── db.js                  # Kết nối MySQL Pool (mysql2/promise)
│   ├── controllers/               # Xử lý nghiệp vụ theo từng phân hệ
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── roomController.js
│   │   ├── roomTypeController.js
│   │   ├── promotionController.js
│   │   ├── settingController.js
│   │   ├── bookingController.js
│   │   ├── receptionController.js
│   │   ├── invoiceController.js
│   │   ├── invoiceDocController.js
│   │   ├── serviceController.js
│   │   ├── serviceUsageController.js
│   │   └── reportController.js
│   ├── middleware/
│   │   └── auth.js                # Xác thực JWT & phân quyền RBAC
│   ├── models/                    # Tầng truy vấn MySQL
│   ├── routes/                    # Định nghĩa REST API (/api/v1/...)
│   ├── scripts/
│   │   └── setupDb.js             # Script khởi tạo schema & chạy migrations
│   ├── tests/                     # Unit tests & Integration tests
│   ├── utils/                     # bookingRules, pricing, invoiceCalc, invoicePdf, mailer, promotion...
│   ├── server.js                  # Entry point Express server
│   └── package.json
├── database/
│   ├── Hotel_Management.sql       # Schema chính & dữ liệu mẫu (seed)
│   └── migrations/                # Các file SQL migration bổ sung
└── frontend/
    ├── src/
    │   ├── components/            # Modal, Drawer, Sidebar, CustomerNavbar, LanguageToggle, ProtectedRoute...
    │   ├── context/               # LanguageContext (quản lý chuyển đổi ngôn ngữ VI/EN)
    │   ├── pages/                 # Các trang Admin, Lễ tân và Customer Portal
    │   ├── services/              # Tầng gọi API (apiClient, authService, bookingService, invoiceService...)
    │   ├── utils/                 # Quản lý phiên đăng nhập (auth.js) & hàm định dạng
    │   ├── App.jsx                # Khai báo toàn bộ route & phân quyền FE
    │   └── main.jsx
    └── package.json
```

---

## 6. Tổng quan Cơ sở dữ liệu & API

### Các bảng dữ liệu chính (MySQL)
- **Người dùng & Xác thực:** `Users` (hỗ trợ `Role`: `Admin` / `Staff` / `Customer`, `Status`: `Active` / `Locked`, `TokenVersion`, `LastLoginAt`).
- **Phòng & Cấu hình:** `RoomTypes`, `Rooms`, `Promotions`, `Settings`.
- **Đặt phòng & Lưu trú:** `Bookings`, `BookingDetails`, `RoomGuests`.
- **Dịch vụ & Hóa đơn:** `Services`, `ServiceUsages`, `Invoices`.
- **Quản lý phiên bản DB:** `schema_migrations`.

### Nhóm API chính (`/api/v1`)
| Tiền tố | Mô tả chức năng |
|---|---|
| `/api/v1/auth` | Đăng nhập, đăng ký, đăng xuất, lấy thông tin phiên (`/me`), quên mật khẩu & xác thực OTP |
| `/api/v1/users` | CRUD Nhân viên/Khách hàng, khóa/mở khóa tài khoản, tự cập nhật hồ sơ (`/me`) & đổi mật khẩu (`/me/password`) |
| `/api/v1/room-types` | CRUD Hạng phòng |
| `/api/v1/rooms` | CRUD Phòng, lọc phòng trống theo ngày, cập nhật trạng thái phòng |
| `/api/v1/promotions` | CRUD Khuyến mãi, kiểm tra điều kiện áp dụng, tạm ngưng/kích hoạt |
| `/api/v1/settings` | Đọc và cập nhật cấu hình vận hành khách sạn (VAT, phụ thu, giờ check-in/out...) |
| `/api/v1/bookings` | Đặt phòng online/trực tiếp, xem danh sách/lịch sử, xác nhận cọc, check-in, quản lý khách lưu trú, hủy đơn |
| `/api/v1/services` | CRUD Danh mục dịch vụ |
| `/api/v1/service-usages` | Ghi nhận, cập nhật và hủy dịch vụ phát sinh theo booking/phòng |
| `/api/v1/invoices` | Preview hóa đơn, lập hóa đơn & thanh toán, xuất file PDF, gửi email hóa đơn |
| `/api/v1/dashboard` & `/api/v1/reports` | Thống kê KPI tổng quan và báo cáo doanh thu chi tiết |
| `/api/v1/chatbot` | Endpoint công khai xử lý hội thoại với Trợ lý AI Grand Hotel (Gemini) |

---

## 7. Hướng dẫn cài đặt & Khởi chạy

### Bước 1: Yêu cầu môi trường
- **Node.js** phiên bản `>= 18.x`
- **npm** phiên bản `>= 9.x`
- **MySQL Server** phiên bản `>= 8.0`

### Bước 2: Clone mã nguồn và cài đặt thư viện
```bash
git clone https://github.com/BuiPhuong2904/hotel-management-system.git
cd hotel-management-system

# Cài đặt thư viện cho Backend và Frontend
npm --prefix backend install
npm --prefix frontend install
```

### Bước 3: Cấu hình biến môi trường (`backend/.env`)
Tạo file `backend/.env` với các thông số tương ứng máy của bạn:

```env
# Cổng chạy Backend
PORT=5000

# Cấu hình MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=Hotel_Management

# Khóa bí mật ký JWT (nên dùng chuỗi dài, ngẫu nhiên)
JWT_SECRET=your_super_secret_jwt_key

# Cấu hình SMTP (tùy chọn — bắt buộc nếu muốn test gửi OTP & hóa đơn PDF qua email thật)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_gmail_app_password

# Cấu hình Google Gemini (cho tính năng Chatbot AI)
GEMINI_API_KEY=your_gemini_api_key
```

### Bước 4: Khởi tạo cơ sở dữ liệu
Chạy lệnh thiết lập tự động để tạo database `Hotel_Management`, nạp dữ liệu mẫu và chạy toàn bộ file trong `database/migrations/`:

```bash
npm --prefix backend run db:setup
```

*(Hoặc bạn có thể import thủ công `database/Hotel_Management.sql` bằng MySQL Workbench / phpMyAdmin rồi chạy lần lượt các file trong `database/migrations/`.)*

### Bước 5: Khởi chạy ứng dụng
Mở **2 cửa sổ terminal riêng biệt** tại thư mục gốc:

```bash
# Terminal 1 — Khởi chạy Backend (mặc định: http://localhost:5000)
npm --prefix backend run dev

# Terminal 2 — Khởi chạy Frontend (mặc định: http://localhost:5173)
npm --prefix frontend run dev
```

Truy cập trình duyệt tại địa chỉ: **`http://localhost:5173`**

---

## 8. Tài khoản Demo & Kịch bản trải nghiệm

### Danh sách tài khoản mẫu (Seed Data)

| Vai trò | Tên đăng nhập | Mật khẩu | Trang mặc định sau đăng nhập |
|---|---|---|---|
| **Admin** | `admin` | `admin` | `/dashboard` |
| **Lễ tân (Staff)** | `letan1` | `letan1` | `/bookings` |
| **Khách hàng (Customer)** | `khach_nguyenvana` | `khach_nguyenvana` | `/` |

### Luồng trải nghiệm đầy đủ xuyên suốt 3 vai trò
1. **Khách hàng (`khach_nguyenvana`)**: Đăng nhập → Tìm phòng trống theo ngày tại `/rooms` → Chọn phòng → Áp mã khuyến mãi đang hoạt động (ví dụ `VIP10`) → Đặt phòng & thanh toán cọc → Xem đơn tại `/my-bookings` và kiểm tra hồ sơ tại `/profile`.
2. **Lễ tân (`letan1`)**: Đăng nhập → Mở `/bookings` xem lịch Timeline → Cập nhật hồ sơ khách lưu trú & bấm **Nhận phòng (Check-in)** → Sang `/service-usage` ghi nhận thêm dịch vụ phát sinh cho phòng đang ở → Sang `/invoices` bấm **Lập hóa đơn**, kiểm tra bảng tính tự động (Phòng + Dịch vụ + Phụ thu − Khuyến mãi + VAT − Cọc) → Thanh toán & tải file **PDF hóa đơn**.
3. **Admin (`admin`)**: Đăng nhập → Kiểm tra doanh thu vừa tăng trực tiếp trên `/dashboard` và `/reports` → Trải nghiệm cấu hình VAT/phụ thu tại `/settings`, quản lý phòng tại `/room-management`, khuyến mãi tại `/promotions` và tài khoản tại `/customers`, `/staff`.

---

## 9. Kiểm thử & Đảm bảo chất lượng (QA)

Chạy các lệnh sau từ thư mục gốc để kiểm tra chất lượng mã nguồn:

```bash
# 1. Chạy bộ Unit Test phía Backend
npm --prefix backend test

# 2. Kiểm tra quy tắc mã nguồn (ESLint) phía Frontend
npm --prefix frontend run lint

# 3. Kiểm tra đóng gói bản production phía Frontend
npm --prefix frontend run build
```
