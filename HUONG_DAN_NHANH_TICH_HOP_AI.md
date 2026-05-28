# Hướng dẫn nhanh tích hợp Gemini API và AI Recommendation Engine

Tài liệu này dùng cho bản demo PhoneStore đã có sẵn giao diện. Mục tiêu là tự thêm lại:

- Chatbot AI dùng Gemini API.
- AI Recommendation Engine gợi ý điện thoại theo nhu cầu.

## 1. Cài thư viện backend

Mở terminal tại thư mục dự án:

```bash
cd backend
npm install
npm install @google/generative-ai
```

Nếu chưa có các thư viện backend cơ bản:

```bash
npm install express cors dotenv @google/generative-ai
```

## 2. Tạo file `.env`

Tạo file:

```text
backend/.env
```

Nội dung:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_FALLBACK_MODELS=gemini-2.5-flash-lite,gemini-1.5-flash
PORT=3000
```

Không push file `.env` lên GitHub.

## 3. Tạo thư mục dữ liệu và service

Tạo các thư mục:

```text
backend/data
backend/services
```

## 4. Tạo file `backend/data/products.js`

Copy code sau vào:

```js
const products = [
  {
    id: 1,
    name: 'iPhone 15 Pro Max',
    brand: 'Apple',
    price: 34990000,
    rating: 4.9,
    reviews: 1243,
    image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=500&q=80',
    specs: {
      display: '6.7 inch Super Retina XDR OLED',
      chip: 'Apple A17 Pro',
      camera: '48MP + 12MP + 12MP',
      battery: '4422mAh',
      ram: '8GB'
    }
  },
  {
    id: 2,
    name: 'Samsung Galaxy S24 Ultra',
    brand: 'Samsung',
    price: 31990000,
    rating: 4.9,
    reviews: 876,
    image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=500&q=80',
    specs: {
      display: '6.8 inch Dynamic AMOLED 2X',
      chip: 'Snapdragon 8 Gen 3',
      camera: '200MP + 12MP + 10MP + 50MP',
      battery: '5000mAh',
      ram: '12GB'
    }
  },
  {
    id: 3,
    name: 'Samsung Galaxy S24',
    brand: 'Samsung',
    price: 19990000,
    rating: 4.6,
    reviews: 432,
    image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=500&q=80',
    specs: {
      display: '6.2 inch Dynamic AMOLED 2X',
      chip: 'Snapdragon 8 Gen 3',
      camera: '50MP + 12MP + 10MP',
      battery: '4000mAh',
      ram: '8GB'
    }
  },
  {
    id: 4,
    name: 'Xiaomi 14',
    brand: 'Xiaomi',
    price: 18990000,
    rating: 4.7,
    reviews: 234,
    image: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=500&q=80',
    specs: {
      display: '6.36 inch LTPO AMOLED',
      chip: 'Snapdragon 8 Gen 3',
      camera: '50MP + 50MP + 50MP',
      battery: '4610mAh',
      ram: '12GB'
    }
  },
  {
    id: 5,
    name: 'Redmi Note 13 Pro+',
    brand: 'Xiaomi',
    price: 9990000,
    rating: 4.5,
    reviews: 543,
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&q=80',
    specs: {
      display: '6.67 inch AMOLED',
      chip: 'Dimensity 7200 Ultra',
      camera: '200MP + 8MP + 2MP',
      battery: '5000mAh',
      ram: '12GB'
    }
  },
  {
    id: 6,
    name: 'OPPO Reno 11 Pro',
    brand: 'OPPO',
    price: 13990000,
    rating: 4.5,
    reviews: 312,
    image: 'https://images.unsplash.com/photo-1512499617640-c74ae3a79d37?w=500&q=80',
    specs: {
      display: '6.74 inch AMOLED',
      chip: 'Dimensity 8200',
      camera: '50MP + 32MP + 13MP',
      battery: '4600mAh',
      ram: '12GB'
    }
  }
];

module.exports = products;
```

## 5. Tạo file `backend/services/aiRecommendationService.js`

Copy code sau vào:

```js
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function normalizeModels(models) {
  if (Array.isArray(models)) return models;
  return [{ name: 'default', model: models }];
}

