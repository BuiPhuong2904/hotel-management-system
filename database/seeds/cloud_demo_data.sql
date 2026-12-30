-- Grand Hotel: nhập bổ sung trên schema đã chạy db:setup:cloud.
-- Dùng một kết nối duy nhất, dừng khi gặp lỗi và ROLLBACK. Không chạy song song.
-- Giữ nguyên dữ liệu cũ. Không dùng ID gốc làm ID thật.
-- Tài khoản gốc giữ mật khẩu mẫu công khai, chỉ dùng cho demo riêng.
START TRANSACTION;

-- Nếu đã có bất kỳ username gốc nào, bỏ qua cả lô để tránh gắn nhầm lịch sử.
SET @gh_import = NOT EXISTS (
    SELECT 1 FROM Users WHERE Username IN (
        'admin',
        'letan1',
        'letan2',
        'letan3',
        'khach_nguyenvana',
        'khach_tranbinh',
        'khach_nguyencuc',
        'khach_ledung',
        'khach_hoangem',
        'khach_dinhphong',
        'khach_vothanh',
        'khach_phamhoa',
        'khach_buiminh',
        'khach_ngothu',
        'letan4',
        'khach_truongkhoa'
    )
);

-- Settings · Chỉ thêm mục còn thiếu.
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'SurchargeThirdGuestRate', '0.25', 'Tỉ lệ phụ thu khách thứ 3 (25%)'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'SurchargeThirdGuestRate');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'ForeignerCoefficient', '1.5', 'Hệ số tính tiền nếu có khách nước ngoài (x1.5)'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'ForeignerCoefficient');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'MinDepositRateOnline', '0.30', 'Tỉ lệ cọc tối thiểu khi đặt online (30%)'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'MinDepositRateOnline');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'StandardCheckInTime', '14:00', 'Giờ nhận phòng tiêu chuẩn'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'StandardCheckInTime');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'StandardCheckOutTime', '12:00', 'Giờ trả phòng tiêu chuẩn'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'StandardCheckOutTime');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'EarlyCheckInSurchargeRate', '0.30', 'Phụ thu nhận phòng sớm (tỉ lệ trên đơn giá 1 ngày)'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'EarlyCheckInSurchargeRate');
INSERT INTO Settings (SettingKey, SettingValue, Description)
SELECT 'LateCheckOutSurchargeRate', '0.30', 'Phụ thu trả phòng trễ (tỉ lệ trên đơn giá 1 ngày)'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Settings WHERE SettingKey = 'LateCheckOutSurchargeRate');

-- RoomTypes · Chỉ thêm mục còn thiếu.
INSERT INTO RoomTypes (RoomTypeID, TypeName, BasePrice, StandardGuests, MaxGuests)
SELECT 'A', 'Phòng Loại A', 150000.00, 2, 3
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM RoomTypes WHERE RoomTypeID = 'A');
INSERT INTO RoomTypes (RoomTypeID, TypeName, BasePrice, StandardGuests, MaxGuests)
SELECT 'B', 'Phòng Loại B', 170000.00, 2, 3
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM RoomTypes WHERE RoomTypeID = 'B');
INSERT INTO RoomTypes (RoomTypeID, TypeName, BasePrice, StandardGuests, MaxGuests)
SELECT 'C', 'Phòng Loại C', 200000.00, 2, 3
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM RoomTypes WHERE RoomTypeID = 'C');

-- Services · Chỉ thêm mục còn thiếu.
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Nước khoáng Lavie', 'Chai', 15000.00, NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Nước khoáng Lavie');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Nước ngọt Coca-Cola', 'Lon', 20000.00, NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Nước ngọt Coca-Cola');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Giặt ủi quần áo', 'Bộ', 30000.00, NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Giặt ủi quần áo');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Mì ly Hảo Hảo', 'Ly', 15000.00, 'Kèm nước sôi'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Mì ly Hảo Hảo');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Bia Tiger', 'Lon', 25000.00, '330ml, ướp lạnh'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Bia Tiger');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Bia Heineken', 'Lon', 30000.00, '330ml, ướp lạnh'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Bia Heineken');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Snack khoai tây Oishi', 'Gói', 20000.00, 'Gói lớn'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Snack khoai tây Oishi');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Thuê xe máy tay ga', 'Ngày', 150000.00, 'Chưa bao gồm xăng'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Thuê xe máy tay ga');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Thuê xe máy số', 'Ngày', 120000.00, 'Chưa bao gồm xăng'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Thuê xe máy số');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Đưa đón sân bay', 'Lượt', 300000.00, 'Xe 4 chỗ, liên hệ trước 2h'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Đưa đón sân bay');
INSERT INTO Services (ServiceName, Unit, Price, Note)
SELECT 'Gia giường phụ', 'Đêm', 100000.00, 'Theo yêu cầu của khách'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Services WHERE ServiceName = 'Gia giường phụ');

