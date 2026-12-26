/** People somebody does not want to see messages from or hear. Kept on this device only; the other person is not told. */
const KEY='ooooffice.hidden';
export function loadHidden():string[]{try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,500):[];}catch{return [];}}
export function saveHidden(ids:string[]){try{localStorage.setItem(KEY,JSON.stringify(ids));}catch{/* private mode: until the page is closed */}}
