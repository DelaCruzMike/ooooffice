import {useEffect,useRef,useState,type FormEvent} from 'react';
import {RECEPTION_QUESTIONS,receptionAnswer,receptionWelcome} from '../shared/reception';
import type {FloorId} from '../shared/building';
import './reception.css';

type Props={receptionistName?:string;currentFloor:FloorId;localPreview:boolean;onRequestAccess:()=>void};
type Message={id:number;speaker:'reception'|'visitor';text:string};

export function ReceptionPanel({receptionistName='Reception',currentFloor,localPreview,onRequestAccess}:Props){
 const context={currentFloor,localPreview};
 const [question,setQuestion]=useState('');
 const [messages,setMessages]=useState<Message[]>(()=>[{id:0,speaker:'reception',text:receptionWelcome(context)}]);
 const nextMessageId=useRef(1);
 const transcript=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(transcript.current)transcript.current.scrollTop=transcript.current.scrollHeight;},[messages]);
 function ask(value:string){
  const text=value.trim().slice(0,300);if(!text)return;
  const answer=receptionAnswer(text,context);
  const visitorId=nextMessageId.current++,receptionId=nextMessageId.current++;
  setMessages(previous=>[...previous.slice(-10),{id:visitorId,speaker:'visitor',text},{id:receptionId,speaker:'reception',text:answer.text}]);
  setQuestion('');
 }
 function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();ask(question);}
 return <div className="reception-panel">
  <span className="eyebrow">AT YOUR SERVICE</span>
  <h2>Ask {receptionistName==='Reception'?'reception':receptionistName}.</h2>
  <p className="muted">Your guide to the building. Choose a question or ask in your own words.</p>
  <div className="reception-questions" aria-label="Suggested questions">{RECEPTION_QUESTIONS.map(q=><button className="button small" type="button" key={q} onClick={()=>ask(q)}>{q}</button>)}</div>
  <div className="reception-transcript" ref={transcript} role="log" aria-label="Reception conversation" aria-live="polite" aria-relevant="additions" tabIndex={0}>{messages.map(message=><div className={`reception-message ${message.speaker}`} key={message.id}><strong>{message.speaker==='visitor'?'You':receptionistName}</strong><p>{message.text}</p></div>)}</div>
  <form className="reception-form" onSubmit={submit}>
   <label htmlFor="reception-question">Ask about the office</label>
   <div><input id="reception-question" type="text" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={300} placeholder="e.g. Which floor is HR on?" autoComplete="off"/><button className="button primary" type="submit" disabled={!question.trim()}>Ask</button></div>
  </form>
  <button className="button reception-access" type="button" onClick={onRequestAccess}>{localPreview?'Log in to your company':'Request office access'}</button>
 </div>;
}
