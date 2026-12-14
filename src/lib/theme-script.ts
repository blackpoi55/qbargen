export const THEME_KEY = "qbargen-theme";

/** ใส่ใน <head> เพื่อตั้งโหมดก่อนวาดหน้าแรก จอจะได้ไม่วาบขาว */
export const SET_THEME = `(function(){var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;
