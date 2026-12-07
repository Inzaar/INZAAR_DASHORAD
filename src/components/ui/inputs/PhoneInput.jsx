import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { AsYouType, isValidPhoneNumber } from 'libphonenumber-js';
import { useTranslation } from 'react-i18next';

const DEFAULT_COUNTRIES = [
  { name: 'Pakistan', flag: 'https://flagcdn.com/w80/pk.png', code: '+92', cca2: 'PK' },
  { name: 'India', flag: 'https://flagcdn.com/w80/in.png', code: '+91', cca2: 'IN' },
  { name: 'United States', flag: 'https://flagcdn.com/w80/us.png', code: '+1', cca2: 'US' },
  { name: 'United Kingdom', flag: 'https://flagcdn.com/w80/gb.png', code: '+44', cca2: 'GB' },
  { name: 'Canada', flag: 'https://flagcdn.com/w80/ca.png', code: '+1', cca2: 'CA' },
  { name: 'Australia', flag: 'https://flagcdn.com/w80/au.png', code: '+61', cca2: 'AU' },
  { name: 'Germany', flag: 'https://flagcdn.com/w80/de.png', code: '+49', cca2: 'DE' },
  { name: 'France', flag: 'https://flagcdn.com/w80/fr.png', code: '+33', cca2: 'FR' },
  { name: 'United Arab Emirates', flag: 'https://flagcdn.com/w80/ae.png', code: '+971', cca2: 'AE' },
  { name: 'Saudi Arabia', flag: 'https://flagcdn.com/w80/sa.png', code: '+966', cca2: 'SA' },
  { name: 'Bangladesh', flag: 'https://flagcdn.com/w80/bd.png', code: '+880', cca2: 'BD' },
  { name: 'Malaysia', flag: 'https://flagcdn.com/w80/my.png', code: '+60', cca2: 'MY' },
  { name: 'Singapore', flag: 'https://flagcdn.com/w80/sg.png', code: '+65', cca2: 'SG' },
  { name: 'South Africa', flag: 'https://flagcdn.com/w80/za.png', code: '+27', cca2: 'ZA' },
  { name: 'New Zealand', flag: 'https://flagcdn.com/w80/nz.png', code: '+64', cca2: 'NZ' },
  { name: 'Turkey', flag: 'https://flagcdn.com/w80/tr.png', code: '+90', cca2: 'TR' },
  { name: 'Egypt', flag: 'https://flagcdn.com/w80/eg.png', code: '+20', cca2: 'EG' },
  { name: 'Qatar', flag: 'https://flagcdn.com/w80/qa.png', code: '+974', cca2: 'QA' },
  { name: 'Oman', flag: 'https://flagcdn.com/w80/om.png', code: '+968', cca2: 'OM' },
  { name: 'Kuwait', flag: 'https://flagcdn.com/w80/kw.png', code: '+965', cca2: 'KW' },
  { name: 'Bahrain', flag: 'https://flagcdn.com/w80/bh.png', code: '+973', cca2: 'BH' },
  { name: 'Nigeria', flag: 'https://flagcdn.com/w80/ng.png', code: '+234', cca2: 'NG' },
  { name: 'Kenya', flag: 'https://flagcdn.com/w80/ke.png', code: '+254', cca2: 'KE' }
].sort((a, b) => a.name.localeCompare(b.name));

