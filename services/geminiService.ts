import { GoogleGenAI } from "@google/genai";

// NOTE: In a production app, the API key should be securely handled.
// For this demo, we assume it's in the environment.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Image Analysis (Gemini 3 Pro) ---
export const analyzeImage = async (base64Image: string, prompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg', // Assuming JPEG for camera captures
              data: base64Image,
            },
          },
          {
            text: prompt || "Analyze this image and provide relevant details for a business inventory or expense report.",
          },
        ],
      },
      config: {
          thinkingConfig: { thinkingBudget: 1024 } 
      }
    });

    return response.text || "Não foi possível analisar a imagem.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw new Error("Falha ao analisar imagem. Verifique sua conexão ou chave API.");
  }
};

// --- Bill/Boleto Reader (Returns JSON-like structure) ---
export const scanBill = async (base64Image: string): Promise<{description: string, amount: number, date?: string}> => {
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview', // Faster for text extraction
            contents: {
                parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
                    { text: "Analise esta conta/boleto. Extraia: 1. O nome do beneficiário ou descrição do serviço. 2. O valor total (apenas numeros). 3. A data de vencimento (formato YYYY-MM-DD). Retorne APENAS um JSON neste formato: { \"description\": \"string\", \"amount\": number, \"date\": \"string\" }." }
                ]
            },
            config: {
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "{}";
        // Clean up markdown code blocks if present
        const jsonStr = text.replace(/```json|```/g, '').trim();
        return JSON.parse(jsonStr);
    } catch (error) {
        console.error("Bill Scan Error", error);
        throw new Error("Não foi possível ler os dados do boleto.");
    }
}

// --- Image Editing (Gemini 2.5 Flash Image) ---
export const editImage = async (base64Image: string, prompt: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
            {
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: base64Image
                }
            },
            {
                text: prompt
            }
        ]
      },
    });

    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
        for (const part of parts) {
            if (part.inlineData && part.inlineData.data) {
                return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
        }
    }
    
    throw new Error("Nenhuma imagem gerada pelo modelo.");

  } catch (error) {
    console.error("Gemini Edit Error:", error);
    throw new Error("Falha ao editar imagem.");
  }
};

// --- Chat Assistant (Gemini Free Context) ---
export const chatWithAssistant = async (history: {role: 'user'|'model', parts: [{text: string}]}[], message: string): Promise<string> => {
    try {
        const chat = ai.chats.create({
            model: 'gemini-3-flash-preview',
            history: history,
            config: {
                systemInstruction: "Você é um assistente especialista em gestão de bares e mercearias. Ajude com dicas financeiras, marketing, receitas, gestão de estoque e atendimento. Seja direto e prático."
            }
        });

        const result = await chat.sendMessage({ message });
        return result.text || "";
    } catch (error) {
        console.error("Chat Error", error);
        return "Desculpe, estou com dificuldades de conexão no momento.";
    }
}