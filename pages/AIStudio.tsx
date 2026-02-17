import React, { useState, useRef, useEffect } from 'react';
import { analyzeImage, editImage, chatWithAssistant } from '../services/geminiService';
import { Camera, Wand2, Image as ImageIcon, Loader2, MessageSquare, Send, User, Bot } from 'lucide-react';

type Mode = 'ANALYZE' | 'EDIT' | 'CHAT';

export const AIStudio = () => {
  const [mode, setMode] = useState<Mode>('CHAT'); // Default to Chat for quick access
  
  // Image State
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [promptText, setPromptText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Chat State
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'model', text: string}[]>([
      { role: 'model', text: 'Olá! Sou seu assistente do bar. Posso ajudar com receitas, estratégias de venda, dúvidas financeiras ou qualquer outra coisa. Como posso ajudar hoje?' }
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setResultImage(null);
        setAnalysisResult('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProcessImage = async () => {
    if (!selectedImage) return;
    const base64Data = selectedImage.split(',')[1];
    
    setIsLoading(true);
    setAnalysisResult('');
    setResultImage(null);

    try {
        if (mode === 'ANALYZE') {
            const prompt = promptText || "Analise esta imagem. Se for uma nota fiscal, extraia os itens e valores. Se for uma prateleira, estime o estoque.";
            const text = await analyzeImage(base64Data, prompt);
            setAnalysisResult(text);
        } else if (mode === 'EDIT') {
            const prompt = promptText || "Melhore a qualidade desta imagem para usar em rede social.";
            const newImage = await editImage(base64Data, prompt);
            setResultImage(newImage);
        }
    } catch (err: any) {
        setAnalysisResult(`Erro: ${err.message}`);
    } finally {
        setIsLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatMessage.trim()) return;

      const userMsg = chatMessage;
      setChatMessage('');
      setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
      setIsLoading(true);

      try {
          // Format history for API
          const apiHistory = chatHistory.map(h => ({
              role: h.role,
              parts: [{ text: h.text }]
          }));

          const response = await chatWithAssistant(apiHistory as any, userMsg);
          setChatHistory(prev => [...prev, { role: 'model', text: response }]);
      } catch (err) {
          setChatHistory(prev => [...prev, { role: 'model', text: "Desculpe, ocorreu um erro." }]);
      } finally {
          setIsLoading(false);
      }
  }

  return (
    <div className="space-y-4 h-[calc(100vh-140px)] flex flex-col">
      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="bg-indigo-600 p-2 rounded-lg text-white">
            <Wand2 size={24} />
        </div>
        <h2 className="text-2xl font-bold text-gray-800">Estúdio AI</h2>
      </div>

      {/* Tabs */}
      <div className="bg-white p-1 rounded-xl border border-gray-200 shadow-sm inline-flex flex-shrink-0 w-full md:w-auto overflow-x-auto">
        <button 
            onClick={() => setMode('CHAT')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === 'CHAT' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'}`}
        >
            <MessageSquare size={16} /> Chat Assistente
        </button>
        <button 
            onClick={() => setMode('ANALYZE')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === 'ANALYZE' ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-50'}`}
        >
            🔍 Analisar
        </button>
        <button 
            onClick={() => setMode('EDIT')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${mode === 'EDIT' ? 'bg-purple-100 text-purple-700' : 'text-gray-600 hover:bg-gray-50'}`}
        >
            ✨ Editor
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col relative">
        
        {/* CHAT INTERFACE */}
        {mode === 'CHAT' && (
            <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                    {chatHistory.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] md:max-w-[70%] p-3 rounded-2xl ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white border border-gray-200 text-gray-800 rounded-tl-none shadow-sm'}`}>
                                <div className="flex items-center gap-2 mb-1 opacity-70 text-xs">
                                    {msg.role === 'user' ? <User size={12}/> : <Bot size={12}/>}
                                    {msg.role === 'user' ? 'Você' : 'Gemini'}
                                </div>
                                <div className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</div>
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                             <div className="bg-white border border-gray-200 p-3 rounded-2xl rounded-tl-none shadow-sm">
                                 <Loader2 size={20} className="animate-spin text-indigo-600" />
                             </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>
                <form onSubmit={handleSendChat} className="p-3 border-t border-gray-200 bg-white flex gap-2">
                    <input 
                        type="text" 
                        value={chatMessage}
                        onChange={e => setChatMessage(e.target.value)}
                        placeholder="Pergunte algo ao Gemini..." 
                        className="flex-1 px-4 py-2 bg-gray-100 border-0 rounded-full focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <button 
                        type="submit" 
                        disabled={isLoading || !chatMessage.trim()}
                        className="p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                        <Send size={20} />
                    </button>
                </form>
            </>
        )}

        {/* IMAGE INTERFACE (ANALYZE / EDIT) */}
        {mode !== 'CHAT' && (
            <div className="flex-1 overflow-y-auto p-4">
                <div className="grid md:grid-cols-2 gap-6 h-full">
                    {/* Input */}
                    <div className="space-y-4">
                        <div 
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors h-64 bg-gray-50 relative overflow-hidden"
                        >
                            {selectedImage ? (
                                <img src={selectedImage} alt="Input" className="absolute inset-0 w-full h-full object-contain p-2" />
                            ) : (
                                <>
                                    <Camera size={40} className="text-gray-400 mb-2" />
                                    <span className="text-gray-500 font-medium">Tirar foto ou Upload</span>
                                </>
                            )}
                            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                        </div>
                        
                        <div className="flex gap-2">
                            <input 
                                type="text" 
                                value={promptText}
                                onChange={(e) => setPromptText(e.target.value)}
                                placeholder={mode === 'ANALYZE' ? "Ex: Liste os itens..." : "Ex: Remova o fundo..."}
                                className="flex-1 px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                        
                        <button 
                            onClick={handleProcessImage}
                            disabled={!selectedImage || isLoading}
                            className="w-full bg-indigo-600 disabled:bg-indigo-300 text-white py-3 rounded-xl font-bold shadow-sm hover:bg-indigo-700 transition-colors flex justify-center items-center gap-2"
                        >
                            {isLoading ? <Loader2 className="animate-spin" /> : <Wand2 size={18} />}
                            {isLoading ? 'Processando...' : (mode === 'ANALYZE' ? 'Analisar' : 'Gerar')}
                        </button>
                    </div>

                    {/* Result */}
                    <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 h-full min-h-[300px] flex flex-col">
                        <h3 className="font-bold text-gray-800 mb-2 flex items-center gap-2">Resultado</h3>
                        
                        <div className="flex-1 bg-white rounded-lg border border-gray-100 p-4 overflow-y-auto">
                            {mode === 'ANALYZE' ? (
                                <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap">
                                    {analysisResult || "O resultado aparecerá aqui."}
                                </div>
                            ) : (
                                <div className="h-full flex items-center justify-center">
                                    {resultImage ? (
                                        <img src={resultImage} alt="Generated" className="w-full h-full object-contain" />
                                    ) : (
                                        <span className="text-gray-400 flex flex-col items-center">
                                            <ImageIcon size={32} className="mb-2 opacity-50" />
                                            Aguardando...
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};