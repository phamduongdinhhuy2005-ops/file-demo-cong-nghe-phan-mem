# File demo Công nghệ phần mềm

Dự án demo website bán điện thoại PhoneStore.

Trạng thái hiện tại:

- Giao diện frontend đã có sẵn.
- Backend Node.js/Express đã có sẵn.
- Chưa tích hợp Gemini API.
- Chưa tích hợp AI Recommendation Engine.
- File `.env` chưa được tạo.

Mục đích của bản demo này là để người học tự thực hiện lại phần tích hợp AI theo hướng dẫn.

## Chạy frontend

Mở `index.html` trực tiếp bằng trình duyệt, hoặc dùng Live Server trong VS Code.

## Chạy backend demo

```bash
cd backend
npm install
npm start
```

Kiểm tra backend:

```text
http://localhost:3000
```

Khi chưa tích hợp AI, các API sau sẽ trả thông báo `501`:

```text
POST /api/chat
POST /api/ai-recommendations
```

## Hướng dẫn tích hợp AI

Xem file:

```text
HUONG_DAN_NHANH_TICH_HOP_AI.md
```