-- Rooms · Chỉ thêm mục còn thiếu.
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '101', 'A', 'Occupied', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '101');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '102', 'A', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '102');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '103', 'A', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '103');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '104', 'A', 'Maintenance', 'Đang sửa điều hòa'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '104');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '201', 'B', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '201');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '202', 'B', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '202');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '203', 'B', 'Cleaning', 'Đang dọn dẹp sau khi khách trả phòng'
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '203');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '301', 'C', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '301');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '302', 'C', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '302');
INSERT INTO Rooms (RoomNumber, RoomTypeID, Status, Note)
SELECT '303', 'C', 'Available', NULL
WHERE @gh_import AND NOT EXISTS (SELECT 1 FROM Rooms WHERE RoomNumber = '303');

SET @gh_RoomID_1 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '101');
SET @gh_RoomID_2 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '102');
SET @gh_RoomID_3 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '103');
SET @gh_RoomID_4 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '104');
SET @gh_RoomID_5 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '201');
SET @gh_RoomID_6 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '202');
SET @gh_RoomID_7 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '203');
SET @gh_RoomID_8 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '301');
SET @gh_RoomID_9 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '302');
SET @gh_RoomID_10 = (SELECT RoomID FROM Rooms WHERE RoomNumber = '303');

SET @gh_ServiceID_1 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Nước khoáng Lavie');
SET @gh_ServiceID_2 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Nước ngọt Coca-Cola');
SET @gh_ServiceID_3 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Giặt ủi quần áo');
SET @gh_ServiceID_4 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Mì ly Hảo Hảo');
SET @gh_ServiceID_5 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Bia Tiger');
SET @gh_ServiceID_6 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Bia Heineken');
SET @gh_ServiceID_7 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Snack khoai tây Oishi');
SET @gh_ServiceID_8 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Thuê xe máy tay ga');
SET @gh_ServiceID_9 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Thuê xe máy số');
SET @gh_ServiceID_10 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Đưa đón sân bay');
SET @gh_ServiceID_11 = (SELECT ServiceID FROM Services WHERE ServiceName = 'Gia giường phụ');

