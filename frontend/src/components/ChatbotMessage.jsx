import ReactMarkdown from 'react-markdown';

const markdownComponents = {
  h1: ({ children }) => (
    <h3 className="mb-2 mt-3 text-sm font-bold text-[#17324D] first:mt-0">{children}</h3>
  ),
  h2: ({ children }) => (
    <h3 className="mb-2 mt-3 text-sm font-bold text-[#17324D] first:mt-0">{children}</h3>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-3 text-sm font-bold text-[#17324D] first:mt-0">{children}</h3>
  ),
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => <strong className="font-bold text-[#17324D]">{children}</strong>,
  em: ({ children }) => <em className="text-slate-600">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-[#0D8BEA] pl-3 text-slate-600">
      {children}
    </blockquote>
  ),
};

export default function ChatbotMessage({ message, t }) {
  const isBot = message.sender === 'bot';
  const text = isBot ? t(message.text) : message.text;

  return (
    <div className={`flex items-end gap-2 ${isBot ? 'justify-start' : 'justify-end'}`}>
      {isBot && (
        <img
          src="/images/chatbot-mascot.png"
          alt=""
          aria-hidden="true"
          className="mb-1 h-7 w-7 shrink-0 rounded-full bg-white object-contain shadow-sm ring-1 ring-[#DCECF8]"
        />
      )}
      <div
        className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-sm leading-6 shadow-sm ${
          isBot
            ? 'rounded-bl-md border border-[#DCECF8] bg-white text-[#526575]'
            : 'rounded-br-md bg-[#0D8BEA] text-white'
        }`}
      >
        {isBot ? (
          <>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#075A9C]">
              {t('Trợ lý AI Grand Hotel')}
            </p>
            <div className="[&_h3:first-child]:mt-0 [&_p:last-child]:mb-0">
              <ReactMarkdown components={markdownComponents}>{text}</ReactMarkdown>
            </div>
          </>
        ) : (
          <p className="whitespace-pre-wrap">{text}</p>
        )}
      </div>
    </div>
  );
}

export function ChatbotTypingIndicator({ label }) {
  return (
    <div role="status" className="flex items-center gap-2 text-xs text-[#526575]">
      <img
        src="/images/chatbot-mascot.png"
        alt=""
        aria-hidden="true"
        className="h-7 w-7 rounded-full bg-white object-contain shadow-sm ring-1 ring-[#DCECF8]"
      />
      <div className="flex items-center gap-2 rounded-full border border-[#DCECF8] bg-white px-3 py-2 shadow-sm">
        <span>{label}</span>
        <span aria-hidden="true" className="flex gap-1">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0D8BEA]"
              style={{ animationDelay: `${dot * 120}ms` }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}
