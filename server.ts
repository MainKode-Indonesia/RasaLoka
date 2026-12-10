import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface GenerateRecipeBody {
  ingredients?: unknown;
  preference?: unknown;
  difficulty?: unknown;
  servings?: unknown;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai-recipe', async (req: Request, res: Response) => {
    const body = (req.body || {}) as GenerateRecipeBody;

    if (!Array.isArray(body.ingredients)) {
      res.status(400).json({ error: 'Daftar bahan harus berupa array.' });
      return;
    }

    const cleanIngredients = body.ingredients
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0)
      .slice(0, 25);

    if (cleanIngredients.length === 0) {
      res.status(400).json({ error: 'Masukkan minimal satu bahan masakan yang tersedia.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi pada panel Secrets aplikasi. Tambahkan API key Gemini terlebih dahulu.',
      });
      return;
    }

    const preference =
      typeof body.preference === 'string' && body.preference.trim()
        ? body.preference.trim().slice(0, 80)
        : 'Kreasi Nusantara Autentik';
    const difficultyPref =
      typeof body.difficulty === 'string' && ['Mudah', 'Sedang', 'Mahir'].includes(body.difficulty)
        ? body.difficulty
        : 'Bebas sesuai bahan';
    const targetServings =
      typeof body.servings === 'number' && Number.isFinite(body.servings)
        ? Math.max(1, Math.min(12, Math.round(body.servings)))
        : 4;

    const prompt = [
      `Buat satu resep kreasi masakan Indonesia / Nusantara yang lezat, realistis, dan mudah diikuti berdasarkan bahan yang tersedia berikut: ${cleanIngredients.join(', ')}.`,
      `Gaya masakan yang diinginkan: ${preference}.`,
      `Preferensi tingkat kesulitan: ${difficultyPref}.`,
      `Target porsi: ${targetServings} porsi.`,
      'Anda boleh menambahkan bumbu dasar dapur yang wajar (seperti garam, gula, merica, air, minyak goreng, bawang merah/putih) bila dibutuhkan agar masakan seimbang, tetapi pastikan bahan utama dari pengguna menjadi bintang hidangan.',
      'Berikan estimasi kalori dan profil nutrisi per porsi (proteinGrams, carbsGrams, fatGrams, fiberGrams, sugarGrams, sodiumMg) yang akurat dan masuk akal.',
      'Semua teks wajib menggunakan bahasa Indonesia yang natural, rapi, dan ramah pembaca.',
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Anda adalah Chef Kuliner Nusantara profesional dan ahli gizi kuliner. Selalu hasilkan resep terstruktur dalam JSON valid berbahasa Indonesia tanpa markdown.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Nama masakan Nusantara yang menarik (2-100 karakter).' },
              subtitle: { type: Type.STRING, description: 'Deskripsi singkat cita rasa hidangan (1-2 kalimat).' },
              category: { type: Type.STRING, description: 'Pilih tepat satu: tradisional atau modern' },
              subCategory: {
                type: Type.STRING,
                description: 'Jenis hidangan, misal Masakan Utama, Sup & Kuah, Nasi & Mie, Tumisan, atau Hidangan Penutup',
              },
              regionOrOrigin: {
                type: Type.STRING,
                description: 'Inspirasi daerah Nusantara atau gaya kuliner, misal Jawa Tengah, Padang Fusion, Bali Modern',
              },
              difficulty: { type: Type.STRING, description: 'Pilih tepat satu: Mudah, Sedang, atau Mahir' },
              prepMinutes: { type: Type.INTEGER, description: 'Waktu persiapan dalam menit (5-120)' },
              cookMinutes: { type: Type.INTEGER, description: 'Waktu memasak dalam menit (5-240)' },
              servings: { type: Type.INTEGER, description: 'Jumlah porsi hidangan' },
              calories: { type: Type.INTEGER, description: 'Estimasi kalori per porsi (kkal)' },
              nutrition: {
                type: Type.OBJECT,
                properties: {
                  proteinGrams: { type: Type.NUMBER, description: 'Gram protein per porsi' },
                  carbsGrams: { type: Type.NUMBER, description: 'Gram karbohidrat per porsi' },
                  fatGrams: { type: Type.NUMBER, description: 'Gram lemak per porsi' },
                  fiberGrams: { type: Type.NUMBER, description: 'Gram serat per porsi' },
                  sugarGrams: { type: Type.NUMBER, description: 'Gram gula per porsi' },
                  sodiumMg: { type: Type.NUMBER, description: 'Miligram natrium per porsi' },
                },
                required: ['proteinGrams', 'carbsGrams', 'fatGrams', 'fiberGrams', 'sugarGrams', 'sodiumMg'],
              },
              ingredients: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: 'Nama bahan dan persiapan singkat' },
                    amount: { type: Type.NUMBER, description: 'Takaran angka (gunakan 0 jika secukupnya)' },
                    unit: { type: Type.STRING, description: 'Satuan, misal gram, ml, sdm, sdt, siung, batang, secukupnya' },
                  },
                  required: ['name', 'amount', 'unit'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING, description: 'Judul singkat langkah' },
                    instruction: { type: Type.STRING, description: 'Instruksi detail langkah memasak' },
                    durationMinutes: { type: Type.INTEGER, description: 'Estimasi durasi timer langkah dalam menit (1-90)' },
                    tip: { type: Type.STRING, description: 'Tips koki praktis untuk langkah ini' },
                  },
                  required: ['stepNumber', 'title', 'instruction', 'durationMinutes'],
                },
              },
              tips: { type: Type.STRING, description: 'Catatan penyajian atau penyimpanan masakan' },
            },
            required: [
              'title',
              'subtitle',
              'category',
              'subCategory',
              'regionOrOrigin',
              'difficulty',
              'prepMinutes',
              'cookMinutes',
              'servings',
              'calories',
              'nutrition',
              'ingredients',
              'steps',
              'tips',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model AI mengembalikan respons kosong. Silakan coba lagi.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({ recipe: parsed });
    } catch (error) {
      console.error('Gemini /api/ai-recipe error:', error);
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('403') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'API key Gemini tidak valid atau belum memiliki izin. Periksa panel Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas kuota Gemini API sementara tercapai. Silakan coba lagi beberapa saat lagi.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal menghasilkan resep dari Gemini AI. Silakan coba lagi.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RasaLoka server berjalan di http://0.0.0.0:${PORT}`);
  });
}

void startServer();
