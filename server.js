import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';

const app = express();
app.use(cors());

// Вставь сюда свой скопированный API ключ из Google AI Studio
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const upload = multer({ storage: multer.memoryStorage() });

app.post('/api/parse-pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Файл жүктелмеді' });

    console.log(`1. Файл алынды: ${req.file.originalname}`);

    // Используем ту самую модель, которую ты нашел!
    const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-lite-preview" });

    // Упаковываем PDF прямо в том виде, в котором он пришел (как картинку/документ)
    const filePart = {
      inlineData: {
        data: req.file.buffer.toString("base64"),
        mimeType: "application/pdf", // Жестко указываем, что это PDF
      },
    };

    const prompt = `Сен - бағдарламалау мұғалімінің қатал көмекшісісің. 
Берілген файлдан (PDF немесе сурет) тек алғашқы 10 есепті тауып, JSON форматында қайтар.

ҚАТАҢ ЕРЕЖЕЛЕР:
1. ЕШҚАШАН дайын шешімді немесе жұмыс істейтін кодты жазба! Оқушы есепті өзі шығаруы керек.
2. "code" өрісіне есептің шартын тек Python комментарийі (#) ретінде енгіз. "Кодты осында жазыңыз" немесе сол сияқты ешқандай артық нұсқаулық сөздер қоспа.
3. Ешқандай қосымша мәтін немесе маркдаун (\`\`\`json) жазба. Тек таза JSON қайтар.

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
    
    // Отправляем и промпт, и сам файл одновременно
    const result = await model.generateContent([prompt, filePart]);
    const response = await result.response;
    let text = response.text();

    console.log('--- ЖАУАП GEMINI ---');
    console.log(text);

    // Очищаем от случайных маркдаун-тегов
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    const jsonResponse = JSON.parse(text);
    
    if (!jsonResponse.tasks || jsonResponse.tasks.length === 0) {
      return res.status(200).json({ tasks: [], message: 'Есептер табылмады' });
    }

    // 🛡️ ҚАТАҢ ШЕКТЕУ: ИИ неше есеп тапса да, біз тек алғашқы 10 есепті аламыз
    const finalTasks = jsonResponse.tasks.slice(0, 10);

    res.json({ tasks: finalTasks });
    console.log(`✅ ${finalTasks.length} есеп сәтті жіберілді!`);

  } catch (error) {
    console.error('❌ Қате:', error);
    res.status(500).json({ error: 'Серверде қате кетті немесе ИИ файлды оқи алмады.' });
  }
});

const PORT = 3001;
app.listen(PORT, () => console.log(`🚀 Gemini бэкенді дайын: http://localhost:${PORT}`));