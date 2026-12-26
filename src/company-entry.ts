/** The company picked just before going to Google, so coming back signed in carries on into it. Only for this tab, and only for a while. */
const KEY='ooooffice.company',FRESH_MS=10*60000;
export function rememberCompany(id:string){try{sessionStorage.setItem(KEY,JSON.stringify({id,at:Date.now()}));}catch{/* private mode: pick again after signing in */}}
export function takeCompany():string|null{try{const v=JSON.parse(sessionStorage.getItem(KEY)||'null');sessionStorage.removeItem(KEY);return v&&typeof v.id==='string'&&Date.now()-Number(v.at)<FRESH_MS?v.id:null;}catch{return null;}}
/** The same for deleting an account: it is confirmed after coming back from Google. */
const ERRAND='ooooffice.delete-account';
export function rememberDeletion(){try{sessionStorage.setItem(ERRAND,String(Date.now()));}catch{/* private mode: open it again after signing in */}}
export function takeDeletion(){try{const at=Number(sessionStorage.getItem(ERRAND)||0);sessionStorage.removeItem(ERRAND);return Date.now()-at<FRESH_MS;}catch{return false;}}