function isRetryableAiError(error) {
  const status = error.status || error.response?.status;
  const message = error.message || '';
  return [429, 500, 502, 503, 504].includes(status) ||
    /high demand|service unavailable|overloaded/i.test(message);
}

function parseJsonResponse(text) {
  const cleaned = text
    .trim()
    .replace(/^```json/i, '')
    .replace(/^```/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    if (jsonStart >= 0 && jsonEnd > jsonStart) {
      return JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
    }
    throw error;
  }
}

async function getAiRecommendations(models, products, options = {}) {
  const { need, maxPrice, brand, limit = 4 } = options;

  let candidates = products;

  if (brand) {
    candidates = candidates.filter(p =>
      p.brand.toLowerCase() === brand.toLowerCase()
    );
  }

  if (maxPrice) {
    candidates = candidates.filter(p => p.price <= Number(maxPrice));
  }

  candidates = candidates.slice(0, 12).map(p => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    price: p.price,
    rating: p.rating,
    specs: p.specs
  }));

  if (!candidates.length) {
    return { recommendations: [], modelUsed: null };
  }

  const prompt = `
Bạn là AI Recommendation Engine cho cửa hàng PhoneStore.

Nhu cầu khách hàng:
${need}

Danh sách sản phẩm:
${JSON.stringify(candidates, null, 2)}

Hãy chọn tối đa ${limit} sản phẩm phù hợp nhất.
Chỉ chọn id có trong danh sách sản phẩm.
Không bịa sản phẩm hoặc thông số không có trong dữ liệu.

Chỉ trả về JSON hợp lệ, không markdown:
{
  "recommendations": [
    {
      "id": 1,
      "reason": "Lý do đề xuất ngắn gọn bằng tiếng Việt"
    }
  ]
}
`;

  let lastError;
  const modelList = normalizeModels(models);

  for (const entry of modelList) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await entry.model.generateContent(prompt);
        const text = result.response.text().trim();
        const parsed = parseJsonResponse(text);

        const recommendations = (parsed.recommendations || [])
          .map(item => {
            const product = products.find(p => p.id === Number(item.id));
            if (!product) return null;

            return {
              ...product,
              reason: item.reason
            };
          })
          .filter(Boolean);

        return { recommendations, modelUsed: entry.name };
      } catch (error) {
        lastError = error;

        if (!isRetryableAiError(error) && !(error instanceof SyntaxError)) {
          throw error;
        }

        await sleep(500 * attempt);
      }
    }
  }

  throw lastError;
}

module.exports = { getAiRecommendations };
```

## 6. Thay toàn bộ code `backend/server.js`

Copy code sau vào `backend/server.js`:

```js
const products = require('./data/products');
const { getAiRecommendations } = require('./services/aiRecommendationService');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const FALLBACK_MODEL_NAMES = (process.env.GEMINI_FALLBACK_MODELS || 'gemini-2.5-flash-lite,gemini-1.5-flash')
  .split(',')
  .map(name => name.trim())
  .filter(Boolean)
  .filter(name => name !== MODEL_NAME);

const hasApiKey = Boolean(process.env.GEMINI_API_KEY);

