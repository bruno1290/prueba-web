export const WHATSAPP_NUMBER = '56959480660';
export const PHONE_DISPLAY = '+56 9 5948 0660';
export const INSTAGRAM_URL = 'https://www.instagram.com/dropped.cl/';
export const INSTAGRAM_HANDLE = '@dropped.cl';
// Abre directo el chat (DM) con @dropped.cl. Instagram no permite precargar el texto.
export const INSTAGRAM_DM = 'https://ig.me/m/dropped.cl';

export const whatsappLink = (text?: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