-- Users
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'admin', '$2a$12$Yo9f/CkzNlIzzJQqmhyNuO641QmY6qyYP829Smi2g3IPIjb7XLZjO', 'Admin', 'Nguyễn Chiến', '079123456789', '0901234567', 'admin@hotel.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_1 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'letan1', '$2a$12$T/gOEbGu1qYE7HffIpwKz.bemwYpJWRC0ctEiiiYfST1aP8nmdr86', 'Staff', 'Lê Kim', '079987654321', '0987654321', 'letan1@hotel.com', 'Active', 'Ca sáng'
WHERE @gh_import;
SET @gh_UserID_2 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'letan2', '$2a$12$.Aen5hRtqA/2yEjgjNbmmezjGANHeLgHrMXRRn5iH2rXgaNZKUYC.', 'Staff', 'Lê Văn', '079111222333', '0911112222', 'letan2@hotel.com', 'Active', 'Ca chiều'
WHERE @gh_import;
SET @gh_UserID_3 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'letan3', '$2a$12$To6HlxdbFar42RjNQhsgfOdPKTp9FP0b9k3lKeFZycf1Ak7JfSe/y', 'Staff', 'Phạm Tân', '079444555666', '0944445555', 'letan3@hotel.com', 'Active', 'Ca tối'
WHERE @gh_import;
SET @gh_UserID_4 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_nguyenvana', '$2a$12$Ut7UseLDglShgOZ3o1XMU.LmLIsbnDt/hO2S83NI3GKBe7NKBoX.G', 'Customer', 'Nguyễn Văn A', '012345678910', '0912345678', 'nva@gmail.com', 'Active', 'Khách VIP'
WHERE @gh_import;
SET @gh_UserID_5 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_tranbinh', '$2a$12$dNZYzaVfYM4EGNAN8mmW1OT4D4wvvlvCQOniuSjLrrLFavgy.MOxC', 'Customer', 'Trần Văn Bình', '012111111111', '0901111111', 'binhtran@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_6 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_nguyencuc', '$2a$12$iY.WusB5.XJ1SFcDQLAoR.kIjFMvrL/hKOIbE/sklfwmnv6O384H2', 'Customer', 'Nguyễn Thị Cúc', '012222222222', '0902222222', 'cucnguyen@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_7 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_ledung', '$2a$12$qEoEiNuE1r5rP0GwDtYN.eKba2DJEW.I0BjGqthtPjd1.kaMDU1V6', 'Customer', 'Lê Văn Dũng', '012333333333', '0903333333', 'dungle@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_8 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_hoangem', '$2a$12$0fUalwwQN4bqOtBLHmzIF.QE9PtcHH6yQ2UN30L02/F0SdUfFeJI2', 'Customer', 'Hoàng Thị Em', '012444444444', '0904444444', 'emhoang@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_9 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_dinhphong', '$2a$12$AGjyPZtnfq9wVCz8LTOBzOmJOeMTABinQf45Pdo1HcQaRaGwIHH3G', 'Customer', 'Đinh Văn Phong', '012555555555', '0905555555', 'phongdinh@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_10 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_vothanh', '$2a$12$5tRBd6/Wg/ORPomZ296xxuiTmid07zhDUI4SXZ4HqLvDJnQPUS.ry', 'Customer', 'Võ Thành Long', '012666666666', '0906666666', 'longvo@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_11 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_phamhoa', '$2a$12$eY7R14N22cT31twugcJdpOUOPpUv0E/onu7iFcLjWAy2ysDs8wUWC', 'Customer', 'Phạm Thị Hoa', '012777777777', '0907777777', 'hoapham@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_12 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_buiminh', '$2a$12$gwGmSTR40Aml2/SShoOhdOFlU33r8gz3mJncLwstlNV.k.qMF5HAG', 'Customer', 'Bùi Quang Minh', '012888888888', '0908888888', 'minhbui@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_13 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_ngothu', '$2a$12$16MX19eojFGlhbYzaP4kPe6VJ1ubafae0OM17WGDShFMAP8TRE0O2', 'Customer', 'Ngô Thị Thu', '012999999999', '0909999999', 'thungo@gmail.com', 'Active', NULL
WHERE @gh_import;
SET @gh_UserID_14 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'letan4', '$2a$12$gqOxUmHLEhUQAkrrwVSRwOe6QAyC0Daihpb468YrpvKxqfIfdJMLC', 'Staff', 'Đặng Hải', '079555666777', '0955556666', 'letan4@hotel.com', 'Inactive', 'Đã nghỉ việc'
WHERE @gh_import;
SET @gh_UserID_15 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Users (Username, PasswordHash, Role, FullName, IdentityNumber, Phone, Email, Status, Note)
SELECT 'khach_truongkhoa', '$2a$12$cfexMqTqN9Efeaoy19pciuVrsnzdc2vT.l8eY9gnNWUmYh8wzlfo.', 'Customer', 'Trương Minh Khoa', '012101010101', '0910101010', 'khoatruong@gmail.com', 'Blocked', 'Tài khoản bị khóa do hủy đặt phòng nhiều lần'
WHERE @gh_import;
SET @gh_UserID_16 = IF(@gh_import, LAST_INSERT_ID(), NULL);

