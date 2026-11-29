// İSTEMCİ TARAFI: Yüklenen belgeden düz metin çıkarır (dosya sunucuya ya da yapay zekâya gitmez;
// yalnız çıkarılan metin podcast diyaloğu için kullanılır).
//
// Önceden her dosya FileReader.readAsText ile okunuyordu: PDF ve DOCX ikili biçimler olduğu için
// ortaya sıkıştırılmış ham veri çıkıyor ve yapay zekâ "PDF verisini okuyamıyorum" diye yanıt veriyordu.

/** Yükleme alanının kabul ettiği türler (uzantı + MIME; bazı sistemler türü boş bildirir). */
export const DOCUMENT_ACCEPT = [
  '.pdf', 'application/pdf',
  '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt', 'text/plain',
  '.md', 'text/markdown',
].join(',');

/** Çıkarılan metnin üst sınırı; sunucu da diyalog için en fazla 60.000 karakter kabul eder. */
const MAX_CHARS = 60_000;
/** Okunacak en fazla PDF sayfası (çok büyük belgelerde tarayıcıyı kilitlememek için). */
const MAX_PDF_PAGES = 300;

/** Kullanıcıya gösterilebilir okuma hatası. */
export class DocumentReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DocumentReadError';
  }
}

type DocumentKind = 'pdf' | 'docx' | 'doc' | 'text' | 'unknown';

export function documentKind(file: Pick<File, 'name' | 'type'>): DocumentKind {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || name.endsWith('.docx')) return 'docx';
  if (type === 'application/msword' || name.endsWith('.doc')) return 'doc';
  if (type.startsWith('text/') || /\.(txt|md|markdown)$/.test(name)) return 'text';
  return 'unknown';
}

/** Kabul edilen bir belge mi (yükleme alanındaki doğrulama için). */
export function isSupportedDocument(file: Pick<File, 'name' | 'type'>): boolean {
  const kind = documentKind(file);
  return kind === 'pdf' || kind === 'docx' || kind === 'text';
}

/** Belgenin düz metnini döner. Okunamazsa ne yapılacağını söyleyen DocumentReadError fırlatır. */
export async function extractDocumentText(file: File): Promise<string> {
  const kind = documentKind(file);
  let text: string;

  switch (kind) {
    case 'pdf':
      text = reflowPdfLines(await extractPdfText(file));
      break;
    case 'docx':
      text = await extractDocxText(file);
      break;
    case 'text':
      text = await file.text();
      break;
    case 'doc':
      throw new DocumentReadError(
        `${file.name}: Eski Word (.doc) biçimi desteklenmiyor. Dosyayı .docx ya da PDF olarak kaydedip tekrar yükleyin.`,
      );
    default:
      throw new DocumentReadError(`${file.name}: Bu dosya türü desteklenmiyor. PDF, Word (.docx) ya da metin dosyası yükleyin.`);
  }

  const normalized = normalizeText(text);
  if (normalized.length < 20) {
    throw new DocumentReadError(
      kind === 'pdf'
        ? `${file.name}: PDF'te okunabilir metin bulunamadı. Taranmış (resim) bir PDF olabilir; metni kopyalayıp "Metin Gir" sekmesine yapıştırın.`
        : `${file.name}: Dosyada okunabilir metin bulunamadı.`,
    );
  }
  return normalized.length > MAX_CHARS ? normalized.slice(0, MAX_CHARS) : normalized;
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await loadingTask.promise;
  } catch (error) {
    await loadingTask.destroy().catch(() => undefined);
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new DocumentReadError(`${file.name}: PDF parola korumalı. Parolasız bir kopya yükleyin.`);
    }
    throw new DocumentReadError(`${file.name}: PDF açılamadı; dosya bozuk olabilir.`);
  }

  try {
    const pages: string[] = [];
    let length = 0;
    const pageCount = Math.min(doc.numPages, MAX_PDF_PAGES);
    for (let number = 1; number <= pageCount && length < MAX_CHARS; number++) {
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      let pageText = '';
      for (const item of content.items) {
        if ('str' in item) {
          pageText += item.str + (item.hasEOL ? '\n' : '');
        }
      }
      pages.push(pageText);
      length += pageText.length;
      page.cleanup();
    }
    return pages.join('\n\n');
  } finally {
    // Çalışanı (worker) ve belge kaynaklarını bırak.
    await loadingTask.destroy();
  }
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  } catch {
    throw new DocumentReadError(`${file.name}: Word dosyası açılamadı; dosya bozuk olabilir.`);
  }
}

/**
 * PDF satırları görsel kırılımdır, cümle sonu değildir: paragraf içindeki tek satır sonları boşluğa
 * çevrilir, satır sonundaki heceleme tiresi kaldırılır. Boş satırla ayrılan paragraflar korunur.
 */
function reflowPdfLines(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').replace(/[ \t]*\n[ \t]*/g, ' '))
    .join('\n\n');
}

/** Satır sonlarını ve boşlukları sadeleştirir, kontrol karakterlerini atar. */
function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
