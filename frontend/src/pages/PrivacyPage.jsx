import React from 'react'
import { useLanguage } from '../context/LanguageContext'

const PrivacyPage = () => {
  const { t } = useLanguage();
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-4">{t('privacyTitle')}</h1>
      <div className="space-y-4 text-gray-700">
        <p>{t('privacyIntro')}</p>
        <p>{t('privacyStorage')}</p>
        <p>{t('privacyContact')}</p>
      </div>
    </div>
  )
}

export default PrivacyPage


