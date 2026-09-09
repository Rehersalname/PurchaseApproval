import i18next from "i18next"
import type { RequestHandler } from "express"
import en from "../locales/en/translation.json"

if (!i18next.isInitialized) {
  void i18next.init({
    lng: "en",
    fallbackLng: "en",
    supportedLngs: ["en"],
    preload: ["en"],
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  })
}

export const i18nMiddleware: RequestHandler = (req, _res, next) => {
  req.language = "en"
  req.languages = ["en"]
  req.i18n = i18next
  req.t = i18next.t.bind(i18next)
  next()
}
