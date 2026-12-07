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
 'Dee':{title:'HR',desk:'hr-employees-desk-4',offset:8,body:{height:.95}},
 'Larz':{title:'Recruitment',desk:'hr-recruitment-desk-2',offset:-8,body:{height:1}},
 'Edward':{title:'Recruitment',desk:'hr-recruitment-desk-3',offset:4,body:{height:1}},
 'Cheska':{title:'Recruitment',desk:'hr-recruitment-desk-4',offset:-2,body:{height:.93}},
 // Security works out of the security room on floor 2; custodians out of the custodians' room.
 'Chester':{base:'hr-security'},'Jay-R':{base:'hr-security'},'Raymond':{base:'hr-security'},
 'Ate Neko':{base:'hr-custodians'},'Ate Minda':{base:'hr-custodians'},'Joms':{base:'hr-custodians',plays:true},'Lai':{base:'hr-custodians',body:{height:.9}},
};
export const staffInfo=(name:string):StaffInfo=>STAFF[name]??{};

/**
 * What people say when you talk to them, one line per chat, in turn. `{greeting}` becomes good morning, good afternoon or
 * good evening for the time of day in Manila. People without their own lines use their role's.
 */
export const LINES:Record<string,string[]>={
 'Daisy':['{greeting}! How can HR help you today?','Leave requests? File them before Friday, ha.','Payroll cut-off is on the 15th and the 30th.','Kumain ka na? Don\'t skip lunch.','Please update your 201 file when you can.','My door is always open.'],
 'RJ':['{greeting}!','Busy day, but come in, come in.','Let\'s catch up after the meeting.','Coffee first, then numbers.','Great work this week, team.'],
 'Ding Dong':['{greeting}, boss!','What\'s the update?','Keep it up, team.','Let\'s make this quarter count.','Lunch later? My treat. Joke lang!'],
 'Adrian':['{greeting}!','Need a certificate of employment? I\'ll prepare it.','Benefits enrolment is open this week.','Merienda later?','One sec, finishing this report.'],
 'Marie':['{greeting}!','Baby\'s kicking a lot today.','Can you pass me that? Thank you!','Team birthday on Friday, don\'t forget!','Water break, everyone.'],
 'Dee':['{greeting}!','Your schedule is up on the board.','Attendance looks great this month.','I\'ll email you the form.','Kape tayo mamaya?'],
 'Larz':['{greeting}!','We\'re hiring! Know anyone good?','Interviews all afternoon today.','The referral bonus is still on.','One more candidate to call.'],
 'Edward':['{greeting}.','Screening applicants today.','Send your referrals my way.','Initial interviews at 2.','Back-to-back calls today.'],
 'Cheska':['{greeting}!','Onboarding starts on Monday.','Have you met the new hires? They\'re so nice!','Wait lang, I\'m on a call.','Welcome to the team!'],
 'Joms':['{greeting}!','Jamming tayo mamaya?','Linis muna, then guitar.','Any song requests?','Salamat, boss!'],
 'Lai':['{greeting} po!','Ingat po, basa pa ang sahig.','Linis lang po muna dito.','Salamat po!','Ingat po sa pagdaan.'],
 'Paolo':['{greeting}!','Want to hear a song?','Jamming later after work?','This one\'s an original.'],
};
export const ROLE_LINES:Record<string,string[]>={
 guard:['{greeting} po!','ID niyo po?','All clear on this floor.','Ingat po.','Nandito lang po ako kung may kailangan kayo.'],
 custodian:['{greeting} po!','Ingat po, basa pa ang sahig.','Pakitapon po sa tamang basurahan, ha.','Salamat po!','Malinis na po dito.'],
 musician:['{greeting}!','Want to hear a song?','Jamming later?'],
 office:['{greeting}!','Busy day today.','Kumain ka na?'],
 bartender:['{greeting}! What can I get you?','Coffee or something cold?','Enjoy your drink!'],
 'lobby-security':['{greeting}! Welcome to Ooooffice.','Please keep your ID visible.','Have a good day!'],
 ambient:['Hi!','Nice office, right?','Have a good one!'],
};
export function greeting(minutes:number){const m=((minutes%1440)+1440)%1440;return m<12*60?'Good morning':m<18*60?'Good afternoon':'Good evening';}
/** The n-th thing this person says (lines rotate in order). */
export function staffLine(name:string,profile:string,n:number,minutes:number){const lines=LINES[name]??ROLE_LINES[profile]??['Hi!'];return lines[n%lines.length].replace('{greeting}',greeting(minutes));}
