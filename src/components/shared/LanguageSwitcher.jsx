import { Globe } from 'lucide-react';
export default function LanguageSwitcher() {
  return <button disabled title="English is currently the available language"
    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded">
    <Globe className="w-4 h-4" /><span>English</span>
  </button>;
}