if (!hasApiKey) {
  console.warn('Cảnh báo: Chưa cấu hình GEMINI_API_KEY trong file .env');
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const systemInstruction = `Bạn là nhân viên tư vấn điện thoại của cửa hàng PhoneStore.

Luôn trả lời bằng tiếng Việt có dấu.

Khi tư vấn sản phẩm, hãy trình bày theo cấu trúc:

Tóm tắt:
Viết 1-2 câu ngắn về nhu cầu của khách.

Gợi ý phù hợp:
1. Tên sản phẩm
   - Lý do phù hợp: ...
   - Cần lưu ý: ...

2. Tên sản phẩm
   - Lý do phù hợp: ...
   - Cần lưu ý: ...

Kết luận:
Đưa ra lựa chọn đáng mua nhất trong 1 câu.

Quy tắc:
- Xuống dòng rõ ràng.
- Không viết đoạn dài quá 3 dòng.
- Hạn chế icon/emoji.
- Không bịa thông số nếu chưa có dữ liệu.`;

const model = genAI.getGenerativeModel({
  model: MODEL_NAME,
  systemInstruction
});

const recommendationModels = [MODEL_NAME, ...FALLBACK_MODEL_NAMES].map(name => ({
  name,
  model: genAI.getGenerativeModel({ model: name })
}));

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'PhoneStore Gemini Backend',
    model: MODEL_NAME,
    fallbackModels: FALLBACK_MODEL_NAMES,
    chatEndpoint: '/api/chat',
    recommendationEndpoint: '/api/ai-recommendations',
    hasApiKey
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    const userMessage = req.body.message;

    if (!hasApiKey) {
      return res.status(500).json({
        error: 'Backend chưa cấu hình GEMINI_API_KEY trong file .env'
      });
    }

    if (!userMessage) {
      return res.status(400).json({
        error: 'Tin nhắn không được để trống'
      });
    }

    const result = await model.generateContent(userMessage);
    const reply = result.response.text();

    res.json({ reply });
  } catch (error) {
    console.error('Lỗi Google Gemini:', error);
    res.status(500).json({
      error: 'Lỗi kết nối đến hệ thống AI.'
    });
  }
});

