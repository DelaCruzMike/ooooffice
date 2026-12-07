// Who the office staff are and when they work. Kept free of runtime imports so the server, the client and the tests can
// all use it.

/** Office hours, minutes after midnight Manila time: 8 working hours, a 1-hour lunch in the middle and two 15-minute breaks. */
export const OFFICE_SHIFT={start:9*60,end:18*60,morningBreak:10*60+30,lunch:13*60,afternoonBreak:15*60+30,breakLength:15,lunchLength:60};
export type OfficePhase='off'|'work'|'break'|'lunch';
/** Where someone is in their day. `offset` (minutes) staggers each person a little so the floor never moves as one. */
export function officePhase(minutes:number,offset=0):OfficePhase{const s=OFFICE_SHIFT,m=((minutes%1440)+1440)%1440;
 if(m<s.start+offset/2||m>=s.end+offset/2)return 'off';
 if(m>=s.lunch+offset&&m<s.lunch+offset+s.lunchLength)return 'lunch';
 for(const b of[s.morningBreak,s.afternoonBreak])if(m>=b+offset&&m<b+offset+s.breakLength)return 'break';
 return 'work';}
/** The time of day in Manila (UTC+8, no daylight saving), in minutes after midnight. */
export function manilaMinutes(now=Date.now()){const d=new Date(now+8*3600e3);return d.getUTCHours()*60+d.getUTCMinutes()+d.getUTCSeconds()/60;}

/** Body shape beyond the avatar options: height and girth relative to an average adult, a pregnancy bump, a full-sleeve tattoo. */
export type StaffBody={height?:number;girth?:number;belly?:boolean;sleeve?:'left'};
export type StaffInfo={
 /** Job title on the name badge (instead of the role). */
 title?:string;
 /** Office staff: the seat they work at, and minutes to stagger their day. */
 desk?:string;offset?:number;
 /** Guards and custodians: the room on floor 2 they return to between rounds. */
 base?:'hr-security'|'hr-custodians';
 /** Plays the guitar on breaks. */
 plays?:boolean;
 body?:StaffBody;
};
/** By name (every staff name is unique in the building). */
export const STAFF:Record<string,StaffInfo>={
 // Administration & HR office staff.
 'Daisy':{title:'HR Manager',desk:'hr-manager-desk',offset:0,body:{height:.89,girth:.93}},
 'RJ':{title:'Vice President',desk:'hr-vp-rj-desk',offset:6,body:{height:.9,girth:1.13}},
 'Ding Dong':{title:'Vice President',desk:'hr-vp-dingdong-desk',offset:-6,body:{height:.99,sleeve:'left'}},
 'Adrian':{title:'HR',desk:'hr-employees-desk-2',offset:-4,body:{height:1.01,girth:1.25}},
 'Marie':{title:'HR',desk:'hr-employees-desk-3',offset:2,body:{height:.91,belly:true}},
 'D':{title:'HR',desk:'hr-employees-desk-4',offset:8,body:{height:.95}},
 'Lars':{title:'Recruitment',desk:'hr-recruitment-desk-2',offset:-8,body:{height:1}},
 'Edward':{title:'Recruitment',desk:'hr-recruitment-desk-3',offset:4,body:{height:1}},
 'Jessica':{title:'Recruitment',desk:'hr-recruitment-desk-4',offset:-2,body:{height:.93}},
 // Security works out of the security room on floor 2; custodians out of the custodians' room.
 'Chester':{base:'hr-security'},'Jay-R':{base:'hr-security'},'Raymond':{base:'hr-security'},
 'Ate Neko':{base:'hr-custodians'},'Ate Minda':{base:'hr-custodians'},'Joms':{base:'hr-custodians',plays:true},'Lai':{base:'hr-custodians',body:{height:.9}},
};
export const staffInfo=(name:string):StaffInfo=>STAFF[name]??{};
