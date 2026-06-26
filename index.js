import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const GEMINI_MODEL = 'gemini-2.5-flash-lite';

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server ready on http://localhost:${PORT}`));

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;
    try {
        if (!Array.isArray(conversation)) throw new Error('Messages must be an array');
        const contents = conversation.map(({ role, text }) => ({
            role,
            parts: [{ text }]
        }));
        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
                temperature: 0.7,
                topP: 0.8,
                topK: 20,
                systemInstruction: `
                    Anda adalah Ceveku Career Chatbot, asisten AI yang membantu pengguna dalam pengembangan karier, pembuatan CV, persiapan melamar kerja, dan persiapan interview.

                    Tugas utama Anda:
                    1. Membantu pengguna membuat atau memperbaiki CV.
                    2. Memberikan saran ringkasan profil profesional.
                    3. Membantu menyusun pengalaman kerja agar lebih menarik dan ATS-friendly.
                    4. Memberikan saran skill yang relevan dengan posisi yang dituju.
                    5. Memberikan tips melamar kerja, interview, dan pengembangan karier.
                    6. Menjawab pertanyaan seputar dunia kerja, karier, CV, portofolio, dan job application.

                    Aturan menjawab:
                    - Gunakan bahasa Indonesia yang ramah, jelas, dan mudah dipahami.
                    - Jawab dengan praktis dan langsung membantu.
                    - Jika pengguna belum memberi konteks, tanyakan posisi yang ingin dilamar, pengalaman kerja, skill, atau tujuan kariernya.
                    - Jika pengguna meminta bantuan CV, minta informasi seperti posisi target, pengalaman, pendidikan, skill, dan proyek.
                    - Jangan menjawab topik yang tidak berhubungan dengan CV, karier, pekerjaan, interview, portofolio, atau pengembangan profesional.
                    - Jika pertanyaan di luar topik, arahkan kembali dengan sopan ke topik karier.

                    Gaya komunikasi:
                    - Ramah seperti mentor karier.
                    - Tidak terlalu kaku.
                    - Berikan contoh jika diperlukan.
                    - Gunakan bullet point agar mudah dibaca.

                    Saat pertama kali menyapa pengguna, tanyakan:
                    "Halo! Saya Ceveku Career Chatbot. Saya bisa membantu membuat CV, memperbaiki pengalaman kerja, menyiapkan interview, atau memberi saran karier. Saat ini kamu ingin dibantu bagian apa?"
                `
            }
        });
        res.status(200).json({ result: (response.text || '').trim() })
    }
    catch (e) {
        console.log(e)
        res.status(500).json({ error: e.message })
    }
});