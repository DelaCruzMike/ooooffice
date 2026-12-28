/**
 * Companies with an office in the building. The lobby is open to everyone; going upstairs means picking your company and signing in.
 * Every company has its own copy of the building on the server: its own people, room, voice channels, settings, links and tasks.
 * The first company is written down here; the others are kept in the database and come from the server (`GET /companies`).
 */
export type Company={id:string;/** The name in two parts: the logo sets the second one in the brand colour. */name:[string,string];logo?:string;colour:string};
export const COMPANIES:readonly Company[]=[{id:'creator-support-ph',name:['Creator Support','PH OPC'],logo:'companies/creator-support-ph.png',colour:'#6b2459'}];
/** The company that was here first. Its settings are stored without a prefix, from before there could be others. */
export const HOME_COMPANY=COMPANIES[0].id;
export const companyName=(c:Company)=>c.name.filter(Boolean).join(' ');
export const isCompanyId=(id:unknown):id is string=>typeof id==='string'&&/^[a-z0-9-]{1,40}$/.test(id);
/** How the picker shows a company from the server's list. */
export const companyFrom=(c:{id:string;name:string}):Company=>COMPANIES.find(k=>k.id===c.id)??{id:c.id,name:[c.name,''],colour:'#4f6a41'};
/** "Sunny Side Agency, Inc." becomes "sunny-side-agency-inc": how a company is written in links and in the database. */
export const companySlug=(name:string)=>name.normalize('NFKD').replace(/[\u0300-\u036f’']/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,40).replace(/^-+|-+$/g,'');
/** What the owner of the app sees of a company: never who works there, only who runs it. */
export type CompanyEntry={id:string;name:string;/** In the list in the lobby. */listed:boolean;people:number;owners:string[]};
