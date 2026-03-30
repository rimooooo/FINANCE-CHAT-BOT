'use client';

import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';

const INITIAL_MESSAGE = {
  role: 'assistant',
  content: 'Hi! I am your Finance Assistant. Ask me about budgets, invoices, or financial reports. You can also upload a PDF file!',
};

export default function Home() {
  const [messages, setMessages] = useState(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [fileUploaded, setFileUploaded] = useState(false);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  // Load messages from localStorage after mount
  useEffect(() => {
    const saved = localStorage.getItem('finance-chat-history');
    if (saved) {
      setMessages(JSON.parse(saved));
    } else {
      setMessages([INITIAL_MESSAGE]);
    }
  }, []);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (messages !== null) {
      localStorage.setItem('finance-chat-history', JSON.stringify(messages));
    }
  }, [messages]);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

const sendMessage = async () => {
  if (!input.trim() || loading) return;

  const userMessage = { role: 'user', content: input };
  const updatedMessages = [...messages, userMessage];

  setMessages(updatedMessages);
  setInput('');
  setLoading(true);

  try {
    const mappedMessages = updatedMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let fileBase64 = null;
    let fileName = null;

   if (file) {
  try {
    fileBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const arrayBuffer = reader.result;
        const bytes = new Uint8Array(arrayBuffer);
        let binary = '';
        bytes.forEach((b) => (binary += String.fromCharCode(b)));
        const base64 = btoa(binary);
        console.log('File read successfully, base64 length:', base64.length);
        resolve(base64);
      };
      reader.onerror = (error) => {
        console.error('FileReader error:', error);
        reject(new Error('Could not read file. Please try moving it to Documents folder.'));
      };
      reader.readAsArrayBuffer(file);
    });
        fileName = file.name;
        console.log('File processed successfully:', fileName, 'Base64 length:', fileBase64?.length);
      } catch (fileError) {
        console.error('File processing error:', fileError);
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: 'Error processing the uploaded file. Please try again.' },
        ]);
        setLoading(false);
        return;
      }

      // Clear file after successful processing
      setFile(null);
      setFileUploaded(false);
      if (fileRef.current) fileRef.current.value = '';
    }


    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: mappedMessages,
        fileBase64,
        fileName,
      }),
    });

    if (!res.ok) {
      const errorData = await res.text();
      throw new Error(`API Error: ${res.status} - ${errorData}`);
    }

    const data = await res.json();
    setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
    } catch (error) {
      console.error('sendMessage error:', error);
      let errorMessage = 'Something went wrong. Please try again.';

      if (error instanceof TypeError && error.message.includes('fetch')) {
        errorMessage = 'Network error. Please check your connection and try again.';
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }

      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: errorMessage },
      ]);
    } finally {
    setLoading(false);
  }
};

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      // Validate file type
      if (selected.type !== 'application/pdf') {
        alert('Please upload a PDF file only.');
        return;
      }

      // Validate file size (max 10MB)
      if (selected.size > 10 * 1024 * 1024) {
        alert('File size must be less than 10MB.');
        return;
      }

      setFile(selected);
      setFileUploaded(true);
    }
  };

  const startNewChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setFile(null);
    setFileUploaded(false);
    localStorage.removeItem('finance-chat-history');
    if (fileRef.current) fileRef.current.value = '';
  };

  if (!messages) return null;

  return (
    <div className="flex flex-col h-screen bg-gray-50">

      {/* Header */}
      <div className="bg-white border-b px-6 py-4 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800">💼 Finance Assistant</h1>
          <p className="text-sm text-gray-500">Ask me about budgets, invoices & reports</p>
        </div>
        <button
          onClick={startNewChat}
          className="text-sm text-gray-500 hover:text-gray-800 border border-gray-300 hover:border-gray-400 px-4 py-2 rounded-xl transition"
        >
          + New Chat
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-xl px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-sm'
                  : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm shadow-sm'
              }`}
            >
              <ReactMarkdown>{msg.content}</ReactMarkdown>
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1 items-center h-4">
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* File upload preview */}
      {fileUploaded && (
        <div className="px-4 py-2 bg-blue-50 border-t border-blue-100 flex items-center gap-2 text-sm text-blue-700">
          <span>📎</span>
          <span className="truncate">{file?.name}</span>
          <button
            onClick={() => { setFile(null); setFileUploaded(false); if (fileRef.current) fileRef.current.value = ''; }}
            className="ml-auto text-blue-400 hover:text-blue-600"
          >
            ✕
          </button>
        </div>
      )}

      {/* Input */}
      <div className="bg-white border-t px-4 py-4 flex items-center gap-3">
        {/* File upload button */}
        <label className="cursor-pointer text-gray-400 hover:text-gray-600 transition">
          <span className="text-xl">📎</span>
          <input
            type="file"
            accept=".pdf,.txt"
            className="hidden"
            onChange={handleFileChange}
            ref={fileRef}
          />
        </label>

        <textarea
          rows={1}
          className="flex-1 resize-none border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ask about budgets, invoices, reports... or upload a PDF!"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
        />
        <button
          onClick={sendMessage}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-3 rounded-xl text-sm font-medium transition"
        >
          {loading ? 'Sending...' : 'Send'}
        </button>
      </div>

    </div>
  );
}
