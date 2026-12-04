# Sổ Cầu Lông

Ứng dụng Svelte + Vite đọc chi phí, người chơi và trạng thái đã trả từ Google Sheets. Chọn các khoản chưa trả để tạo VietQR ngay trong trình duyệt.

## Chạy trên máy

Tạo file `.env.local` với `GOOGLE_SHEET_DATA_LINK` là đường dẫn Google Sheets có quyền xem qua liên kết.

```bash
npm install
npm run dev
```

## Bảng tính

- Cột A–N dùng cấu trúc hiện tại của bảng tính. Cột A đánh dấu dòng bắt đầu mỗi buổi. Cột K, L và M lần lượt chứa STT, tên người chơi và trạng thái đã trả.
- Nội dung chuyển khoản gồm ngày `DDMM` và STT của những người được chọn. Khi đã chọn tất cả người chưa trả của một ngày, ứng dụng dùng `all`, ví dụ `2111 all, 2811 4 5 2`. Nếu nội dung không vừa mã QR, mã vẫn điền tài khoản và số tiền. Hãy nhập đầy đủ mục Nội dung hiển thị trên trang vào ứng dụng ngân hàng.
- Các khoản tiền trong bảng tính tính theo nghìn đồng. Ứng dụng làm tròn phần chia đến đồng trước khi cộng.
- Ô P1 và R1 ghi nhãn `Ngân hàng` và `Số tài khoản`. Nhập ngân hàng nhận vào Q1 và số tài khoản vào S1. Định dạng S1 thành văn bản thuần để giữ số 0 đầu hoặc phần định danh của tài khoản.
- Với tài khoản nhận MoMo, đặt nội dung đã giải mã của mã VietQR nhận tiền gốc vào `VIETQR_REFERENCE_PAYLOAD` trong `.env.local`. Mã gốc phải khớp với tài khoản trong bảng tính để giữ các trường định tuyến của MoMo.

`npm run check` kiểm tra kiểu dữ liệu. `npm run build` tạo trang tĩnh trong `dist/`, gồm `/` và `/transfer/`. Bản tĩnh dùng đường dẫn bảng tính và mã QR tham chiếu ở thời điểm build. Ứng dụng đọc bảng tính và để người dùng xác nhận giao dịch trong ứng dụng ngân hàng.
