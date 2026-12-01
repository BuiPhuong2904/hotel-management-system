-- Hỗ trợ xác thực: đăng xuất (thu hồi token), quên/đặt lại mật khẩu và hồ sơ người dùng

-- Address: địa chỉ khách hàng
-- TokenVersion: tăng lên mỗi khi đăng xuất/đổi mật khẩu/khóa tài khoản để vô hiệu hóa các JWT đã cấp
-- LastLoginAt: thời điểm đăng nhập gần nhất (hiển thị trong nhật ký nhân viên)
ALTER TABLE Users
    ADD COLUMN Address VARCHAR(255) NULL AFTER Email,
    ADD COLUMN TokenVersion INT NOT NULL DEFAULT 0,
    ADD COLUMN LastLoginAt DATETIME NULL;

-- Mỗi yêu cầu đặt lại mật khẩu (Reset) hoặc cài đặt mật khẩu lần đầu (Setup).
-- Chỉ lưu mã băm của OTP và token, không lưu bản rõ.
CREATE TABLE PasswordResets (
    ResetID INT AUTO_INCREMENT PRIMARY KEY,
    UserID INT NOT NULL,
    Purpose ENUM('Reset', 'Setup') NOT NULL DEFAULT 'Reset',
    OtpHash CHAR(64) NULL,
    OtpExpiresAt DATETIME NULL,
    Attempts INT NOT NULL DEFAULT 0,
    TokenHash CHAR(64) NULL,
    TokenExpiresAt DATETIME NULL,
    UsedAt DATETIME NULL,
    CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT FK_PasswordResets_Users FOREIGN KEY (UserID) REFERENCES Users(UserID) ON DELETE CASCADE,
    CONSTRAINT UQ_PasswordResets_Token UNIQUE (TokenHash),
    INDEX IDX_PasswordResets_User (UserID, CreatedAt)
) ENGINE=InnoDB;
