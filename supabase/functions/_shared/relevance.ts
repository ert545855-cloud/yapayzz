// Local relevance, no additional model or cross-account input. Turkish-aware token matching.
const terms=(s:string)=>new Set(s.toLocaleLowerCase("tr").normalize("NFKC").match(/[\p{L}\p{N}]{3,}/gu)??[]);
const stop=new Set(["bir","için","olan","olarak","veya","gibi","daha","ben","şu","ile","the","and","you","this","that"]);
export function rankMemories<T extends {content:string;pinned?:boolean;updated_at?:string}>(rows:T[],question:string,limit=18):T[]{
 const query=[...terms(question)].filter(t=>!stop.has(t));
 return rows.map(row=>{const words=terms(row.content);let score=0;for(const q of query)if([...words].some(w=>w===q||(q.length>=4&&w.startsWith(q))))score+=2;return {row,score:score+(row.pinned?100:0)+(row.content.startsWith("Yanıt tercihi: ")?5:0)};})
 .sort((a,b)=>b.score-a.score||String(b.row.updated_at??"").localeCompare(String(a.row.updated_at??""))).slice(0,limit).map(x=>x.row);
}
