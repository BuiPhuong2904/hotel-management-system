import { useLanguage } from '../context/useLanguage';

function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div
      aria-label={lang === 'vi' ? 'Language: Vietnamese' : 'Language: English'}
      className="inline-flex shrink-0 items-center rounded-lg border border-[#DCECF8] bg-white p-0.5 text-xs font-bold"
    >
      {['vi', 'en'].map((language) => (
        <button
          key={language}
          type="button"
          aria-pressed={lang === language}
          onClick={() => setLang(language)}
          className={`min-h-7 min-w-7 rounded-md px-1 sm:min-h-8 sm:min-w-8 sm:px-2 transition-colors ${
            lang === language
              ? 'bg-[#0D8BEA] text-white'
              : 'text-[#075A9C] hover:bg-[#E8F5FF]'
          }`}
        >
          {language.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export default LanguageToggle;
