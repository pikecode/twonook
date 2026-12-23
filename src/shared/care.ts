export interface CareEntry { id: string; authorId: string; text: string; at: number }
export interface CareState {
  ideas: CareEntry[];
  happy: CareEntry[];
  joined: string[];
  praise: CareEntry[];
  wishes: CareEntry[];
  receipts: string[];
}
export const emptyCare = (): CareState => ({ideas:[],happy:[],joined:[],praise:[],wishes:[],receipts:[]});
export function updateCare(state: CareState, memberId: string, action: string, text: string, id: string, now: number): CareState {
  if (state.receipts.includes(id)) return state;
  const next = structuredClone(state);
  next.receipts = [id,...next.receipts].slice(0,128);
  const entry = {id,authorId:memberId,text:text.trim().slice(0,240),at:now};
  if(action === 'pause') {next.joined=[]; next.praise=[]; next.wishes=[];return next;}
  if(action === 'join') {if(!next.joined.length){next.praise=[];next.wishes=[];} next.joined=[...new Set([...next.joined,memberId])].slice(0,2);return next;}
  if(!entry.text) return next;
  if(action === 'idea') next.ideas=[entry,...next.ideas].slice(0,40);
  if(action === 'save') next.happy=[entry,...next.happy].slice(0,100);
  if(next.joined.length === 2 && next.joined.includes(memberId)) {
    if(action === 'praise' && !next.praise.some(e=>e.authorId===memberId)) next.praise.push(entry);
    if(action === 'wish' && next.joined.every(id=>next.praise.some(e=>e.authorId===id)) && !next.wishes.some(e=>e.authorId===memberId)) next.wishes.push(entry);
  }
  return next;
}

export interface TogetherDay { dateKey: string; seconds: number; at: number; both: boolean }
export function advanceTogether(previous: TogetherDay | null, dateKey: string, both: boolean, now: number): TogetherDay {
  if (previous?.dateKey === dateKey && previous.both === both && now - previous.at < 1000) return previous;
  const seconds = previous?.dateKey === dateKey
    ? previous.seconds + (both && previous.both ? Math.max(0, Math.min(30, (now - previous.at) / 1000)) : 0)
    : 0;
  return {dateKey,seconds,at:now,both};
}
