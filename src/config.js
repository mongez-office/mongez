import info from '../version.json';
export const VERSION = info.version;
export const VERSION_CODE = info.code;
export const RELEASE = info;
export const CONTACT = 'ahmedr.pro111@gmail.com';
export const PRIVACY = 'https://mongez-office.github.io/mongez/privacy.html';
export const DOWNLOAD_PAGE = 'https://mongez-office.github.io/mongez/download.html';
// Safe limits so big files never freeze the UI
export const LIMITS = { fileMB: 30, pdfPages: 150, ocrPdfPages: 5, imageMB: 15, tableRows: 200000, previewRows: 300 };