-- Bookings
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_5, 'Nguyễn Văn A', '0912345678', NULL, 'Online', '2026-10-28 09:30:00', '2026-11-03 14:00:00', '2026-11-05 12:00:00', 'CheckedIn', 90000.00, 'Đặt qua website'
WHERE @gh_import;
SET @gh_BookingID_1 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT NULL, 'John Doe', '0999888777', @gh_UserID_2, 'Direct', '2026-09-25 13:50:00', '2026-09-25 14:00:00', '2026-09-26 12:00:00', 'Completed', 0.00, 'Khách nước ngoài đến trực tiếp'
WHERE @gh_import;
SET @gh_BookingID_2 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_6, 'Trần Văn Bình', '0901111111', NULL, 'Online', '2026-10-05 20:15:00', '2026-10-10 14:00:00', '2026-10-12 12:00:00', 'Completed', 110000.00, NULL
WHERE @gh_import;
SET @gh_BookingID_3 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_7, 'Nguyễn Thị Cúc', '0902222222', NULL, 'Online', '2026-10-08 10:00:00', '2026-10-15 14:00:00', '2026-10-18 12:00:00', 'Completed', 200000.00, 'Trả phòng trễ 3 giờ'
WHERE @gh_import;
SET @gh_BookingID_4 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT NULL, 'Phan Văn Hùng', '0933221100', @gh_UserID_3, 'Direct', '2026-10-20 13:00:00', '2026-10-20 14:00:00', '2026-10-21 12:00:00', 'Completed', 0.00, 'Khách vãng lai, nhận phòng sớm'
WHERE @gh_import;
SET @gh_BookingID_5 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT NULL, 'Công ty TNHH Minh Phát', '02838222222', @gh_UserID_4, 'Direct', '2026-10-22 15:00:00', '2026-10-25 14:00:00', '2026-10-27 12:00:00', 'Completed', 210000.00, 'Đoàn công tác, thuê 2 phòng'
WHERE @gh_import;
SET @gh_BookingID_6 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_8, 'Lê Văn Dũng', '0903333333', NULL, 'Online', '2026-11-04 08:00:00', '2026-11-10 14:00:00', '2026-11-12 12:00:00', 'Pending', 0.00, 'Chờ đặt cọc'
WHERE @gh_import;
SET @gh_BookingID_7 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_9, 'Hoàng Thị Em', '0904444444', NULL, 'Online', '2026-11-02 19:40:00', '2026-11-08 14:00:00', '2026-11-09 12:00:00', 'Confirmed', 50000.00, NULL
WHERE @gh_import;
SET @gh_BookingID_8 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_10, 'Đinh Văn Phong', '0905555555', NULL, 'Online', '2026-10-25 11:20:00', '2026-10-30 14:00:00', '2026-11-01 12:00:00', 'Cancelled', 0.00, 'Khách hủy trước ngày đến'
WHERE @gh_import;
SET @gh_BookingID_9 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_11, 'Võ Thành Long', '0906666666', @gh_UserID_2, 'Direct', '2026-09-10 13:30:00', '2026-09-10 14:00:00', '2026-09-12 12:00:00', 'Completed', 0.00, NULL
WHERE @gh_import;
SET @gh_BookingID_10 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO Bookings (UserID, GuestName, GuestPhone, CreatedBy, BookingSource, BookingDate, ExpectedCheckIn, ExpectedCheckOut, Status, Deposit, Note)
SELECT @gh_UserID_12, 'Phạm Thị Hoa', '0907777777', NULL, 'Online', '2026-09-12 21:00:00', '2026-09-18 14:00:00', '2026-09-20 12:00:00', 'Completed', 120000.00, NULL
WHERE @gh_import;
SET @gh_BookingID_11 = IF(@gh_import, LAST_INSERT_ID(), NULL);

