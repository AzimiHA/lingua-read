import type { OCREngine, AppSettings } from '../types.js'
import type { IOcrService } from './IOcrService.js'
import { TesseractOcr } from './TesseractOcr.js'
import { GoogleVisionOcr } from './GoogleVisionOcr.js'
import { AzureOcr } from './AzureOcr.js'

export function createOcrService(
  engine: OCREngine,
  apiKey: string,
  settings: AppSettings,
  tessDataPath: string,
): IOcrService {
  switch (engine) {
    case 'tesseract': return new TesseractOcr(tessDataPath)
    case 'google':    return new GoogleVisionOcr(apiKey)
    case 'azure':     return new AzureOcr(apiKey, settings.apiKeys.azureRegion)
    default: throw new Error(`Unknown OCR engine: ${engine}`)
  }
}
