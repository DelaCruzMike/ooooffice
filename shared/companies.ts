/**
 * Companies with an office in the building. The lobby is open to everyone; going upstairs means picking your company and signing in.
 * There is one building today, so one company. A second one needs its own office on the server (its own room, members, work links and
 * voice channels) before it is added here: until then its people would land among the first company's.
 */
export type Company={id:string;/** The name in two parts: the logo sets the second one in the brand colour. */name:[string,string];logo:string;colour:string};
export const COMPANIES:readonly Company[]=[{id:'creator-support-ph',name:['Creator Support','PH OPC'],logo:'companies/creator-support-ph.png',colour:'#6b2459'}];
export const companyName=(c:Company)=>c.name.join(' ');
export const companyById=(id:unknown)=>COMPANIES.find(c=>c.id===id);
/** The company someone asked to enter. Pages from before the picker name none: with a single company that is still clear, with more it is refused. */
export function requestedCompany(id:unknown,companies:readonly Company[]=COMPANIES){return id===undefined?companies.length===1?companies[0]:undefined:companies.find(c=>c.id===id);}