-- BookingDetails
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_1, @gh_RoomID_1, 150000.00, '2026-11-03 14:15:00', NULL, 0.25, 1.50, 2, FALSE, 2, 300000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_1 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_2, @gh_RoomID_8, 200000.00, '2026-09-25 14:00:00', '2026-09-26 11:30:00', 0.25, 1.50, 1, TRUE, 1, 300000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_2 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_3, @gh_RoomID_5, 170000.00, '2026-10-10 14:20:00', '2026-10-12 11:50:00', 0.25, 1.50, 3, FALSE, 2, 425000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_3 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_4, @gh_RoomID_9, 200000.00, '2026-10-15 14:10:00', '2026-10-18 15:00:00', 0.25, 1.50, 2, TRUE, 3, 900000.00, 60000.00
WHERE @gh_import;
SET @gh_DetailID_4 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_5, @gh_RoomID_2, 150000.00, '2026-10-20 13:00:00', '2026-10-21 11:40:00', 0.25, 1.50, 1, FALSE, 1, 150000.00, 45000.00
WHERE @gh_import;
SET @gh_DetailID_5 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_6, @gh_RoomID_6, 170000.00, '2026-10-25 14:05:00', '2026-10-27 11:30:00', 0.25, 1.50, 2, FALSE, 2, 340000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_6 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_6, @gh_RoomID_7, 170000.00, '2026-10-25 14:10:00', '2026-10-27 11:35:00', 0.25, 1.50, 2, FALSE, 2, 340000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_7 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_7, @gh_RoomID_10, 200000.00, NULL, NULL, 0.25, 1.50, 2, FALSE, 2, 400000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_8 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_8, @gh_RoomID_3, 150000.00, NULL, NULL, 0.25, 1.50, 2, FALSE, 1, 150000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_9 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_9, @gh_RoomID_5, 170000.00, NULL, NULL, 0.25, 1.50, 2, FALSE, 2, 340000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_10 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_10, @gh_RoomID_3, 150000.00, '2026-09-10 14:00:00', '2026-09-12 11:30:00', 0.25, 1.50, 2, FALSE, 2, 300000.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_11 = IF(@gh_import, LAST_INSERT_ID(), NULL);
INSERT INTO BookingDetails (BookingID, RoomID, PriceAtBooking, ActualCheckIn, ActualCheckOut, AppliedSurchargeRate, AppliedForeignerRate, GuestCount, HasForeigner, RentalDays, SubTotal, TimeSurcharge)
SELECT @gh_BookingID_11, @gh_RoomID_6, 170000.00, '2026-09-18 14:30:00', '2026-09-20 11:40:00', 0.25, 1.50, 3, TRUE, 2, 637500.00, 0.00
WHERE @gh_import;
SET @gh_DetailID_12 = IF(@gh_import, LAST_INSERT_ID(), NULL);

-- RoomGuests
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_1, 'Nguyễn Văn A', '012345678910', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_1, 'Trần Thị B', '012345678911', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_2, 'John Doe', 'PASSPORT123', 'Foreign', 'New York, USA'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_3, 'Trần Văn Bình', '012111111111', 'Domestic', 'Biên Hòa, Đồng Nai'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_3, 'Trần Thị Lan', '012111111112', 'Domestic', 'Biên Hòa, Đồng Nai'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_3, 'Trần Minh Khang', '012111111113', 'Domestic', 'Biên Hòa, Đồng Nai'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_4, 'Nguyễn Thị Cúc', '012222222222', 'Domestic', 'Cần Thơ'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_4, 'Michael Brown', 'P1234567', 'Foreign', 'London, UK'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_5, 'Phan Văn Hùng', '079333222111', 'Domestic', 'Vũng Tàu'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_6, 'Đỗ Văn Phát', '079700000001', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_6, 'Lý Thị Mai', '079700000002', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_7, 'Hồ Quốc Bảo', '079700000003', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_7, 'Tạ Thị Nga', '079700000004', 'Domestic', 'TP. Hồ Chí Minh'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_11, 'Võ Thành Long', '012666666666', 'Domestic', 'Đà Nẵng'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_11, 'Trần Thị Kim', '012666666667', 'Domestic', 'Đà Nẵng'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_12, 'Phạm Thị Hoa', '012777777777', 'Domestic', 'Hà Nội'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_12, 'Phạm Văn Hải', '012777777778', 'Domestic', 'Hà Nội'
WHERE @gh_import;
INSERT INTO RoomGuests (DetailID, FullName, IdentityNumber, CustomerType, Address)
SELECT @gh_DetailID_12, 'Emma Wilson', 'P7654321', 'Foreign', 'Sydney, Australia'
WHERE @gh_import;

