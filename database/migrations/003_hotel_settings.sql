-- Giá trị ban đầu theo trang Settings hiện có. Giữ giá trị nếu khóa đã tồn tại.
INSERT INTO Settings (SettingKey, SettingValue, Description) VALUES
('HotelName', 'Grand Hotel Saigon', 'Tên cơ sở khách sạn'),
('HotelTimezone', 'Asia/Ho_Chi_Minh', 'Múi giờ khách sạn theo IANA'),
('VATRate', '0.08', 'Tỷ lệ VAT cấu hình, 0.08 tương ứng 8%')
ON DUPLICATE KEY UPDATE SettingKey = Settings.SettingKey;
