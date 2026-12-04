import { useCallback, useRef, useState } from 'react';
import { getErrorMessage } from '../services/apiClient';
import { sendChatbotMessage as requestChatbotReply } from '../services/chatbotService';

const MAX_HISTORY = 10;

export function useChatbot(initialGreeting) {
  const [messages, setMessages] = useState(() => [
    { id: 0, sender: 'bot', text: initialGreeting },
  ]);
  const [isSending, setIsSending] = useState(false);
  const nextMessageId = useRef(1);
  const sending = useRef(false);

  const sendText = useCallback(async (value) => {
    const message = typeof value === 'string' ? value.trim() : '';
    if (!message || sending.current) return;

    sending.current = true;
    setIsSending(true);
    const history = messages
      .filter((item) => !item.isError)
      .slice(-MAX_HISTORY)
      .map((item) => ({
        role: item.sender === 'user' ? 'user' : 'model',
        text: item.text,
      }));
    setMessages((current) => [
      ...current,
      { id: nextMessageId.current++, sender: 'user', text: message },
    ]);

    try {
      const reply = await requestChatbotReply(message, history);
      setMessages((current) => [
        ...current,
        { id: nextMessageId.current++, sender: 'bot', text: reply },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: nextMessageId.current++,
          sender: 'bot',
          text: getErrorMessage(
            error,
            error instanceof Error ? error.message : 'Chatbot tạm thời không phản hồi. Vui lòng thử lại.',
          ),
          isError: true,
        },
      ]);
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  }, [messages]);

  return { messages, isSending, sendText };
}
