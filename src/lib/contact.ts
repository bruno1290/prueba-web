export const WHATSAPP_NUMBER = '56959480660';
export const PHONE_DISPLAY = '+56 9 5948 0660';
export const INSTAGRAM_URL = 'https://www.instagram.com/dropped.cl/';
export const INSTAGRAM_HANDLE = '@dropped.cl';
// Abre directo el chat (DM) con @dropped.cl. Instagram no permite precargar el texto.
export const INSTAGRAM_DM = 'https://ig.me/m/dropped.cl';
// Con ref, Instagram avisa al panel qué cotización abrió el chat (cuando la API esté conectada).
export const instagramDmWithRef = (ref: string) => `${INSTAGRAM_DM}?ref=cot_${ref}`;

export const whatsappLink = (text?: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
