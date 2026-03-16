import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';

const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const upload = multer({ storage: multer.memoryStorage() });

// 🛡️ БРОНЯ: Супер-функция для вытаскивания JSON из любого мусора
function extractJSON(rawText) {
  try {
    // Сначала пробуем очистить от маркдауна стандартно
    let clean = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    // Если ИИ добавил лишний текст, ищем строго от { до }
    console.log("⚠️ Стандартный парсинг не удался, ищем скобки...");
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error("JSON вообще не найден в ответе ИИ");
  }
}

app.post('/api/parse-pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Файл жүктелмеді' });

    console.log(`1. Файл алынды: ${req.file.originalname}`);

    const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-lite-preview" });

    const filePart = {
      inlineData: {
        data: req.file.buffer.toString("base64"),
        mimeType: "application/pdf", 
      },
    };

    // Немного усилил промпт, чтобы ИИ боялся писать лишнее
    const prompt = `Сен - бағдарламалау мұғалімінің қатал көмекшісісің. 
Берілген файлдан (PDF немесе сурет) тек алғашқы 10 есепті тауып, JSON форматында қайтар.

ҚАТАҢ ЕРЕЖЕЛЕР:
1. ЕШҚАШАН дайын шешімді немесе жұмыс істейтін кодты жазба!
2. "code" өрісіне есептің шартын тек Python комментарийі (#) ретінде енгіз.
3. Ешқандай қосымша мәтін, сәлемдесу немесе маркдаун (\`\`\`json) жазба! ТЕК ҚАНА таза JSON қайтар. Бұл өте маңызды!

Күтілетін JSON құрылымы:
{
  "tasks": [
    {
      "id": "task_1",
      "title": "Есептің қысқаша атауы",
      "description": "Есептің толық шарты",
      "code": "# Есеп: (осы жерге есептің шартын жазыңыз)\\n\\n"
    }
  ]
}`;

    console.log('2. Gemini-ге жіберілуде (күте тұрыңыз)...');
    
    const result = await model.generateContent([prompt, filePart]);
    const response = await result.response;
    const text = response.text();

    console.log('--- ЖАУАП GEMINI ---');
    console.log(text);

    // Используем нашу броню
    const jsonResponse = extractJSON(text);
    
    if (!jsonResponse.tasks || jsonResponse.tasks.length === 0) {
      return res.status(200).json({ tasks: [], message: 'Есептер табылмады' });
    }

    const finalTasks = jsonResponse.tasks.slice(0, 10);

    res.json({ tasks: finalTasks });
    console.log(`✅ ${finalTasks.length} есеп сәтті жіберілді!`);

  } catch (error) {
    // Теперь мы будем видеть в логах Render, почему именно произошла ошибка
    console.error('❌ Қате детальдары:', error.message || error);
    res.status(500).json({ error: 'Серверде қате кетті немесе ИИ файлды оқи алмады.' });
  }
});

// Render сам выдает нужный порт через process.env.PORT, это важно для стабильности
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`🚀 Gemini бэкенді дайын. Порт: ${PORT}`));