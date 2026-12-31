import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import Backend from 'i18next-http-backend';
function englishDocument() {
  localStorage.setItem('i18nextLng', 'en');
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
}
englishDocument();
const changeLanguage = i18n.changeLanguage.bind(i18n);
i18n.changeLanguage = (...args) => changeLanguage('en', args[1]);
i18n.use(Backend).use(initReactI18next).init({
  lng: 'en', fallbackLng: 'en', supportedLngs: ['en'], load: 'languageOnly', debug: false,
  backend: { loadPath: import.meta.env.BASE_URL + 'locales/{{lng}}/{{ns}}.json?v=2.7' },
  interpolation: { escapeValue: false },
});
i18n.on('languageChanged', englishDocument);
window.addEventListener('storage', event => { if (event.key === 'i18nextLng') englishDocument(); });
export default i18n;