function FlagImage({ country, className }) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [country?.flag]);

  if (!country?.flag || hasError) {
    return (
      <span className={`${className} inline-flex items-center justify-center bg-gray-100 text-[9px] font-semibold text-gray-600 border border-gray-200`}>
        {country?.cca2 || ''}
      </span>
    );
  }

  return (
    <img
      src={country.flag}
      alt={country.cca2 || ''}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

function PhoneInput({ value, onChange, name, label = "Phone number", containerClassName = "", isError = false }) {
  const { t } = useTranslation();
  const [countries] = useState(DEFAULT_COUNTRIES);
  const [selectedCountry, setSelectedCountry] = useState(DEFAULT_COUNTRIES.find(c => c.cca2 === 'PK') || DEFAULT_COUNTRIES[0]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [isValid, setIsValid] = useState(true);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  // Sync internal state with external value if needed
  useEffect(() => {
    if (value && typeof value === 'string') {
      if (value.startsWith('+')) {
        const sortedByCodeLength = [...DEFAULT_COUNTRIES].sort((a, b) => b.code.length - a.code.length);
        const matched = sortedByCodeLength.find(c => value.startsWith(c.code));
        if (matched) {
          const rest = value.slice(matched.code.length);
          if (matched.cca2 !== selectedCountry.cca2) {
            setSelectedCountry(matched);
          }
          if (rest !== phoneNumber) {
            setPhoneNumber(rest);
          }
          if (rest.length > 0) {
            const valid = isValidPhoneNumber(matched.code + rest, matched.cca2) || (rest.length >= 10 && rest.length <= 11);
            setIsValid(valid);
          }
          return;
        }
      }
      const cleanVal = value.replace(/\D/g, '');
      if (cleanVal !== phoneNumber) {
        setPhoneNumber(cleanVal);
      }
      if (cleanVal.length > 0) {
        const valid = isValidPhoneNumber(selectedCountry.code + cleanVal, selectedCountry.cca2) || (cleanVal.length >= 10 && cleanVal.length <= 11);
        setIsValid(valid);
      }
    } else if (!value && phoneNumber !== '') {
      setPhoneNumber('');
      setIsValid(true);
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCountrySelect = (country) => {
    setSelectedCountry(country);
    setIsOpen(false);

    const formatter = new AsYouType(country.cca2);
    const formattedValue = formatter.input(phoneNumber);
    setPhoneNumber(formattedValue);

    let valid = true;
    if (formattedValue.length > 0) {
      valid = isValidPhoneNumber(country.code + formattedValue.replace(/\D/g, ''), country.cca2) || (formattedValue.replace(/\D/g, '').length >= 10 && formattedValue.replace(/\D/g, '').length <= 11);
    }
    setIsValid(valid);

    const rawValue = formattedValue.replace(/\D/g, '');
    const finalNumber = country.code + rawValue;
    onChange({ target: { name, value: finalNumber } });
  };

  const handlePhoneChange = (e) => {
    const rawValue = e.target.value.replace(/\D/g, '');
    if (rawValue.length > 11) return;

    setPhoneNumber(rawValue);

    let valid = true;
    if (rawValue.length > 0) {
      valid = isValidPhoneNumber(selectedCountry.code + rawValue, selectedCountry.cca2) || (rawValue.length >= 10 && rawValue.length <= 11);
    }
    setIsValid(valid);

    const finalNumber = selectedCountry.code + rawValue;
    onChange({ target: { name, value: finalNumber } });
  };

  const filteredCountries = countries.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.code.includes(searchTerm)
  );

  const containerClasses = containerClassName || 'max-w-[500px] w-full relative mb-1';

  return (
    <div className={containerClasses}>
      {label && <label className='text-xs sm:text-[14px] md:text-[15px] font-medium text-[#18181B] mb-1 block leading-tight'>{t('auth.phone_number', label)}</label>}
      <div className={`flex items-center w-full h-[46px] sm:h-[52px] border rounded transition-all duration-200 focus-within:ring-1 ${(!isValid && phoneNumber.length > 0) || isError
        ? 'border-red-500 focus-within:border-red-500 focus-within:ring-red-500'
        : 'border-[#71717A]/30 focus-within:border-[#71717A] focus-within:ring-[#71717A]'
        }`}>

        {/* Flag Selector */}
        <div className='relative h-full' ref={dropdownRef}>
          <button
            type="button"
            onClick={toggleDropdown}
            className='flex items-center gap-1.5 sm:gap-2 h-full px-2.5 sm:px-3 border-r border-[#71717A]/20 hover:bg-gray-50 transition-colors rounded-l'
          >
            <FlagImage
              country={selectedCountry}
              className='w-5 sm:w-6 h-3.5 sm:h-4 object-cover rounded-[2px] shrink-0 border border-black/10'
            />
            <span className='text-xs sm:text-[14px] text-[#71717A] font-medium'>{selectedCountry?.code}</span>
            <ChevronDown size={14} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {isOpen && (
            <div className='absolute top-full left-0 mt-1 w-[250px] max-h-[300px] bg-white border border-gray-200 rounded shadow-lg z-[9999] overflow-hidden flex flex-col'>
              <div className='p-2 border-b border-gray-100'>
                <input
                  type="text"
                  placeholder={t('auth.search_country', 'Search country...')}
                  className='w-full p-2 text-xs sm:text-sm border border-gray-200 rounded outline-none focus:border-[#71717A]'
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoFocus
                />
              </div>
              <div className='overflow-y-auto'>
                {isLoading ? (
                  <div className='p-3 text-xs sm:text-sm text-gray-500 text-center'>{t('auth.loading_countries', 'Loading countries...')}</div>
                ) : filteredCountries.length === 0 ? (
                  <div className='p-3 text-xs sm:text-sm text-gray-500 text-center'>{t('auth.no_countries_found', 'No countries found')}</div>
                ) : (
                  filteredCountries.map((country, idx) => (
                    <button
                      key={`${country.cca2}-${idx}`}
                      type="button"
                      onClick={() => handleCountrySelect(country)}
                      className='w-full flex items-center gap-3 px-3 py-2 hover:bg-gray-50 text-left transition-colors'
                    >
                      <FlagImage
                        country={country}
                        className='w-5 h-3.5 object-cover rounded-[2px] shrink-0 border border-black/10'
                      />
                      <span className='text-xs sm:text-sm text-gray-700 flex-1'>{country.name}</span>
                      <span className='text-xs text-gray-400'>{country.code}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Number Input */}
        <input
          type="tel"
          placeholder={t('auth.enter_phone_number', 'enter phone number')}
          className='flex-1 h-full outline-none text-[#71717A] text-xs sm:text-[14px] px-2.5 sm:px-3 bg-transparent'
          value={phoneNumber}
          onChange={handlePhoneChange}
        />
      </div>
      {!isValid && phoneNumber.length > 0 && (
        <p className='text-xs text-red-500 mt-1'>{t('auth.invalid_phone_number', 'Invalid phone number for')} {selectedCountry.name}</p>
      )}
    </div>
  )
}

export default PhoneInput