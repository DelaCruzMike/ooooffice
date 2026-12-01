import {FLOORS,floorConfig,type FloorId} from './building.js';

export type ReceptionContext={currentFloor:FloorId;localPreview:boolean};
export type ReceptionReply={topic:string;text:string};
export const RECEPTION_QUESTIONS=[
 'Which floors are open?',
 'Where is IT?',
 'Where is Social Media?',
 'How do I use the elevator?',
 'Where can I get coffee?',
 'How do I get office access?',
] as const;

export function receptionWelcome({currentFloor}:ReceptionContext){
 const floor=floorConfig(currentFloor);
 return `Welcome to ooooffice! You’re on ${floor.id==='G'?'the ground floor':`Floor ${floor.id}`} — ${floor.name}. I can help with departments, the elevator, lobby amenities, access, and getting around. What would you like to know?`;
}

function describeFloor(id:FloorId){
 const floor=floorConfig(id),label=id==='G'?'G · Ground floor':`Floor ${id}`;
 return `${label} — ${floor.name}${floor.prepared?'':'. Under preparation; this department’s office is not ready yet'}.`;
}

/** Local building concierge: answers come from the floor plan and known controls. */
export function receptionAnswer(question:string,context:ReceptionContext):ReceptionReply{
 const q=question.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
 const reply=(topic:string,text:string)=>({topic,text});
 if(/\b(where am i|what floor am i|which floor am i|what floor is this|which floor is this|current floor)\b/.test(q))return reply('location',`You’re on ${describeFloor(context.currentFloor)} You can find your current room in the top-left location label and on the floor plan.`);
 if(/\b(access|permission|approved|approval|sign in|signin|log in|login|join|locked|restricted|account)\b/.test(q))return reply('access',context.localPreview
  ?'You’re exploring the local preview, so no login is needed to roam around and try the rooms. To meet real teammates, choose “Join shared lobby.” In the shared office, department floors require approval and the appropriate floor access; an administrator handles requests.'
  :'The ground-floor lobby is available to visitors. Department floors require approval and permission for that floor. Use “Request office access” below to send a request; an administrator reviews it. I can explain the process, but I cannot grant approval.');
 if(/\b(elevator|lift|go upstairs|change floors|another floor|travel between)\b/.test(q))return reply('elevator','The elevator is beside reception at the back of the lobby. Walk over, choose “Call elevator,” then “Enter elevator” when it arrives. Inside, choose an available floor with G or 1–4, or use the floor buttons. Arrow keys select and Enter confirms. The cabin carries five people. IT is on 1 and Social Media / Marketing is on 3; floors 2 and 4 are still under preparation.');
 const requested=new Set<FloorId>();
 for(const match of q.matchAll(/\b(?:floor|level)\s*([g1-4])\b|\b([1-4])(?:st|nd|rd|th)?\s+floor\b/g))requested.add((match[1]||match[2]) as FloorId);
 for(const [words,id] of [['(?:one|first)','1'],['(?:two|second)','2'],['(?:three|third)','3'],['(?:four|fourth)','4']] as const)if(new RegExp(`\\b(?:floor|level) ${words}\\b|\\b${words} floor\\b`).test(q))requested.add(id);
 if(/\b(it|information technology|engineering|developers?|server room|krams|augustine|gus)\b/.test(q))requested.add('1');
 if(/\b(social media|socmed|marketing)\b/.test(q))requested.add('3');
 if(/\b(hr|human resources|administration|admin department)\b/.test(q))requested.add('2');
 if(/\b(sales|chatting)\b/.test(q))requested.add('4');
 if(/\b(ground floor|floor g)\b/.test(q))requested.add('G');
 if(requested.size){
  const ordered=FLOORS.filter(f=>requested.has(f.id));
  return reply('departments',ordered.map(f=>describeFloor(f.id)).join('\n')+(ordered.some(f=>f.prepared&&f.id!=='G')?' Take the elevator beside reception to reach your department.':'') );
 }
 if(/\b(coffee|espresso|cappuccino|latte|cafe|tea)\b/.test(q))return reply('coffee','The coffee station is tucked into a corner of the lobby, along the side rather than in the central walkway. Look for the coffee machine, cups, and coffee sign. Move close and press E when “Get a coffee” appears.');
 if(/\b(bar|bartender|cocktail|drink)\b/.test(q))return reply('bar','From the entrance looking into the lobby, the cocktail bar is on your left. The bartender works behind the counter and the stools are pulled up close to it. You can take a free stool using the nearby Sit prompt; the central walkway stays open.');
 if(/\b(security|guard|scanner|scan|metal detector|pat down|patdown|entrance|checkpoint)\b/.test(q))return reply('security','The security checkpoint is at the entrance: look for the walk-through metal detector, bag scanner, and security guard. Step into the detector or press E when “Security check” appears. This is an office scene interaction, separate from account approval or floor permissions.');
 if(/\b(aquarium|fish)\b/.test(q))return reply('aquarium','The aquarium is at the far right side of the lobby when you enter. Follow the open central walkway and turn toward the side seating to have a look.');
 if(/\b(sit|seat|bench|lounge|magazine|newspaper|table|waiting|wait)\b/.test(q))return reply('seating','The lounge seating and reading tables sit along both sides of the lobby. Pick a free seat, move close, and press E when “Sit” appears. Press E again to stand. Magazines and newspapers are on the side tables; the middle of the room is a clear route to reception and the elevator.');
 if(/\b(pantry|sleep|rest|commons|common area|auditorium|meeting|manager|veranda|smoking|bins?|trash)\b/.test(q))return reply('amenities','The furnished department floors — IT on 1 and Social Media / Marketing on 3 — each have a commons, pantry, sleeping quarters, department manager’s office, small meeting room, auditorium, and veranda. The room styles are shared, with different floor plans. Open “Floor plan,” choose a room, and follow the compass. Trash bins are placed around the rooms, including the pantry and veranda.');
 if(/\b(walk|move|sprint|run|controls?|keyboard|look|camera|jump|interact|phone|mobile|help)\b/.test(q))return reply('controls','Use W, A, S, D to move and hold Shift to sprint. Click the office and move the mouse to look; Escape releases the pointer. C changes the camera, Space jumps, and E uses the nearby interaction prompt. On a phone, use the joystick, drag on the right to look, and use the Sprint and interaction buttons. Close this conversation to resume roaming.');
 if(/\b(floors?|departments?|directory|building|open|ready)\b/.test(q))return reply('directory',`Here’s our building:\n${FLOORS.map(f=>describeFloor(f.id)).join('\n')}\nIT and Social Media / Marketing are furnished and ready to explore${context.localPreview?' in this preview':', subject to your floor access'}.`);
 if(/\b(hello|hi|hey|welcome|company|ooooffice|ufis)\b/.test(q))return reply('welcome',receptionWelcome(context));
 if(/\b(thanks|thank you|thankyou|bye|goodbye)\b/.test(q))return reply('thanks','You’re very welcome. Enjoy the office! Close this conversation to keep exploring, and come back to any receptionist whenever you need directions.');
 return reply('fallback','I can help with our building’s floors, department locations, elevator, coffee, bar, seating, security, access, and movement controls. Try “Where is Social Media?” or choose one of the questions above. For company policies or anything outside this building guide, please ask your team administrator.');
}