app.post('/api/ai-recommendations', async (req, res) => {
  try {
    if (!hasApiKey) {
      return res.status(500).json({
        error: 'Backend chưa cấu hình GEMINI_API_KEY trong file .env'
      });
    }

    const { need, maxPrice, brand, limit } = req.body;

    if (!need) {
      return res.status(400).json({
        error: 'Vui lòng nhập nhu cầu cần tư vấn'
      });
    }

    const result = await getAiRecommendations(recommendationModels, products, {
      need,
      maxPrice,
      brand,
      limit
    });

    res.json({
      count: result.recommendations.length,
      modelUsed: result.modelUsed,
      recommendations: result.recommendations
    });
  } catch (error) {
    console.error('Lỗi AI Recommendation:', error);
    const status = error.status || error.response?.status;
    const isBusy = [429, 500, 502, 503, 504].includes(status) ||
      /high demand|service unavailable|overloaded/i.test(error.message || '');

    res.status(500).json({
      error: isBusy
        ? 'Model AI đang quá tải. Vui lòng thử lại sau ít phút hoặc đổi GEMINI_MODEL sang gemini-2.5-flash-lite trong file .env.'
        : 'Không thể tạo gợi ý sản phẩm lúc này.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend AI (Gemini) đang chạy tại http://localhost:${PORT}`);
  console.log(`Model đang dùng: ${MODEL_NAME}`);
  console.log(`Model dự phòng cho Recommendation: ${FALLBACK_MODEL_NAMES.join(', ') || 'không có'}`);
});
```

## 7. Sửa hàm `sendChat()` trong `js/app.js`

Tìm hàm:

```js
async function sendChat() {
```

Thay bằng:

```js
async function sendChat() {
  const inputEl = document.getElementById('chat-input');
  const message = inputEl.value.trim();
  if(!message) return;

  const messagesBox = document.getElementById('chat-messages');

  messagesBox.innerHTML += `<div class="chat-msg user-msg">${escapeHtml(message)}</div>`;
  inputEl.value = '';
  messagesBox.scrollTop = messagesBox.scrollHeight;

  const typingId = 'typing-' + Date.now();
  messagesBox.innerHTML += `<div class="chat-msg ai-msg typing-indicator" id="${typingId}">Đang trả lời...</div>`;
  messagesBox.scrollTop = messagesBox.scrollHeight;

  try {
    const response = await fetch('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });

    const data = await response.json();
    if(!response.ok) throw new Error(data.error || 'Lỗi từ server');

    document.getElementById(typingId).remove();
    messagesBox.innerHTML += `<div class="chat-msg ai-msg">${escapeHtml(data.reply)}</div>`;
  } catch (error) {
    document.getElementById(typingId).remove();
    messagesBox.innerHTML += `<div class="chat-msg ai-msg" style="color:var(--accent)">${escapeHtml(error.message || 'Xin lỗi, máy chủ AI đang bận hoặc chưa được bật. Vui lòng thử lại sau!')}</div>`;
  }

  messagesBox.scrollTop = messagesBox.scrollHeight;
}
```

## 8. Sửa hàm `requestAiRecommendations()` trong `js/products.js`

Tìm hàm:

```js
async function requestAiRecommendations(){
```

Thay bằng:

```js
async function requestAiRecommendations(){
  const needEl=document.getElementById('ai-need');
  const brandEl=document.getElementById('ai-brand');
  const budgetEl=document.getElementById('ai-budget');
  const results=document.getElementById('ai-recommend-results');
  if(!needEl||!results) return;

  const need=needEl.value.trim();
  if(!need){
    setAiRecommendationStatus('Cần nhập nhu cầu','error');
    results.innerHTML='<div class="ai-rec-empty">Nhập nhu cầu sử dụng để AI có cơ sở gợi ý sản phẩm phù hợp.</div>';
    needEl.focus();
    return;
  }

  const payload={
    need,
    brand: brandEl ? brandEl.value : '',
    maxPrice: budgetEl && budgetEl.value ? Number(budgetEl.value) : undefined,
    limit: 4
  };

  setAiRecommendationStatus('Đang phân tích','loading');
  results.innerHTML='<div class="ai-rec-loading"><div class="spinner"></div><span>AI đang chọn sản phẩm phù hợp...</span></div>';

  try{
    const response=await fetch('http://localhost:3000/api/ai-recommendations',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });

    const data=await response.json();
    if(!response.ok) throw new Error(data.error||'Không thể lấy gợi ý AI');

    const recommendations=Array.isArray(data.recommendations)?data.recommendations:[];
    if(!recommendations.length){
      setAiRecommendationStatus('Chưa có kết quả','error');
      results.innerHTML='<div class="ai-rec-empty">AI chưa tìm thấy sản phẩm phù hợp. Thử nới ngân sách hoặc mô tả nhu cầu rộng hơn.</div>';
      return;
    }

    setAiRecommendationStatus(`${recommendations.length} gợi ý${data.modelUsed ? ` • ${data.modelUsed}` : ''}`,'success');
    results.innerHTML=recommendations.map(renderAiRecommendationCard).join('');
  }catch(error){
    setAiRecommendationStatus('Lỗi gợi ý','error');
    results.innerHTML=`<div class="ai-rec-empty">${escapeHtml(error.message || 'Không thể tạo gợi ý sản phẩm lúc này.')}</div>`;
  }
}
```

## 9. Chạy nhanh

```bash
cd backend
npm install
npm start
```

Mở frontend:

```text
index.html
products.html
```

## 10. Test API Chatbot bằng PowerShell

```powershell
$body = @{
  message = "Tôi cần điện thoại chơi game dưới 15 triệu"
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/chat" `
  -Method Post `
  -ContentType "application/json; charset=utf-8" `
  -Body $body
```

## 11. Test AI Recommendation bằng PowerShell

```powershell
$body = @{
  need = "Tôi cần điện thoại pin tốt, chụp ảnh đẹp, giá dưới 20 triệu"
  brand = ""
  maxPrice = 20000000
  limit = 4
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "http://localhost:3000/api/ai-recommendations" `
  -Method Post `
  -ContentType "application/json; charset=utf-8" `
  -Body $body
```

## 12. Lỗi thường gặp

- `Backend chưa cấu hình GEMINI_API_KEY`: kiểm tra file `backend/.env`.
- `Cannot find module @google/generative-ai`: chạy `npm install @google/generative-ai`.
- `503 Service Unavailable`: Gemini đang quá tải, thử lại sau hoặc đổi `GEMINI_MODEL=gemini-2.5-flash-lite`.
- Giao diện không gọi được API: kiểm tra backend có đang chạy tại `http://localhost:3000` không.
- AI không có gợi ý: nới ngân sách, bỏ chọn hãng hoặc nhập nhu cầu rộng hơn.
