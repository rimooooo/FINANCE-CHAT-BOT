import Groq from 'groq-sdk';
import { extractText } from 'unpdf';
import { tavily } from '@tavily/core';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const tavilyClient = tavily({ apiKey: process.env.TAVILY_API_KEY });

// Decide if the message needs a web search
function needsWebSearch(message) {
  const keywords = [
    'price', 'stock', 'market', 'news', 'today', 'current', 'latest',
    'rate', 'exchange', 'inflation', 'gdp', 'interest rate', 'crypto',
    'bitcoin', 'nasdaq', 'sensex', 'nifty', 'dollar', 'rupee', 'live',
  ];
  const lower = message.toLowerCase();
  return keywords.some((k) => lower.includes(k));
}

export async function POST(request) {
  try {
    const body = await request.json();
    let { messages, fileBase64, fileName } = body;

    // Handle file upload
    if (fileBase64) {
      try {
        const buffer = Buffer.from(fileBase64, 'base64');
        const { text: fileText } = await extractText(new Uint8Array(buffer));
        messages = [
          {
            role: 'user',
            content: `I have uploaded a document called "${fileName}". Here is its content:\n\n${fileText}\n\nPlease remember this for our conversation.`,
          },
          {
            role: 'assistant',
            content: 'I have read the document. You can now ask me questions about it.',
          },
          ...messages,
        ];
      } catch (pdfError) {
        console.error('PDF processing error:', pdfError);
      }
    }

    // Check if latest user message needs web search
    const lastUserMessage = messages.filter((m) => m.role === 'user').pop();
    let searchContext = '';

    if (lastUserMessage && needsWebSearch(lastUserMessage.content)) {
      try {
        console.log('Searching web for:', lastUserMessage.content);
        const searchResult = await tavilyClient.search(lastUserMessage.content, {
          searchDepth: 'basic',
          maxResults: 3,
        });
        const results = searchResult.results
          .map((r) => `Source: ${r.url}\n${r.content}`)
          .join('\n\n');
        searchContext = `Here is some real-time web search data to help answer the question:\n\n${results}\n\n`;
        console.log('Search completed, results found:', searchResult.results.length);
      } catch (searchError) {
        console.error('Search error:', searchError);
      }
    }

    // Filter out leading assistant message
    const filtered = messages.filter((_, i) => !(i === 0 && messages[0].role === 'assistant'));

    // Inject search context into system prompt if available
    const systemPrompt = `You are an expert Finance Assistant. You help users with:
- Budget planning and analysis
- Invoice management and tracking
- Financial reports and summaries
- Expense tracking and forecasting
- General financial advice
- Real-time market data and news

Always respond in a clear, professional, and concise manner.
If a question is not finance-related, politely redirect the user to finance topics.
${searchContext ? `\n${searchContext}` : ''}`;

    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        ...filtered,
      ],
      max_tokens: 1024,
    });

    const text = response.choices[0].message.content;
    return Response.json({ message: text });

  } catch (error) {
    console.error('Groq API Error:', error);
    return Response.json({ message: error.message }, { status: 500 });
  }
}