-- ServiceUsages
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_1, @gh_ServiceID_1, 2, 15000.00, 30000.00, '2026-11-03 18:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_1, @gh_ServiceID_3, 1, 30000.00, 30000.00, '2026-11-04 08:30:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_2, @gh_ServiceID_10, 1, 300000.00, 300000.00, '2026-09-26 08:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_2, @gh_ServiceID_6, 2, 30000.00, 60000.00, '2026-09-25 20:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_3, @gh_ServiceID_3, 2, 30000.00, 60000.00, '2026-10-11 09:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_3, @gh_ServiceID_5, 3, 25000.00, 75000.00, '2026-10-11 21:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_4, @gh_ServiceID_8, 2, 150000.00, 300000.00, '2026-10-15 15:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_4, @gh_ServiceID_2, 4, 20000.00, 80000.00, '2026-10-16 20:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_5, @gh_ServiceID_4, 2, 15000.00, 30000.00, '2026-10-20 22:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_5, @gh_ServiceID_1, 1, 15000.00, 15000.00, '2026-10-21 07:30:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_6, @gh_ServiceID_3, 3, 30000.00, 90000.00, '2026-10-26 09:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_7, @gh_ServiceID_2, 2, 20000.00, 40000.00, '2026-10-25 20:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_7, @gh_ServiceID_7, 2, 20000.00, 40000.00, '2026-10-25 20:05:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_11, @gh_ServiceID_6, 4, 30000.00, 120000.00, '2026-09-11 20:30:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_11, @gh_ServiceID_4, 2, 15000.00, 30000.00, '2026-09-11 23:00:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_12, @gh_ServiceID_10, 1, 300000.00, 300000.00, '2026-09-18 12:30:00'
WHERE @gh_import;
INSERT INTO ServiceUsages (DetailID, ServiceID, Quantity, PriceAtUsage, SubTotal, RecordedAt)
SELECT @gh_DetailID_12, @gh_ServiceID_1, 3, 15000.00, 45000.00, '2026-09-19 10:00:00'
WHERE @gh_import;

-- Invoices
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_2, @gh_UserID_2, 'John Doe', NULL, 300000.00, 0.00, 360000.00, 0.00, 660000.00, 660000.00, 'Paid', 'Cash', NULL, '2026-09-26 11:45:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_3, @gh_UserID_3, 'Trần Văn Bình', 'Biên Hòa, Đồng Nai', 425000.00, 0.00, 135000.00, 110000.00, 560000.00, 450000.00, 'Paid', 'BankTransfer', 'VCB20261012001', '2026-10-12 12:05:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_4, @gh_UserID_3, 'Nguyễn Thị Cúc', 'Cần Thơ', 900000.00, 60000.00, 380000.00, 200000.00, 1340000.00, 1140000.00, 'Paid', 'CreditCard', 'POS-1018-0042', '2026-10-18 15:10:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_5, @gh_UserID_3, 'Phan Văn Hùng', 'Vũng Tàu', 150000.00, 45000.00, 45000.00, 0.00, 240000.00, 240000.00, 'Paid', 'Cash', NULL, '2026-10-21 11:50:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_6, @gh_UserID_4, 'Công ty TNHH Minh Phát', '12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', 680000.00, 0.00, 170000.00, 210000.00, 850000.00, 640000.00, 'Paid', 'BankTransfer', 'MP-20261027-01', '2026-10-27 11:40:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_10, @gh_UserID_2, 'Võ Thành Long', 'Đà Nẵng', 300000.00, 0.00, 150000.00, 0.00, 450000.00, 450000.00, 'Paid', 'Cash', NULL, '2026-09-12 11:40:00'
WHERE @gh_import;
INSERT INTO Invoices (BookingID, CreatedBy, BillingName, BillingAddress, RoomTotal, TimeSurchargeTotal, ServiceTotal, DepositDeducted, TotalAmount, AmountDue, PaymentStatus, PaymentMethod, TransactionReference, PaidAt)
SELECT @gh_BookingID_11, @gh_UserID_2, 'Phạm Thị Hoa', 'Hà Nội', 637500.00, 0.00, 345000.00, 120000.00, 982500.00, 862500.00, 'Paid', 'BankTransfer', 'TCB20260920777', '2026-09-20 11:55:00'
WHERE @gh_import;

COMMIT;
SELECT IF(@gh_import, 'IMPORTED', 'SKIPPED: source username already present') AS seed_result;
