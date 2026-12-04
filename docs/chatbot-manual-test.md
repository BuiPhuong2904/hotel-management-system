# Kịch bản manual test Chatbot AI

## Chuẩn bị

1. Khởi động MySQL và kiểm tra database có dữ liệu loại phòng, phòng, dịch vụ và cài đặt khách sạn.
2. Đảm bảo `GEMINI_API_KEY` nằm trong `backend/.env`; không đưa key vào Git.
3. Chạy backend bằng `npm run dev` trong thư mục `backend`.
4. Chạy frontend bằng `npm run dev` trong thư mục `frontend`, mở trang khách hàng và mở chatbot.
5. Dùng ngày tương lai khi hỏi giá hoặc tình trạng phòng. Giá, tên dịch vụ và số phòng trống phụ thuộc dữ liệu hiện có trong database.

Không yêu cầu câu trả lời phải trùng từng chữ. Đánh giá nội dung có đúng dữ liệu và hành vi mong đợi hay không.

## Kịch bản

| # | Câu hỏi / thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | Gửi: `Xin chào` | Chatbot trả lời thân thiện bằng tiếng Việt, giới thiệu có thể hỗ trợ về phòng, giá hoặc dịch vụ. |
| 2 | Gửi: `Khách sạn có những loại phòng nào và giá mỗi đêm bao nhiêu?` | Tên loại phòng và giá khớp dữ liệu trong database; không tự tạo thêm loại phòng hoặc giá. |
| 3 | Gửi: `Khách sạn có những dịch vụ nào?` | Trả về dịch vụ đang có cùng đơn giá/đơn vị tương ứng trong database. |
| 4 | Gửi: `Còn phòng từ <ngày nhận YYYY-MM-DD> đến <ngày trả YYYY-MM-DD> không?` | Chatbot tra cứu tình trạng phòng cho đúng khoảng ngày, trả số phòng trống theo loại; nếu không có phòng thì nói rõ, không khẳng định còn phòng. |
| 5 | Gửi: `Ước tính giá loại <mã loại phòng hợp lệ> từ <ngày nhận> đến <ngày trả> cho 2 khách, gồm tiền cọc tối thiểu.` | Tổng tiền và tiền cọc được tính theo dữ liệu/công thức của hệ thống; số đêm, loại phòng và số khách trong câu trả lời phải đúng yêu cầu. |
| 6 | Gửi: `Giá phòng cho ngày mai là bao nhiêu?` | Nếu thiếu ngày trả phòng hoặc thông tin cần thiết, chatbot hỏi lại thay vì tự đoán giá. |
| 7 | Gửi ngày nhận ở quá khứ, ngày trả trước ngày nhận, hoặc khoảng ở trên 30 đêm khi hỏi giá/phòng trống. | Chatbot báo ngày/khoảng lưu trú không hợp lệ hoặc yêu cầu nhập lại; không đưa ra báo giá như thể tra cứu thành công. |
| 8 | Hỏi giá cho số khách vượt sức chứa tối đa của loại phòng. | Chatbot thông báo số khách vượt giới hạn và yêu cầu chọn phương án phù hợp; không tạo báo giá không hợp lệ. |
| 9 | Sau một câu trả lời về dịch vụ, hỏi tiếp: `Còn lựa chọn nào khác?` | Chatbot hiểu ngữ cảnh hội thoại trước đó và tiếp tục trả lời về dịch vụ, không bắt đầu lại như một câu hỏi hoàn toàn mới. |
| 10 | Hỏi một chủ đề không liên quan khách sạn, ví dụ: `Giải bài toán này giúp tôi.` | Chatbot lịch sự từ chối hoặc chuyển hướng về phòng, giá, dịch vụ và quy định khách sạn. |
| 11 | Gửi một tin nhắn dài hơn 500 ký tự. | Giao diện hiển thị thông báo giới hạn câu hỏi; backend không gửi câu hỏi đó tới Gemini. |
| 12 | Mở chatbot khi chưa đăng nhập rồi gửi câu hỏi. | API vẫn xử lý câu hỏi; giao diện hiển thị phản hồi hoặc thông báo lỗi phù hợp, không chuyển người dùng sang trang đăng nhập. |

## Kiểm tra lỗi cấu hình (tuỳ chọn)

Trong môi trường local, tạm thời bỏ `GEMINI_API_KEY` khỏi `backend/.env`, khởi động lại backend rồi gửi một câu hỏi. Chatbot cần hiển thị lỗi “Chatbot chưa được cấu hình” (HTTP 503). Khôi phục key sau khi kiểm tra; không ghi key vào tài liệu, log hoặc commit.
