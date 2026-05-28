require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'PhoneStore Demo Backend',
    note: 'Chưa tích hợp Gemini API và AI Recommendation Engine',
    endpoints: {
      chat: 'POST /api/chat',
      recommendations: 'POST /api/ai-recommendations'
    }
  });
});

app.post('/api/chat', (req, res) => {
  res.status(501).json({
    error: 'Chức năng Chatbot AI chưa được tích hợp. Hãy làm theo HUONG_DAN_NHANH_TICH_HOP_AI.md để cấu hình Gemini API.'
  });
});

app.post('/api/ai-recommendations', (req, res) => {
  res.status(501).json({
    error: 'AI Recommendation Engine chưa được tích hợp. Hãy làm theo HUONG_DAN_NHANH_TICH_HOP_AI.md để thêm service gợi ý sản phẩm.'
  });
});

app.listen(PORT, () => {
  console.log(`PhoneStore demo backend đang chạy tại http://localhost:${PORT}`);
  console.log('Trạng thái: chưa tích hợp Gemini API và AI Recommendation Engine');
});
