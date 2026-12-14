/** ใส่ใน <head> เพราะเบราว์เซอร์อาจส่งสัญญาณว่าติดตั้งได้ก่อนที่ React จะเริ่มทำงาน */
export const CAPTURE_PROMPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;dispatchEvent(new Event("installprompt"))})`;
